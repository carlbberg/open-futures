import "@fontsource-variable/karla/index.css";
import "./style.css";
import { el } from "../shared/dom";
import { firstLang, keepLang, type Lang } from "../shared/lang";
import { Plate } from "../shared/plate";
import { valley, type Item } from "./data";
import { asText, itemPanel } from "./panel";
import { files, GAIN, PLACES, spots, type Pictures } from "./place";
import {
  between,
  horizonAt,
  HORIZONS,
  LAST,
  push,
  share,
  STOP,
  weights,
  type Horizon,
  type Motion,
} from "./time";
import { WORDS } from "./words";

const $ = (id: string): HTMLElement => {
  const e = document.getElementById(id);
  if (!e) throw new Error(`no #${id}`);
  return e;
};
const [top, main, sky, points, panel, dock, text] = [
  $("top"),
  document.querySelector("main") as HTMLElement,
  $("sky"),
  $("points"),
  $("panel"),
  $("dock"),
  $("text"),
];
const still = matchMedia("(prefers-reduced-motion: reduce)");

let lang: Lang = firstLang();
let [part] = valley.parts;
let open: { h: Horizon; i: number } | null = null;
let reading = false;
/** False until somebody moves time or touches something. Then the question makes room. */
let begun = false;
let time: Motion = { at: 0, speed: 0 };
let goal = 0;

// ---------- The picture ----------

/** Mist moves in the valley all the time. In the night, a bank of it goes by, and in there the old tree falls. */
const GLSL = `uniform float mist, veil; uniform vec3 air;
vec3 more(vec3 c, vec2 uv, float near){
  float low = exp(-pow((uv.y-valley)/.055,2.));
  float a = fbm(vec2(uv.x*2.6+T*.010, uv.y*11.-T*.006));
  c = mix(c, air, low*smoothstep(.30,.85,a)*mist);
  if (veil > .001) { float b = fbm(vec2(uv.x*1.8-T*.016+veil*.5, uv.y*3.2+T*.008));
    c = mix(c, air*1.15, veil*smoothstep(.05,.45,uv.y)*smoothstep(-.1,.62,b)); }
  return c; }`;

let plate: Plate | null = null;
let shown: Pictures = PLACES.wide;
let canvas = $("valley") as HTMLCanvasElement;
let loading = 0;

const fitting = (): Pictures =>
  innerWidth / Math.max(1, innerHeight) < 0.85 ? PLACES.tall : PLACES.wide;

/** Every set of pictures gets a canvas of its own, so that the old one and its memory can go. */
async function show(p: Pictures, small: boolean): Promise<void> {
  const mine = ++loading;
  const fresh = el("canvas", { "aria-hidden": "true", class: p.name });
  canvas.before(fresh);
  const next = await Plate.open(fresh, {
    lights: files(p.name, small),
    aspect: p.aspect,
    white: 1,
    glsl: GLSL.replace("valley", p.valley.toFixed(3)),
  }).catch((e: unknown) => {
    fresh.remove();
    throw e;
  });
  if (mine !== loading) {
    fresh.remove();
    return;
  }
  const old = canvas;
  canvas = fresh;
  plate = next;
  shown = p;
  fresh.addEventListener("webglcontextlost", () => {
    if (canvas === fresh) void begin();
  });
  paint();
  old.classList.add("gone");
  setTimeout(
    () => {
      if (old instanceof HTMLCanvasElement && old.id !== "valley")
        old
          .getContext("webgl2")
          ?.getExtension("WEBGL_lose_context")
          ?.loseContext();
      old.remove();
    },
    still.matches ? 0 : 900,
  );
}

async function begin(): Promise<void> {
  const p = fitting();
  try {
    await show(p, true);
    await show(p, false);
  } catch (e) {
    console.warn(e);
    if (plate) return;
    document.body.classList.add("blind");
    read(true);
  }
}

let last = 0;
let seconds = 0;
let frame = 0;
const wake = (): void => {
  frame ||= requestAnimationFrame(tick);
};
function tick(now: number): void {
  frame = 0;
  const dt = last ? (now - last) / 1000 : 0;
  const moving = time.at !== goal || time.speed !== 0;
  // While only the mist moves, a few pictures a second are enough, and the battery lasts longer.
  if (!moving && dt < 0.05) {
    wake();
    return;
  }
  last = now;
  if (still.matches) time = { at: goal, speed: 0 };
  else {
    // On a slow device, several small steps for one picture, so that time goes by at the same speed.
    for (let left = Math.min(dt, 0.4); left > 0; left -= 0.04)
      time = push(time, goal, Math.min(left, 0.04));
    seconds += Math.min(dt, 0.4);
  }
  paint();
  if (!reading && !document.hidden && !(still.matches && time.at === goal))
    wake();
  else last = 0;
}

