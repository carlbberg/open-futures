import "./style.css";
import { face, type Icon } from "../shared/options";
import { el } from "../shared/dom";
import { reached } from "../shared/count";
import { firstLang, keepLang, type Lang } from "../shared/lang";
import { Plate } from "../shared/plate";
import { cone } from "./data";
import { asText, askPanel, futurePanel, story, type Acts } from "./panel";
import { arrived } from "../shared/arrive";
import { PLACE, SCENE, WEIGHTS } from "./place";
import {
  aim,
  aimAt,
  HALF,
  LIMIT,
  put,
  reach,
  strength,
  type Aim,
  type Put,
} from "./sea";
import { WORDS } from "./words";

const get = <T extends HTMLElement>(id: string): T =>
  document.getElementById(id) as T;
const canvas = get<HTMLCanvasElement>("sea");
const [top, intro, labels, panel, helm, text] = [
  "top",
  "intro",
  "labels",
  "panel",
  "helm",
  "text",
].map((id) => get(id)) as [
  HTMLElement,
  HTMLElement,
  HTMLElement,
  HTMLElement,
  HTMLElement,
  HTMLElement,
];
const less = matchMedia("(prefers-reduced-motion: reduce)");

const puts = put(cone.futures, SCENE);
const lit = puts.filter((p) => p.future.zone !== "dark");
const dark = puts.filter((p) => p.future.zone === "dark");
const by = (id: string | null): Put | undefined =>
  puts.find((p) => p.future.id === id);

let lang: Lang = firstLang();
let reading = false;
let plate: Plate | null = null;
/** What was missing, when the sea couldn't be drawn. */
let broken: "" | "view" | "picture" = "";
/** The lamp is off, and the eyes get used to the dark. */
let past = false;
let open: string | null = null;
/** The one future that somebody would want. It lives as long as this page. */
let wish: string | null = null;
let asking = false;
const found = new Set<string>();
/** Nobody has touched the light yet, so it moves by itself. */
let alone = true;
/** How often somebody pushed the light against its limit. */
let pushed = 0;

/** Where the light is asked to go, in the picture. */
const hand = { x: 0.4, y: 0.665 };
/** What the page shows now, on its way to where it should be. */
const now = {
  aim: aimAt(SCENE, lit[0]?.slot.at ?? [0, 90]) as Aim,
  beam: 0,
  night: 0,
  dim: 1,
  x: 0.3,
  y: 0.5,
  zoom: 1,
  wish: 0,
  focus: 0,
  look: 0.5,
};
/** The middle of the view while nothing is open. */
let pan = 0.35;
let dirty = true;
/** From right to left, because the dark is most crowded on its right. */
const hung = [...puts].sort((a, b) => b.slot.x - a.slot.x);
/** When somebody last did something. After a while, the sea saves their battery. */
let touched = performance.now();

const phone = (): boolean => innerWidth < 760 && innerHeight > innerWidth;
const short = (): boolean => innerHeight < 480;
/** How much of the picture's width fits on the page. */
const span = (zoom = 1): number =>
  Math.min(1, canvas.clientWidth / canvas.clientHeight / SCENE.aspect) / zoom;
/** On a phone on its side, the things in the dark need to be larger to carry their names. */
const near = (): number => (past && short() ? 1.2 : 1);
const clamp = (x: number, a: number, b: number): number =>
  Math.min(Math.max(a, b), Math.max(Math.min(a, b), x));

function bounds(): [number, number] {
  const half = span(near()) / 2;
  return past
    ? [Math.min(0.62 + half, 1 - half), 1 - half]
    : [half, Math.max(half, LIMIT + 0.045 - half)];
}
function setPan(x: number): void {
  const [a, b] = bounds();
  pan = clamp(x, a, b);
  dirty = true;
}

// ---------- What people can do ----------

