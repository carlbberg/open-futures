import "@fontsource-variable/karla/index.css";
import "./style.css";
import { face } from "../shared/options";
import { arrived } from "../shared/arrive";
import { el } from "../shared/dom";
import { reached } from "../shared/count";
import { firstLang, keepLang, type Lang } from "../shared/lang";
import { Plate } from "../shared/plate";
import { valley, type Item } from "./data";
import { asText, itemPanel } from "./panel";
import { sides, type Box, type Name, type Side } from "./labels";
import { files, GAIN, PLACES, spots, type Pictures } from "./place";
import {
  between,
  follow,
  haze,
  horizonAt,
  HORIZONS,
  LAST,
  push,
  share,
  STOP,
  veil,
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
/** True while somebody holds time in their hand. */
let held = false;

// ---------- The picture ----------

/**
 * Mist moves in the valley all the time. In the night it hides everything for a moment, and in there the old tree
 * falls. In the morning, the sun lights a bank of it around the new tree, and there it grows.
 */
const GLSL = `uniform float mist, veil, haze, sun; uniform vec3 air; uniform vec2 sky;
vec3 more(vec3 c, vec2 uv, float near){
  float low = exp(-pow((uv.y-valley)/.055,2.));
  float a = fbm(vec2(uv.x*2.6+T*.010, uv.y*11.-T*.006));
  c = mix(c, air, low*smoothstep(.30,.85,a)*mist);
  if (veil > .001) { float b = fbm(vec2(uv.x*1.8-T*.016+veil*.5, uv.y*3.2+T*.008));
    c = mix(c, air*(.45+.9*b+.35*(1.-uv.y)), clamp(veil*1.9-(1.-b)*.9, 0., 1.)); }
  if (haze > .001) { float b = fbm(vec2(uv.x*2.2-T*.014+haze*.4, uv.y*4.+T*.006));
    float here = smoothstep(.28,.80,uv.x)*smoothstep(sky.x,sky.y,uv.y);
    c = mix(c, air*sun*vec3(1.06,1.,.90)*(1.55+.7*b), .9*here*clamp(haze*1.7-(1.-b)*.8, 0., 1.)); }
  return c; }`;

let plate: Plate | null = null;
let shown: Pictures = PLACES.wide;
let canvas = $("valley") as HTMLCanvasElement;
let loading = 0;

const fitting = (): Pictures =>
  innerWidth / Math.max(1, innerHeight) < 0.85 ? PLACES.tall : PLACES.wide;

/** Gives the memory of a picture back at once. A browser allows only a few of them. */
const letDown = (c: HTMLCanvasElement): void => {
  if (c.id !== "valley")
    c.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
  c.remove();
};
/** Every set of pictures gets a canvas of its own, so that the old one and its memory can go. */
async function show(p: Pictures, small: boolean): Promise<void> {
  const mine = ++loading;
  // Not to be seen before it is drawn: until then it is black.
  const fresh = el("canvas", {
    "aria-hidden": "true",
    class: `${p.name} coming`,
  });
  canvas.before(fresh);
  const next = await Plate.open(fresh, {
    lights: files(p.name, small),
    aspect: p.aspect,
    white: 1,
    glsl: GLSL.replace("valley", p.valley.toFixed(3)),
  }).catch((e: unknown) => {
    letDown(fresh);
    throw e;
  });
  if (mine !== loading) {
    letDown(fresh);
    return;
  }
  if (!plate) fresh.classList.add("first");
  const old = canvas;
  canvas = fresh;
  plate = next;
  shown = p;
  fresh.addEventListener("webglcontextlost", () => {
    if (canvas !== fresh) return;
    plate = null;
    void begin();
  });
  paint();
  fresh.classList.remove("coming");
  arrived();
  old.classList.add("gone");
  setTimeout(
    () => {
      letDown(old);
    },
    still.matches ? 0 : 900,
  );
}

/** The pictures that are on their way, if any. */
let wanted: Pictures | null = null;
let turns = 0;
async function begin(): Promise<void> {
  const p = fitting();
  if (wanted === p) return;
  wanted = p;
  const mine = ++turns;
  try {
    // Somebody may turn the phone while the pictures load. Then this starts again with the others, and stops here.
    if (!plate) await show(p, true);
    if (mine !== turns) return;
    await show(p, false);
    if (mine === turns) wanted = null;
  } catch (e) {
    if (mine !== turns) return;
    wanted = null;
    console.warn(e);
    if (plate) return;
    arrived();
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
    last ||= now;
    wake();
    return;
  }
  last = now;
  if (still.matches) time = { at: goal, speed: 0 };
  else if (held) {
    time = follow(time, goal, dt);
    seconds += Math.min(dt, 0.4);
  } else {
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
          veil: veil(t),
          haze: haze(t),
          // It reaches over the new tree, which fills the sky on a wide page only.
          sky: shown.name === "wide" ? [-0.05, 0.22] : [0.2, 0.38],
          // The higher the sun, the brighter the mist.
          sun: t > 6 ? 1.1 + 1.7 * Math.sin(Math.PI * (t - 6)) : 1.1,
          air: [0, 1, 2].map((c) =>
            w.reduce((sum, x, i) => sum + x * (shown.air[i]?.[c] ?? 0), 0),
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
    ? [
        el("h1", { tabindex: "-1" }, valley.question[lang]),
        el("p", {}, w.lead),
        el(
          "small",
          { class: "about" },
          `${w.signal}${valley.used_ai ? ` ${w.made}` : ""}`,
        ),
      ]
    : [
        el("h2", {}, w.horizons[h].sky),
        el("p", {}, w.horizons[h].more),
        h === "second" && el("p", { class: "but" }, w.horizons.second.but),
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
  stale = true;
}

// ---------- The lights ----------

interface Light {
  h: Horizon;
  i: number;
  item: Item;
  button: HTMLButtonElement;
  name: HTMLElement;
  /** The size of its name, and the side on which it stands now. */
  size: [w: number, h: number];
  side: Side | null;
}
let lights: Light[] = [];
/** True when the size of something has changed, so that everything has to be measured again. */
let stale = true;
/** What a name must not cover, and how far down a light can hang. */
let blocked: Box[] = [];
let floor = 0;

function measure(): void {
  stale = false;
  const words = document.createRange();
  for (const l of lights) {
    // A name on two lines takes all the width that it may have. It should only be as wide as its words.
    l.name.style.width = "";
    words.selectNodeContents(l.name);
    const spare = l.name.clientWidth - words.getBoundingClientRect().width;
    if (spare > 30)
      l.name.style.width = `${Math.ceil(l.name.offsetWidth - spare + 20)}px`;
    l.size = [l.name.offsetWidth, l.name.offsetHeight];
  }
  const air = parseFloat(getComputedStyle(dock).paddingTop);
  floor = dock.offsetTop + Math.max(0, air - 16);
  const box = (e: Element | null, room = 0): Box[] => {
    const r = e?.getBoundingClientRect();
    return r && r.width > 0
      ? [
          {
            x: r.left - room,
            y: r.top - room,
            w: r.width + 2 * room,
            h: r.height + 2 * room,
          },
        ]
      : [];
  };
  blocked = [
    ...box(sky.querySelector(".sign"), 6),
    ...box(panel, 8),
    ...[...top.children].flatMap((e) => box(e, 2)),
    { x: 0, y: floor + 10, w: innerWidth, h: innerHeight },
  ];
}

function hang(): void {
  const w = WORDS[lang];
  points.setAttribute("aria-label", w.points);
  lights = !part
    ? []
    : HORIZONS.flatMap((h) =>
        (part?.[h] ?? []).map((item, i) => {
          const name = el("span", {}, item.short[lang]);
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
            name,
          );
          return { h, i, item, button, name, size: [0, 0], side: null };
        }),
      );
  points.replaceChildren(...lights.map((l) => l.button));
  stale = true;
}

/** Puts everything that depends on time where it belongs. */
function place(t: number): void {
  const h = horizonAt(t);
  const { clientWidth: w, clientHeight: tall } = main;
  // When the old tree lies down, there is room above it. The moon stands on the other side.
  document.body.classList.toggle("fallen", t > 3.75);
  document.body.classList.toggle("night", t > NIGHT[0] && t < NIGHT[1]);
  drawSky();
  if (stale) measure();
  // With a card open, the picture of a phone moves up, and the lights with it. style.css has the same number.
  const up =
    open !== null && document.body.classList.contains("tall") ? tall / 4 : 0;
  const here: [Light, Name][] = [];
  // While time moves, a name stays where it was for as long as it can. At rest it goes to its best place.
  const moving = time.at !== goal || time.speed !== 0;
  for (const l of lights) {
    const [x, y] = spots(shown, l.h, l.i, t);
    const at = plate?.where(x, y) ?? { x: x * w, y: y * tall };
    // Somebody may hold a window in a shape that cuts off a side. Then the lights wait at the edge.
    const px = Math.min(w - 26, Math.max(26, at.x));
    const py = Math.min(floor + up - 22, Math.max(80, at.y));
    l.button.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
    l.button.style.setProperty("--size", share[l.h](t).toFixed(3));
    l.button.classList.toggle("here", l.h === h);
    const [wide, high] = l.size;
    const name = {
      x: px,
      y: py - up,
      w: wide,
      h: high,
      before: moving ? l.side : null,
    };
    if (l.h === h) here.push([l, name]);
    else l.side = null;
    l.button.classList.toggle(
      "left",
      l.side ? l.side.side === "left" : px > w / 2,
    );
    l.button.classList.toggle(
      "open",
      open !== null && open.h === l.h && open.i === l.i,
    );
  }
  sides(
    here.map(([, n]) => n),
    blocked,
    w,
  ).forEach((side, i) => {
    const l = here[i]?.[0];
    if (!l) return;
    l.side = side;
    l.button.classList.toggle("quiet", side === null);
    l.name.style.setProperty("--down", `${side?.down ?? 0}px`);
    if (side) l.button.classList.toggle("left", side.side === "left");
  });
  head.style.left = `${(t / LAST) * 100}%`;
  heads.forEach((e, i) => {
    e.style.top = `${(1 - share[HORIZONS[i] ?? "first"](t)) * 100}%`;
  });
  for (const [k, b] of stops) b.setAttribute("aria-pressed", String(k === h));
}
/** Between these moments, light words read better in the sky than dark ones. */
const NIGHT = [2.5, 4.5] as const;

function choose(h: Horizon, i: number, quiet = false): void {
  const item = part?.[h][i];
  if (!item) return;
  begun = true;
  reached("light read", `${part?.name.en ?? ""} ${h} ${i}`);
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
  stale = true;
  if (horizonAt(goal) !== h) travel(STOP[h]);
  if (!quiet) panel.querySelector("h2")?.focus({ preventScroll: true });
  paint();
}
function close(): void {
  const was = open;
  // Where the card was, there is nothing to stand on any more. So the next key starts at its light.
  const inside = panel.contains(document.activeElement);
  open = null;
  panel.hidden = true;
  stale = true;
  if (was && inside)
    lights
      .find((l) => l.h === was.h && l.i === was.i)
      ?.button.focus({ preventScroll: true });
  paint();
}

// ---------- Moving time ----------

function travel(to: number, tell = true): void {
  goal = Math.min(LAST, Math.max(0, to));
  // A card belongs to its time, and goes when that is over.
  if (open && horizonAt(goal) !== open.h) close();
  if (goal > 0.3) begun = true;
  const there = horizonAt(goal);
  if (there !== "first") reached(`${there} horizon`);
  if (tell) range.value = String(Math.round(goal));
  range.setAttribute(
    "aria-valuetext",
    `${WORDS[lang].moments[Math.round(goal)] ?? ""}. ${WORDS[lang].horizons[horizonAt(goal)].name}`,
  );
  if (!frame) last = 0;
  wake();
}
/** Comes to rest on a whole picture, never between two. */
const settle = (): void => {
  held = false;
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
  // A hand moves time as it likes. A key goes from one moment to the next.
  pointerdown: () => {
    range.step = "0.01";
    held = true;
  },
});
const release = (): void => {
  if (range.step === "1") return;
  settle();
  range.step = "1";
  range.value = String(goal);
};
for (const end of ["pointerup", "pointercancel", "change"])
  range.addEventListener(end, release);
const heads = HORIZONS.map((h) => el("i", { class: h }));
const head = el(
  "div",
  { class: "head", "aria-hidden": "true" },
  el("b", {}, "‹ ›"),
  ...heads,
);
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
          travel(STOP[h]);
        },
        style: `left: ${(STOP[h] / LAST) * 100}%`,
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
    el("small", {}, `${w.legend} `, el("span", {}, w.higher)),
  );
}