function paint(): void {
  const t = time.at;
  if (plate && !reading) {
    const w = weights(t);
    const zoom = shown.name === "wide" ? 1.045 : 1.02;
    plate.draw(
      {
        weights: w.map((x, i) => x * (shown.white[i] ?? 1) * (GAIN[i] ?? 1)),
        at: [0.5 + (t / LAST - 0.5) * 0.04, shown.name === "wide" ? 0.52 : 0.5],
        zoom,
        time: seconds,
        more: {
          mist: between([0.1, 0.16, 0.26, 0.4, 0.5, 0.5, 0.3, 0.06], t),
          // The deepest mist is where the standing tree and the fallen one would both show.
          veil: Math.exp(-(((t - 3.5) / 0.42) ** 2)) * 0.93,
          air: [0, 1, 2].map((c) =>
            between(
              shown.air.map((a) => a[c] ?? 0),
              t,
            ),
          ),
        },
      },
      Math.min(devicePixelRatio, shown.name === "wide" ? 1.5 : 2),
    );
  }
  place(t);
}

// ---------- What stands in the sky ----------

let sign = "";
function drawSky(force = false): void {
  const h = horizonAt(time.at);
  const intro = !begun && !open;
  const now = intro ? "intro" : h;
  // On a phone, the panel needs the room.
  document.body.classList.toggle("open", open !== null);
  document.body.classList.toggle("tall", shown.name === "tall");
  document.body.dataset.at = now;
  if (now === sign && !force) return;
  sign = now;
  const w = WORDS[lang];
  const parts = intro
    ? [el("h1", { tabindex: "-1" }, valley.question[lang]), el("p", {}, w.lead)]
    : [
        el("h2", {}, w.horizons[h].sky),
        el("p", {}, w.horizons[h].more),
        ...(h === "third" && part
          ? [
              el(
                "p",
                { class: "ask" },
                el("small", {}, w.toYou),
                part.question[lang],
              ),
            ]
          : []),
      ];
  sky.replaceChildren(el("div", { class: `sign ${now}` }, ...parts));
}

// ---------- The lights ----------

interface Light {
  h: Horizon;
  i: number;
  item: Item;
  button: HTMLButtonElement;
}
let lights: Light[] = [];

function hang(): void {
  const w = WORDS[lang];
  points.setAttribute("aria-label", w.points);
  lights = !part
    ? []
    : HORIZONS.flatMap((h) =>
        (part?.[h] ?? []).map((item, i) => {
          const button = el(
            "button",
            {
              type: "button",
              class: `light ${h}${item.prediction ? " known" : ""}`,
              "aria-label": `${item.short[lang]}. ${w.horizons[h].name}. ${item.prediction ? w.known : w.ours}`,
              click: () => {
                choose(h, i);
              },
            },
            el("i", {}),
            el("span", {}, item.short[lang]),
          );
          return { h, i, item, button };
        }),
      );
  points.replaceChildren(...lights.map((l) => l.button));
}

/** Puts everything that depends on time where it belongs. */
function place(t: number): void {
  const h = horizonAt(t);
  const { clientWidth: w, clientHeight: tall } = main;
  for (const l of lights) {
    const [x, y] = spots(shown, l.h, l.i, t);
    const at = plate?.where(x, y) ?? { x: x * w, y: y * tall };
    // Somebody may hold a window in a shape that cuts off a side. Then the lights wait at the edge.
    const px = Math.min(w - 26, Math.max(26, at.x));
    const py = Math.min(tall - 190, Math.max(80, at.y));
    l.button.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
    l.button.style.setProperty("--size", share[l.h](t).toFixed(3));
    l.button.classList.toggle("here", l.h === h);
    // A label goes to the other side before it meets the edge, or the card when that lies on the right.
    const card = open !== null && open.h !== "third";
    l.button.classList.toggle("left", px > w * (w < 700 || card ? 0.5 : 0.78));
    l.button.classList.toggle(
      "open",
      open !== null && open.h === l.h && open.i === l.i,
    );
  }
  head.style.left = `${(t / LAST) * 100}%`;
  heads.forEach((e, i) => {
    e.style.top = `${(1 - share[HORIZONS[i] ?? "first"](t)) * 100}%`;
  });
  // When the old tree lies down, there is room above it. The moon stands on the other side.
  document.body.classList.toggle("fallen", t > 3.75);
  document.body.classList.toggle("night", t > NIGHT[0] && t < NIGHT[1]);
  for (const [k, b] of stops) b.setAttribute("aria-pressed", String(k === h));
  drawSky();
}
/** Between these moments, light words read better in the sky than dark ones. */
const NIGHT = [2.5, 4.5] as const;