function show(id: string | null, focus = true): void {
  const before = open;
  open = id;
  asking = false;
  const p = by(id);
  if (p) {
    alone = false;
    reached(`future: ${p.future.zone}`, p.future.id);
    if ((p.future.zone === "dark") !== past) turn(p.future.zone === "dark");
    if (p.future.zone !== "dark") found.add(p.future.id);
    setPan(p.slot.x);
  }
  paint();
  if (!focus) return;
  if (p) panel.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
  else if (before)
    labels
      .querySelector<HTMLElement>(`[data-id="${before}"]`)
      ?.focus({ preventScroll: true });
}
function turn(off: boolean): void {
  past = off;
  alone = false;
  if (off) reached("light off");
  setPan(off ? 1 : 0.35);
  if (!off) {
    hand.x = 0.42;
    hand.y = 0.665;
  }
}
const acts: Acts = {
  want: () => {
    wish = open;
    now.wish = 0;
    paint();
    panel.querySelector<HTMLElement>(".acts .main")?.focus();
  },
  after: () => {
    asking = true;
    paint();
    panel.scrollTop = 0;
    panel.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
  },
  next: () => {
    const all = past ? dark : lit;
    const i = all.findIndex((p) => p.future.id === open);
    show(all[(i + 1) % all.length]?.future.id ?? null);
    panel.scrollTop = 0;
  },
  back: () => {
    show(null);
  },
};

// ---------- Words on the page ----------

const tag = new Map<string, HTMLElement>();
type Box = readonly [x: number, y: number, w: number, h: number];
/** Where the words of the page stand. Names on the water keep clear of them. */
let written: Box[] = [];
let measure = true;
function makeLabels(): void {
  tag.clear();
  labels.replaceChildren(
    ...puts.map(({ future: f }) => {
      const b = el(
        "button",
        {
          type: "button",
          class: `label ${f.zone}${f.prediction ? " known" : ""}`,
          "data-id": f.id,
          click: () => show(f.id),
          focus: () => {
            if (open || (f.zone === "dark") !== past) return;
            const s = by(f.id)?.slot;
            if (!s) return;
            alone = false;
            if (past) setPan(s.x);
            else {
              hand.x = s.x;
              hand.y = s.foot;
              keepInView(s.x);
            }
            dirty = true;
          },
        },
        el("span", {}, f.short[lang]),
        el(
          "span",
          { class: "unseen" },
          `. ${WORDS[lang].zones[f.zone]}. ${f.prediction ? WORDS[lang].known : WORDS[lang].ours}`,
        ),
      );
      tag.set(f.id, b);
      return b;
    }),
  );
}

