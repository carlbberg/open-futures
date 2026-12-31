import "@fontsource-variable/karla";
import "@fontsource/young-serif";
import "./style.css";
import { el } from "../shared/dom";
import { firstLang, keepLang } from "../shared/lang";
import { isDrop, rosette, sizeAt, type Drop } from "../futures-wheel/marble";
import { PALETTE, first } from "../futures-wheel/pond";
import { Glass, type Shot } from "./glass";
import { LENSES, WORDS, type Lens } from "./lenses";
import { DROPS } from "./worlds";

const get = (id: string): HTMLElement => {
  const e = document.getElementById(id);
  if (!e) throw new Error(`no #${id}`);
  return e;
};
const canvas = get("view") as HTMLCanvasElement;
const [top, intro, words, hole, tray, text, close] = [
  "top",
  "intro",
  "words",
  "hole",
  "tray",
  "text",
  "close",
].map(get) as [
  HTMLElement,
  HTMLElement,
  HTMLElement,
  HTMLElement,
  HTMLElement,
  HTMLElement,
  HTMLElement,
];
const still = matchMedia("(prefers-reduced-motion: reduce)");
/** Inside another page, a link has to stay a plain link. */
const framed = window.self !== window.top;

let glass: Glass | null = null;
try {
  glass = new Glass(canvas, PALETTE.slice(0, 60));
  glass.make(LENSES[0].id);
} catch (e) {
  console.warn(e);
  glass = null;
}

let lang = firstLang();
let reading = glass === null;
const asked = LENSES.findIndex((l) => `#${l.id}` === location.hash);
let which = Math.max(0, asked);
const lens = (): Lens => LENSES[which] ?? LENSES[0];

// ---------- Where the glass is, and where it looks ----------

const now = (): number => performance.now() / 1000;
const clamp = (v: number, a: number, b: number): number =>
  Math.min(b, Math.max(a, v));
const rgb = (hex: string): number[] =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

interface At {
  x: number;
  y: number;
}
let home = { x: 0, y: 0, r: 100 };
let look: At = { x: 0, y: 0 };
let aim: At = { x: 0, y: 0 };
/** How far the hand has pulled the glass from its place, and how far a mouse makes it lean. */
let off: At = { x: 0, y: 0 };
let lean: At = { x: 0, y: 0 };
/** 0 is a glass, and 1 is a glass as large as the page. */
let grown = 0;
let wide = false;
let held: At | null = null;
let went = 0;
let touched = false;
/** The world that was there before. The new one spreads out over it. */
let old: Shot | null = null;
let since = -99;
let ink: Drop[] = [];
let moved = true;
let covered: [number, number, number, number] = [0, 0, 0, 0];

function start(i: number): void {
  which = i;
  const [x, y] = lens().start;
  look = { x, y };
  aim = { x, y };
  since = now();
  // Six drops of the real thing, in the water of the futures wheel.
  ink = [
    [0.02, 0.05, 0.78],
    [-1.05, 0.5, 0.66],
    [1.05, 0.42, 0.66],
    [-0.72, -0.74, 0.68],
    [0.7, -0.8, 0.66],
    [2.1, -0.4, 0.7],
    [-2.1, -0.3, 0.7],
  ].flatMap(([dx = 0, dy = 0, r = 0], k) =>
    rosette(
      { x: dx, y: dy },
      r,
      first(k % 6),
      still.matches ? -99 : since + 0.1 + k * 0.22,
      1.6,
    ),
  );
  moved = true;
}
const drops = (t: number): Float32Array =>
  new Float32Array(
    ink
      .filter(isDrop)
      .slice(0, DROPS)
      .flatMap((d) => [d.x, d.y, sizeAt(d, t), d.ink * 2 + d.full]),
  );

function shot(t: number): Shot {
  const l = lens();
  const far = Math.hypot(innerWidth, innerHeight);
  const r = home.r + (far - home.r) * grown ** 2.2;
  const middle = wide ? grown : 0;
  return {
    world: l.id,
    x: home.x + off.x + lean.x + (innerWidth / 2 - home.x) * middle,
    y: home.y + off.y + lean.y + (innerHeight / 2 - home.y) * middle,
    r,
    look,
    zoom: (home.r / 0.8) * (1 + (wide ? 0.12 : 0.9) * grown),
    // A picture that stands still shows a moment when most lamps are lit.
    time: still.matches ? 7.2 : t - since + 4,
    fog: [rgb(l.fog[0]), rgb(l.fog[1])],
    thick: 1,
    reach: Infinity,
    drops: drops(t),
    words: covered,
  };
}