function choose(h: Horizon, i: number, quiet = false): void {
  const item = part?.[h][i];
  if (!item) return;
  begun = true;
  open = { h, i };
  panel.className = h;
  panel.replaceChildren(
    ...itemPanel(item, h, lang, {
      close,
      next: () => {
        const at = lights.findIndex((l) => l.h === h && l.i === i);
        const n = lights[(at + 1) % lights.length];
        if (n) choose(n.h, n.i);
      },
    }),
  );
  panel.hidden = false;
  panel.scrollTop = 0;
  if (horizonAt(goal) !== h) travel(STOP[h]);
  if (!quiet) panel.querySelector("h2")?.focus({ preventScroll: true });
  paint();
}
function close(): void {
  const was = open;
  open = null;
  panel.hidden = true;
  if (was)
    lights
      .find((l) => l.h === was.h && l.i === was.i)
      ?.button.focus({ preventScroll: true });
  paint();
}

// ---------- Moving time ----------

function travel(to: number, tell = true): void {
  goal = Math.min(LAST, Math.max(0, to));
  if (goal > 0.3) begun = true;
  if (tell) range.value = String(Math.round(goal));
  range.setAttribute(
    "aria-valuetext",
    `${WORDS[lang].moments[Math.round(goal)] ?? ""}. ${WORDS[lang].horizons[horizonAt(goal)].name}`,
  );
  last = 0;
  wake();
}
/** Comes to rest on a whole picture, never between two. */
const settle = (): void => {
  travel(Math.round(goal));
};

const range = el("input", {
  type: "range",
  min: "0",
  max: String(LAST),
  step: "1",
  value: "0",
  input: () => {
    travel(Number(range.value), false);
  },
});
const heads = HORIZONS.map((h) => el("i", { class: h }));
const head = el("div", { class: "head", "aria-hidden": "true" }, ...heads);
let stops: [Horizon, HTMLElement][] = [];

const SVG = "http://www.w3.org/2000/svg";
function curves(): SVGSVGElement {
  const s = document.createElementNS(SVG, "svg");
  s.setAttribute("viewBox", "0 0 100 100");
  s.setAttribute("preserveAspectRatio", "none");
  s.setAttribute("aria-hidden", "true");
  for (const h of HORIZONS) {
    const p = document.createElementNS(SVG, "path");
    p.setAttribute("class", h);
    p.setAttribute(
      "d",
      Array.from({ length: 71 }, (_, i) => {
        const t = (i / 70) * LAST;
        return `${i ? "L" : "M"}${((t / LAST) * 100).toFixed(2)} ${((1 - share[h](t)) * 100).toFixed(2)}`;
      }).join(""),
    );
    s.append(p);
  }
  return s;
}

function drawDock(): void {
  const w = WORDS[lang];
  range.setAttribute("aria-label", w.time);
  stops = HORIZONS.map((h) => [
    h,
    el(
      "button",
      {
        type: "button",
        class: h,
        click: () => {
          if (open && open.h !== h) close();
          travel(STOP[h]);
        },
      },
      w.horizons[h].go,
    ),
  ]);
  dock.replaceChildren(
    el(
      "div",
      { class: "parts", role: "group", "aria-label": w.parts },
      ...valley.parts.map((p) =>
        el(
          "button",
          {
            type: "button",
            "aria-pressed": String(p === part),
            click: () => {
              part = p;
              begun = true;
              open = null;
              panel.hidden = true;
              hang();
              drawDock();
              drawSky(true);
              paint();
              wake();
              dock
                .querySelector<HTMLElement>(".parts [aria-pressed=true]")
                ?.focus();
            },
          },
          p.name[lang],
        ),
      ),
    ),
    el("div", { class: "track" }, curves(), head, range),
    el("div", { class: "stops" }, ...stops.map(([, b]) => b)),
    el("small", {}, w.legend),
  );
}