function paint(): void {
  const w = WORDS[lang];
  document.documentElement.lang = lang;
  document.title = cone.question[lang];
  document.body.classList.toggle("reading", reading);
  document.body.classList.toggle("past", past);
  document.body.classList.toggle("open", Boolean(open) && !reading);
  const small = (icon: Icon, label: string, act: () => void): HTMLElement =>
    el("button", { type: "button", click: act }, ...face(icon, label));
  top.replaceChildren(
    el("a", { href: "../", "aria-label": w.lenses }, "Open Futures"),
    el(
      "nav",
      {},
      cone.draft && el("span", { class: "draft" }, w.draft),
      !broken &&
        small(reading ? "view" : "text", reading ? w.asSea : w.asText, () => {
          reading = !reading;
          open = null;
          paint();
          scrollTo(0, 0);
          (reading ? text.querySelector<HTMLElement>("h2") : canvas)?.focus();
        }),
      small("language", w.other, () => {
        lang = lang === "en" ? "pt-BR" : "en";
        keepLang(lang);
        makeLabels();
        paint();
        top.querySelector<HTMLElement>("button:last-child")?.focus();
      }),
    ),
  );
  canvas.setAttribute("aria-label", w.sea);
  canvas.setAttribute("role", "application");

  intro.hidden = reading || Boolean(open);
  intro.replaceChildren(
    ...(past
      ? [
          el("p", { class: "adapt" }, w.adapt),
          el("p", { class: "lead", role: "status" }, w.dark),
          story(lang),
        ]
      : [
          el("h1", {}, cone.question[lang]),
          el("p", { class: "lead" }, w.lead),
        ]),
  );

  const p = by(open);
  panel.hidden = !p || reading;
  if (p) {
    panel.className = past ? "left" : "right";
    panel.setAttribute("aria-label", p.future.short[lang]);
    panel.replaceChildren(
      ...(asking
        ? askPanel(p.future, lang, acts)
        : futurePanel(p.future, lang, wish === p.future.id, acts)),
    );
  }

  helm.hidden = reading || Boolean(open);
  const roams = past && Math.abs(bounds()[1] - bounds()[0]) > 0.02;
  helm.replaceChildren(
    ...(past ? [] : [el("p", { class: "lead" }, w.lead)]),
    el(
      "button",
      {
        type: "button",
        class: "turn",
        click: () => {
          turn(!past);
          paint();
          helm.querySelector("button")?.focus();
        },
      },
      past ? w.lamp : w.past,
    ),
    el(
      "p",
      {},
      el(
        "span",
        { id: "found" },
        past ? (roams ? w.drag : "") : w.found(found.size, lit.length),
      ),
      past
        ? el("span", { class: "deep" }, w.dark)
        : el("span", { class: "legend" }, `${w.legend} ${w.chance}`),
      el("span", { class: "line" }, w.lines),
      el(
        "span",
        { class: "method" },
        w.method(cone.method.by, cone.method.year),
      ),
      el("span", { class: "changed" }, w.changed),
      el("span", {}, `${w.signal}${cone.used_ai ? ` ${w.made}` : ""}`),
    ),
  );
  if (!plate) intro.append(el("p", { class: "wait", role: "status" }, w.wait));
  measure = true;
  for (const [id, b] of tag) {
    b.tabIndex = (by(id)?.future.zone === "dark") === past ? 0 : -1;
    b.classList.toggle("wish", id === wish);
  }
  labels.hidden = reading || Boolean(open);

  text.hidden = !reading;
  if (reading) {
    text.replaceChildren(...asText(lang, broken));
    text.querySelector("h2")?.setAttribute("tabindex", "-1");
  }
  dirty = true;
}

// ---------- Fingers and keys ----------

/** The point of the picture under a point of the page. */
function under(x: number, y: number): [number, number] {
  if (!plate) return [0.5, 0.5];
  const a = plate.where(0, 0);
  const b = plate.where(1, 1);
  return [(x - a.x) / (b.x - a.x), (y - a.y) / (b.y - a.y)];
}
/** Moves the view along when the light comes near the edge of the page. */
function keepInView(x: number): void {
  const room = span() * 0.24;
  if (Math.abs(x - pan) > room) setPan(x - Math.sign(x - pan) * room);
}

let finger: { id: number; x: number; y: number; pan: number } | null = null;
let last = { x: 0, y: 0 };
let fingers = 0;
canvas.addEventListener("pointerdown", (e) => {
  fingers++;
  if (fingers > 1) {
    // Two fingers want to zoom, and there is nothing to zoom here. The light waits.
    finger = null;
    return;
  }
  canvas.setPointerCapture(e.pointerId);
  finger = { id: e.pointerId, x: e.clientX, y: e.clientY, pan };
  last = { x: e.clientX, y: e.clientY };
  alone = false;
  point(e);
});
const point = (e: PointerEvent): void => {
  if (open) return;
  if (past) {
    if (finger)
      setPan(
        finger.pan -
          ((e.clientX - finger.x) / canvas.clientWidth) * span(near()),
      );
    return;
  }
  const [x, y] = under(e.clientX, e.clientY);
  if (x > LIMIT + 0.02 && hand.x <= LIMIT + 0.02 && ++pushed)
    document.body.classList.add("hint");
  [hand.x, hand.y] = [x, y];
  dirty = true;
};
canvas.addEventListener("pointermove", (e) => {
  if (finger ? e.pointerId !== finger.id : e.pointerType !== "mouse") return;
  // A page that opens under a resting mouse shouldn't jump.
  if (!finger && Math.hypot(e.movementX, e.movementY) === 0) return;
  if (!finger && !past) alone = false;
  last = { x: e.clientX, y: e.clientY };
  point(e);
});
for (const kind of ["pointerup", "pointercancel"] as const)
  canvas.addEventListener(kind, (e) => {
    fingers = Math.max(0, fingers - 1);
    if (!finger || e.pointerId !== finger.id) return;
    const still = Math.hypot(e.clientX - finger.x, e.clientY - finger.y) < 8;
    finger = null;
    if (!still || kind === "pointercancel") return;
    if (open) {
      show(null, false);
      return;
    }
    // A touch on the thing itself opens it too.
    const [x, y] = under(e.clientX, e.clientY);
    const hit = (past ? dark : lit).find(
      ({ slot: s }) =>
        Math.abs(s.x - x) < (s.half ?? HALF) &&
        y > s.top - 0.03 &&
        y < (s.low ?? s.foot) + 0.03,
    );
    if (hit) show(hit.future.id);
  });