// A hand that pulls to the right pulls time forward.
const hands = new Set<number>();
/** Across or up, whichever it was at the start: to change that on the way would make time jump. */
let pull: {
  x: number;
  y: number;
  from: number;
  way: "across" | "up" | null;
} | null = null;
/** This part of the page is all the time there is. */
const REACH = 0.8;
main.addEventListener("pointerdown", (e) => {
  if (reading || (e.target as Element).closest("#panel, #dock")) return;
  hands.add(e.pointerId);
  // Two fingers mean something else, and time comes to rest where the first one left it.
  if (pull?.way) settle();
  document.body.classList.remove("pulling");
  pull =
    hands.size === 1 && e.button === 0
      ? { x: e.clientX, y: e.clientY, from: goal, way: null }
      : null;
});
addEventListener("pointermove", (e) => {
  if (!pull || !hands.has(e.pointerId)) return;
  const [dx, dy] = [e.clientX - pull.x, pull.y - e.clientY];
  if (!pull.way) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 9) return;
    pull.way = Math.abs(dx) > Math.abs(dy) ? "across" : "up";
    pull.from = time.at;
    held = true;
    document.body.classList.add("pulling");
  }
  const part = pull.way === "across" ? dx / innerWidth : dy / innerHeight;
  travel(pull.from + (part / REACH) * LAST);
});
const letGo = (e: PointerEvent): void => {
  hands.delete(e.pointerId);
  if (pull?.way) {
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
  if (reading) return;
  const step = {
    ArrowRight: 1,
    ArrowLeft: -1,
    ...(e.target === range && { ArrowUp: 1, ArrowDown: -1 }),
  }[e.key];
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
      // Without a picture, there is no valley to go back to.
      !document.body.classList.contains("blind") &&
        el(
          "button",
          {
            type: "button",
            "aria-pressed": String(reading),
            click: () => {
              read(!reading);
            },
          },
          ...face(reading ? "view" : "text", reading ? w.asView : w.asText),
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
        ...face("language", w.other),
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
let turning = 0;
addEventListener("resize", () => {
  stale = true;
  paint();
  clearTimeout(turning);
  // A hand at the edge of a window passes many shapes, and only the last one counts.
  turning = window.setTimeout(() => {
    if (fitting() !== (wanted ?? shown)) void begin();
  }, 200);
});
void document.fonts.ready.then(() => {
  stale = true;
  paint();
});

say();
void begin();