/** The page leaves a hole for the glass. Everything else follows from its size. */
function measure(): void {
  const b = hole.getBoundingClientRect();
  const r = Math.min(b.width, b.height) / 2;
  if (r > 10)
    home = {
      x: b.x + b.width / 2,
      y: b.y + b.height / 2,
      r: Math.min(r * 0.95, 400),
    };
  const all = [intro, words].map((e) => e.getBoundingClientRect());
  const w = words.getBoundingClientRect();
  // On a phone the title is above the glass, so only the lower words count.
  const box =
    (all[0]?.bottom ?? 0) < b.top + 8 ? [w] : all.filter((a) => a.height > 0);
  const x = Math.min(...box.map((a) => a.left));
  const y = Math.min(...box.map((a) => a.top));
  covered = [x, y, Math.max(...box.map((a) => a.right)) - x, innerHeight - y];
  moved = true;
}

// ---------- The words ----------

function enter(e: MouseEvent, href: string): void {
  const plain = !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);
  if (framed || still.matches || !glass || !plain || e.button !== 0) return;
  e.preventDefault();
  if (leaving) return;
  leaving = true;
  document.body.classList.add("leaving");
  setTimeout(() => {
    location.href = href;
  }, 720);
}
let leaving = false;
// Somebody who comes back finds the glass as it was.
addEventListener("pageshow", () => {
  leaving = false;
  grown = 0;
  document.body.classList.remove("leaving");
  moved = true;
});

const stateOf = (l: Lens): string =>
  (l.state ??
    (l.href
      ? { en: WORDS.en.open, "pt-BR": WORDS["pt-BR"].open }
      : { en: WORDS.en.idea, "pt-BR": WORDS["pt-BR"].idea }))[lang];

function about(l: Lens): HTMLElement[] {
  const w = WORDS[lang];
  return [
    el("h2", {}, l.question[lang]),
    el("p", {}, l.line[lang]),
    el(
      "div",
      { class: "go" },
      l.href
        ? el(
            "a",
            {
              href: l.href,
              class: "button",
              click: (e) => {
                enter(e as MouseEvent, l.href ?? "");
              },
            },
            w.enter,
          )
        : el("button", { type: "button", id: "peek", click: peek }, w.peek),
      el("small", {}, el("b", {}, l.method[lang]), stateOf(l)),
    ),
  ];
}
function say(): void {
  words.replaceChildren(...about(lens()));
  document.body.classList.toggle("dark", Boolean(lens().dark) && !reading);
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", lens().fog[0]);
  for (const [i, b] of [...tray.children].entries())
    b.setAttribute("aria-pressed", String(i === which));
  measure();
}
function choose(i: number): void {
  const next = (i + LENSES.length) % LENSES.length;
  if (next === which) return;
  if (!still.matches) old = shot(now());
  touched = true;
  start(next);
  say();
  try {
    history.replaceState(null, "", `#${lens().id}`);
  } catch {
    // Some frames don't allow it. Then the address stays as it was.
  }
}