addEventListener("keydown", (e) => {
  if (reading || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === "Escape") {
    if (open) show(null);
    else if (past) {
      turn(false);
      paint();
      helm.querySelector("button")?.focus();
    }
    return;
  }
  const way = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  }[e.key];
  if (!way || open) return;
  e.preventDefault();
  alone = false;
  const [dx, dy] = way as [number, number];
  if (past) {
    setPan(pan + dx * 0.04);
    return;
  }
  if (hand.x + dx * 0.022 > LIMIT + 0.02) document.body.classList.add("hint");
  hand.x = clamp(hand.x + dx * 0.022, 0.16, LIMIT);
  hand.y = clamp(hand.y + dy * 0.028, SCENE.horizon + 0.012, 0.97);
  keepInView(hand.x);
  dirty = true;
});
addEventListener("resize", () => {
  setPan(pan);
  paint();
});
for (const kind of ["pointerdown", "pointermove", "keydown"] as const)
  addEventListener(
    kind,
    () => {
      touched = performance.now();
    },
    { passive: true },
  );

// ---------- The picture, again and again ----------

const slots = lit.map((p) => p.slot);
let then = performance.now();
let clock = 40;
let slow = 0;
let sharp = Math.min(phone() || short() ? 1.3 : 1.5, devicePixelRatio);
const start = then;
let foundBefore = 0;