// A hand that pulls to the right pulls time forward.
const hands = new Map<number, { x: number; y: number }>();
let pull: { x: number; y: number; from: number; far: boolean } | null = null;
main.addEventListener("pointerdown", (e) => {
  if (reading || (e.target as Element).closest("#panel, #dock")) return;
  hands.set(e.pointerId, { x: e.clientX, y: e.clientY });
  pull =
    hands.size === 1 && e.button === 0
      ? { x: e.clientX, y: e.clientY, from: goal, far: false }
      : null; // Two fingers mean something else.
});
addEventListener("pointermove", (e) => {
  if (!pull || !hands.has(e.pointerId)) return;
  const [dx, dy] = [e.clientX - pull.x, pull.y - e.clientY];
  const d = Math.abs(dx) > Math.abs(dy) ? dx : dy;
  if (!pull.far && Math.abs(d) < 9) return;
  if (!pull.far) {
    pull.far = true;
    document.body.classList.add("pulling");
  }
  travel(pull.from + (d / Math.max(420, Math.min(innerWidth, 1100))) * 6);
});
const letGo = (e: PointerEvent): void => {
  hands.delete(e.pointerId);
  if (pull?.far) {
    settle();
    // The end of a pull is no touch on the light that happens to be there.
    addEventListener(
      "click",
      (c) => {
        c.stopPropagation();
        c.preventDefault();
      },
      { capture: true, once: true, signal: AbortSignal.timeout(60) },
    );
  }
  document.body.classList.remove("pulling");
  pull = null;
};
addEventListener("pointerup", letGo);
addEventListener("pointercancel", letGo);

let rest = 0;
addEventListener(
  "wheel",
  (e) => {
    if (reading || e.ctrlKey || (e.target as Element).closest("#panel")) return;
    e.preventDefault();
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    const step = e.deltaMode === 1 ? d * 30 : d;
    travel(goal + Math.max(-0.5, Math.min(0.5, step / 420)));
    clearTimeout(rest);
    rest = window.setTimeout(settle, 260);
  },
  { passive: false },
);
addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === "Escape" && open) close();
  if (reading || e.target === range) return;
  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (step) travel(Math.round(goal) + step);
  else if (e.key === "Home") travel(0);
  else if (e.key === "End") travel(LAST);
  else return;
  e.preventDefault();
});

// ---------- The page around it ----------

function drawTop(): void {
  const w = WORDS[lang];
  top.replaceChildren(
    el(
      "p",
      {},
      el(
        "a",
        { href: "../#three-horizons", "aria-label": w.lenses },
        "Open Futures",
      ),
      valley.draft && el("span", {}, w.draft),
    ),
    el(
      "nav",
      {},
      el(
        "button",
        {
          type: "button",
          "aria-pressed": String(reading),
          click: () => {
            read(!reading);
          },
        },
        reading ? w.asView : w.asText,
      ),
      el(
        "button",
        {
          type: "button",
          lang: lang === "en" ? "pt-BR" : "en",
          click: () => {
            lang = lang === "en" ? "pt-BR" : "en";
            keepLang(lang);
            say();
            top.querySelector<HTMLElement>("nav button:last-child")?.focus();
          },
        },
        w.other,
      ),
    ),
  );
}

function read(on: boolean): void {
  reading = on;
  document.body.classList.toggle("reading", on);
  text.hidden = !on;
  for (const e of [sky, points, dock]) e.hidden = on;
  panel.hidden = on || open === null;
  say();
  if (on) {
    scrollTo(0, 0);
    text.querySelector("h1")?.focus({ preventScroll: true });
  } else {
    top.querySelector("button")?.focus();
    last = 0;
    wake();
  }
}

/** Writes every word again, in the language of the moment. */
function say(): void {
  document.documentElement.lang = lang;
  document.title = valley.question[lang];
  drawTop();
  if (reading)
    text.replaceChildren(
      ...(document.body.classList.contains("blind")
        ? [el("p", { role: "status" }, WORDS[lang].noView)]
        : []),
      ...asText(lang),
    );
  hang();
  drawDock();
  travel(goal);
  drawSky(true);
  if (open) choose(open.h, open.i, true);
  paint();
}

still.addEventListener("change", wake);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    last = 0;
    wake();
  }
});
addEventListener("resize", () => {
  if (plate && fitting() !== shown)
    void show(fitting(), false).catch(() => undefined);
  paint();
});

say();
void begin();