const pictures = new Map<string, ImageData>();
const SIDE = 144;
function paint(b: Element, l: Lens): void {
  const picture = pictures.get(l.id);
  if (picture)
    b.querySelector("canvas")?.getContext("2d")?.putImageData(picture, 0, 0);
}
function draw(): void {
  const w = WORDS[lang];
  const title = w.title(LENSES.length);
  document.documentElement.lang = lang;
  document.title = title;
  const heldId = top.contains(document.activeElement)
    ? document.activeElement?.id
    : undefined;
  const flip = (id: string, label: string, act: () => void): HTMLElement =>
    el("button", { type: "button", id, click: act }, label);
  top.replaceChildren(
    el("span", {}, "Open Futures"),
    el(
      "nav",
      {},
      glass &&
        flip("read", reading ? w.asView : w.asText, () => {
          reading = !reading;
          draw();
          scrollTo(0, 0);
        }),
      flip("other", w.other, () => {
        lang = lang === "en" ? "pt-BR" : "en";
        keepLang(lang);
        draw();
      }),
    ),
  );
  if (heldId) document.getElementById(heldId)?.focus();
  document.body.classList.toggle("reading", reading);
  intro.replaceChildren(el("h1", {}, title), el("p", {}, w.lead));
  tray.setAttribute("aria-label", w.tray);
  tray.replaceChildren(
    ...LENSES.map((l, i) => {
      const b = el(
        "button",
        {
          type: "button",
          class: l.href ? "" : "idea",
          "aria-label": `${l.method[lang]}: ${l.question[lang]} ${stateOf(l)}`,
          click: () => {
            choose(i);
          },
        },
        el("canvas", { width: String(SIDE), height: String(SIDE) }),
        el("span", {}, l.method[lang]),
      );
      paint(b, l);
      return b;
    }),
  );
  close.textContent = w.close;
  get("sketch").textContent = w.glimpse;
  text.hidden = !reading;
  text.replaceChildren(
    ...(reading
      ? [
          el("h1", {}, title),
          !glass && el("p", {}, w.noView),
          ...LENSES.map((l) =>
            el(
              "section",
              {},
              el("h2", {}, l.question[lang]),
              el("p", {}, l.line[lang]),
              el("p", {}, el("b", {}, l.method[lang]), `. ${stateOf(l)}.`),
              l.href && el("a", { href: l.href, class: "button" }, w.enter),
            ),
          ),
          el("p", {}, el("small", {}, w.foot)),
        ].filter((x): x is HTMLHeadingElement => Boolean(x))
      : []),
  );
  say();
}

// ---------- A closer look at a lens that doesn't exist yet ----------

function peek(): void {
  wide = true;
  if (still.matches) grown = 1;
  get("glimpse").hidden = false;
  document.body.classList.add("wide");
  words.inert = tray.inert = top.inert = true;
  close.focus();
  moved = true;
}
function back(): void {
  if (!wide) return;
  wide = false;
  if (still.matches) grown = 0;
  get("glimpse").hidden = true;
  document.body.classList.remove("wide");
  words.inert = tray.inert = top.inert = false;
  document.getElementById("peek")?.focus();
  moved = true;
}
close.addEventListener("click", back);

// ---------- The hand ----------

const pan = (dx: number, dy: number): void => {
  const [side, down, up] = lens().roam;
  aim = {
    x: clamp(aim.x + dx, -side, side),
    y: clamp(aim.y + dy, -down, up),
  };
  touched = true;
  moved = true;
};
canvas.addEventListener("pointerdown", (e) => {
  if (!e.isPrimary) return;
  held = { x: e.clientX, y: e.clientY };
  went = 0;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => {
  if (!e.isPrimary) return;
  if (!held) {
    if (e.pointerType === "mouse")
      lean = {
        x: ((e.clientX - home.x) / innerWidth) * 26,
        y: ((e.clientY - home.y) / innerHeight) * 20,
      };
    const over = Math.hypot(e.clientX - home.x, e.clientY - home.y) < home.r;
    canvas.style.cursor = over && !wide ? "pointer" : "grab";
    moved = true;
    return;
  }
  const [dx, dy] = [e.clientX - held.x, e.clientY - held.y];
  went += Math.hypot(dx, dy);
  held = { x: e.clientX, y: e.clientY };
  const zoom = home.r / 0.8;
  // In a glass you look where the glass goes. In the open you pull the picture itself.
  const way = wide ? -1 : 1;
  pan((way * dx * 1.15) / zoom, (-way * dy * 1.15) / zoom);
  if (!wide)
    off = {
      x: clamp(off.x + dx * 0.4, -home.r * 0.3, home.r * 0.3),
      y: clamp(off.y + dy * 0.4, -home.r * 0.22, home.r * 0.22),
    };
});
for (const end of ["pointerup", "pointercancel"] as const)
  canvas.addEventListener(end, (e) => {
    if (!held) return;
    const tap = end === "pointerup" && went < 9;
    held = null;
    moved = true;
    if (!tap || wide) return;
    if (Math.hypot(e.clientX - home.x, e.clientY - home.y) < home.r)
      words.querySelector<HTMLElement>(".button, #peek")?.click();
  });
addEventListener("keydown", (e) => {
  if (reading || e.metaKey || e.ctrlKey || e.altKey) return;
  const way = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, 1],
    ArrowDown: [0, -1],
  }[e.key] as [number, number] | undefined;
  if (e.key === "Escape") back();
  if (!way) return;
  e.preventDefault();
  if (wide || way[1] !== 0) pan(way[0] * 0.18, way[1] * 0.18);
  else {
    choose(which + way[0]);
    if (tray.contains(document.activeElement))
      (tray.children[which] as HTMLElement).focus();
  }
});