function frame(t: number): void {
  requestAnimationFrame(frame);
  if (!plate || reading || document.hidden) return;
  const took = (t - then) / 1000;
  // The waves don't need every picture that a screen can show.
  const calm = t - touched > 5000;
  if (calm && took < 0.03) return;
  const dt = Math.min(0.1, took);
  then = t;
  const still = less.matches;
  if (still && !dirty) return;
  dirty = false;
  if (!still) clock += dt;

  const p = by(open);
  if (alone && !still && !past) {
    // Until somebody takes over, the light looks around by itself.
    const s = (t - start) / 1000;
    // A phone shows a small part of the sea, so it stays with the lighthouse first.
    hand.x = 0.41 - Math.cos(s * (phone() ? 0.13 : 0.19)) * 0.15;
    hand.y = 0.68 - Math.sin(s * 0.31) * 0.045;
    if (phone()) setPan(hand.x - 0.08);
  }
  if (finger && !past && !p) {
    const at = (last.x / canvas.clientWidth - 0.5) * 2;
    if (Math.abs(at) > 0.45) {
      setPan(pan + (at - Math.sign(at) * 0.45) * dt * 0.42 * span() * 2);
      const [x, y] = under(last.x, last.y);
      [hand.x, hand.y] = [x, y];
    }
  }
  const goal =
    p && !past ? aimAt(SCENE, p.slot.at) : aim(SCENE, hand.x, hand.y, slots);
  const ease = (speed: number): number =>
    still ? 1 : 1 - Math.exp(-dt * speed);
  const go = ease(4.2);
  now.aim = [
    now.aim[0] + (goal[0] - now.aim[0]) * go,
    now.aim[1] + (goal[1] - now.aim[1]) * go,
  ];
  now.beam += ((past ? 0 : 1) - now.beam) * ease(past ? 7 : 1.6);
  const dim = strength(p && !past ? goal : now.aim, SCENE, puts);
  now.dim += (dim - now.dim) * ease(5);
  now.night += ((past ? 1 : 0) - now.night) * ease(past ? 0.75 : 3.5);
  now.wish += ((wish ? 1 : 0) - now.wish) * ease(1.5);
  now.focus += ((p ? 1 : 0) - now.focus) * ease(3);
  if (p) now.look = p.slot.x;

  // Room for the panel: the thing goes to the middle of what is left of the sea.
  const zoom = p && !short() ? 1.5 : near();
  now.zoom += (zoom - now.zoom) * ease(2.6);
  const side =
    p && !phone()
      ? (past ? -1 : 1) * Math.min(0.17, 210 / canvas.clientWidth)
      : 0;
  const tx = p ? p.slot.x + side * span(now.zoom) : pan;
  const ty = p
    ? (p.slot.top + p.slot.foot) / 2 - 0.02
    : near() > 1
      ? 0.54
      : 0.5;
  now.x += (tx - now.x) * ease(2.6);
  now.y += (ty - now.y) * ease(2.6);

  const at = by(wish)?.slot.at;
  const d = at?.[1] ?? 1;
  plate.draw(
    {
      weights: WEIGHTS,
      at: [now.x, now.y],
      zoom: now.zoom,
      time: clock,
      exposure: 1.62,
      more: {
        beam: [now.aim[0], now.aim[1], now.beam],
        night: now.night,
        dim: now.dim,
        calm: still ? 0 : 1,
        fogs: 1.7,
        focus: [now.look, now.focus],
        // In front of the thing, and a little to its side.
        wish: at
          ? [((at[0] ?? 0) / d) * (d * 0.93) + 0.05 * d, d * 0.93, now.wish]
          : [0, 1, 0],
      },
    },
    sharp,
  );
  hang();
  if (still && Math.abs(now.beam - (past ? 0 : 1)) > 0.01) dirty = true;
  // A slow device gets fewer points, and keeps its rhythm. After a pause the first picture is always late.
  if (took < 1) {
    if (took > (calm ? 0.05 : 0.03)) slow += took > 0.15 ? 5 : 1;
    else slow = Math.max(0, slow - 0.5);
  }
  if (slow > 40 && sharp > 0.6) {
    sharp *= 0.8;
    slow = 0;
  }
}