// ---------- One moment after the other ----------

let scale = 1;
let quality = 1;
function size(): void {
  scale = Math.min(devicePixelRatio || 1, 2) * quality;
  canvas.width = Math.round(innerWidth * scale);
  canvas.height = Math.round(innerHeight * scale);
  measure();
}
addEventListener("resize", size);
void document.fonts.ready.then(measure);

let before = 0;
let slow = 0;
const SPREAD = 1.25;
function frame(): void {
  requestAnimationFrame(frame);
  if (!glass || reading || document.hidden) return;
  const t = now();
  const step = Math.min(0.05, t - before);
  // Slower machines get a coarser picture, never a slower one.
  if (before > 0 && t - before > 0.03) slow++;
  else slow = Math.max(0, slow - 1);
  before = t;
  if (slow > 12 && quality > 0.4) {
    quality *= 0.8;
    slow = 0;
    size();
  }
  if (still.matches) {
    look = { ...aim };
    off = lean = { x: 0, y: 0 };
    if (!moved) return;
  } else {
    // Before anybody touches it, the glass wanders by itself.
    if (!touched) {
      const [x, y] = lens().start;
      const s = t - since;
      aim = {
        x: x + Math.sin(s * 0.33) * 0.22,
        y: y + Math.sin(s * 0.47) * 0.06,
      };
    }
    const ease = 1 - Math.exp(-step * 7);
    look = {
      x: look.x + (aim.x - look.x) * ease,
      y: look.y + (aim.y - look.y) * ease,
    };
    if (!held) {
      const home_ = Math.exp(-step * 5);
      off = { x: off.x * home_, y: off.y * home_ };
    }
    const to = leaving || wide ? 1 : 0;
    grown += (to - grown) * (1 - Math.exp(-step * (leaving ? 4.2 : 5)));
    if (Math.abs(to - grown) < 0.002) grown = to;
  }
  moved = false;
  const s = shot(t);
  const spread = clamp((t - since) / SPREAD, 0, 1);
  if (old && spread < 1) {
    glass.draw({ ...old, x: s.x, y: s.y, r: s.r, words: covered }, scale);
    s.reach =
      Math.hypot(innerWidth, innerHeight) *
      (spread * spread * (3 - 2 * spread));
  } else old = null;
  glass.draw(s, scale);
}

/** The small pictures come one at a time, when nothing else needs the machine. */
function fill(i = 0): void {
  const l = LENSES[i];
  if (!l || !glass) return;
  const [x, y] = l.start;
  const kept = [which, ink] as const;
  try {
    glass.make(l.id);
    const s: Shot = {
      ...shot(now()),
      world: l.id,
      x: SIDE / 2,
      y: SIDE / 2,
      r: SIDE / 2,
      look: { x, y },
      zoom: SIDE / 1.75,
      time: 11,
      fog: [rgb(l.fog[0]), rgb(l.fog[1])],
      drops: drops(Infinity),
      words: [0, 0, 0, 0],
    };
    pictures.set(l.id, glass.snap(s, SIDE));
    const b = tray.children[i];
    if (b) paint(b, l);
  } catch (e) {
    console.warn(e);
  }
  [which, ink] = kept;
  moved = true;
  setTimeout(() => {
    fill(i + 1);
  }, 60);
}

// A phone may take the drawing away from a page in the background, and give it back later.
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
});
canvas.addEventListener("webglcontextrestored", () => {
  try {
    glass = new Glass(canvas, PALETTE.slice(0, 60));
  } catch {
    glass = null;
    reading = true;
    draw();
  }
  moved = true;
});

start(which);
draw();
size();
frame();
setTimeout(fill, 300);