/** Puts the words where the things are, and shows them while the light is there. */
function hang(): void {
  if (!plate) return;
  const narrow = phone();
  if (measure) {
    measure = false;
    written = [
      ...intro.querySelectorAll("h1, .adapt, .story, .lead"),
      ...helm.querySelectorAll(".turn, p"),
    ]
      .filter((e) => !e.matches(".moved:not(.past) .lead"))
      .map((e) => e.getBoundingClientRect())
      .filter((r) => r.width > 0)
      .map((r) => [r.x, r.y, r.width, r.height]);
  }
  const box = (s: Put["slot"]): Box => {
    const half = (s.half ?? HALF) * 0.8;
    const a = plate?.where(s.x - half, s.top) ?? { x: 0, y: 0 };
    const c = plate?.where(s.x + half, s.low ?? s.foot) ?? a;
    // Names keep six pixels from other names, and may come closer to a thing.
    return [a.x + 6, a.y + 6, c.x - a.x - 12, c.y - a.y - 12];
  };
  const things = past ? dark.map((p) => box(p.slot)) : [];
  /** What is on the page already. Words never cover other words. */
  const taken: Box[] = [...written];
  for (const { future: f, slot: s } of hung) {
    const b = tag.get(f.id);
    if (!b) continue;
    const there =
      f.zone === "dark"
        ? past && now.night > 0.55
        : !past && now.beam > 0.4 && reach(now.aim, aimAt(SCENE, s.at)) > 0.3;
    if (there && f.zone !== "dark" && (!alone || less.matches)) found.add(f.id);
    b.classList.toggle("here", there);
    if (!there && !b.classList.contains("was") && b !== document.activeElement)
      continue;
    b.classList.toggle("was", there);
    const at = plate.where(s.x, s.top);
    const [w, h] = [b.offsetWidth, b.offsetHeight];
    const inside = (x: number): number =>
      clamp(x, 10, canvas.clientWidth - w - 10);
    let x = inside(at.x - w / 2);
    // Words of a thing that left the page would stick to its edge.
    const off = at.x < -20 || at.x > canvas.clientWidth + 20;
    b.classList.toggle("off", off);
    const highest = narrow ? 50 : short() ? 46 : 60;
    // In the dark a name covers no other thing either. In the light only one or two names show at a time.
    const own = past ? box(s) : null;
    const full = own
      ? [...taken, ...things.filter((t) => t[0] !== own[0])]
      : taken;
    const over = (x: number, y: number): Box | undefined =>
      full.find(
        ([tx, ty, tw, th]) =>
          x < tx + tw + 6 &&
          tx < x + w + 6 &&
          y < ty + th + 6 &&
          ty < y + h + 6,
      );
    const low = at.y - h - (narrow || short() ? 8 : 14);
    let y = low;
    let fits = true;
    if (there && !off) {
      // Above its thing, for as long as there is sky. Then a little to the side.
      fits = false;
      for (const side of [0, -0.35, 0.35, -0.7, 0.7]) {
        x = inside(at.x - w / 2 + side * w);
        y = low;
        for (let o = over(x, y); o; o = over(x, y)) y = o[1] - h - 8;
        // A name too far up would seem to belong to something else.
        fits = y >= highest && (!own || low - y < canvas.clientHeight * 0.17);
        if (fits) break;
      }
      // No room for a name without covering something: a small ring on the thing itself says that it can be opened.
      if (!fits && own) {
        x = inside(at.x - w / 2);
        y = own[1] + (own[3] - h) / 2;
        const mid = y + h / 2;
        b.classList.toggle(
          "off",
          written.some(
            ([tx, ty, tw, th]) =>
              at.x > tx - 12 &&
              at.x < tx + tw + 12 &&
              mid > ty - 12 &&
              mid < ty + th + 12,
          ),
        );
      } else if (!fits) {
        x = inside(at.x - w / 2);
        y = Math.max(highest, low);
        for (let o = over(x, y); o; o = over(x, y)) y = o[1] + o[3] + 8;
        fits = true;
      }
      if (fits) taken.push([x, y, w, h]);
    }
    b.classList.toggle("ring", !fits);
    b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    b.style.setProperty("--stem", `${clamp(at.x - x, 6, w - 6).toFixed(1)}px`);
    // The line down to the thing stops where other words begin.
    const next = Math.min(
      at.y,
      ...taken
        .filter(
          ([tx, ty, tw]) => ty > y + h && at.x > tx - 2 && at.x < tx + tw + 2,
        )
        .map(([, ty]) => ty),
    );
    b.style.setProperty("--drop", `${Math.max(0, next - y - h).toFixed(1)}px`);
  }
  if (found.size !== foundBefore) {
    foundBefore = found.size;
    if (!alone && !document.body.classList.contains("moved")) {
      document.body.classList.add("moved");
      reached("light moved");
      measure = true;
    }
    const n = document.getElementById("found");
    if (n && !past) n.textContent = WORDS[lang].found(found.size, lit.length);
    if (found.size >= Math.ceil(lit.length * 0.75))
      document.body.classList.add("hint");
  }
}

canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  plate = null;
});
canvas.addEventListener("webglcontextrestored", () => void light());

async function light(): Promise<void> {
  try {
    plate = await Plate.open(canvas, PLACE);
    setPan(pan);
    now.x = pan;
    document.body.classList.add("ready");
    arrived();
    intro.querySelector(".wait")?.remove();
    measure = true;
  } catch (e) {
    broken =
      e instanceof Error && /picture/.test(e.message) ? "picture" : "view";
    reading = true;
    arrived();
    paint();
  }
}

makeLabels();
paint();
// A link such as #whale-vote opens that future.
const asked = location.hash.slice(1);
if (by(asked)) show(asked, false);
void light().then(() => requestAnimationFrame(frame));
