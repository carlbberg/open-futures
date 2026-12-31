import "@fontsource/young-serif/400.css";
import "@fontsource-variable/karla/index.css";
import "./style.css";
import { el } from "../shared/dom";
import { firstLang, keepLang, type Lang } from "../shared/lang";
import { wheel, type Meeting, type Stone } from "./data";
import type { Point } from "./marble";
import { asText, meetPanel, spotPanel, type Acts } from "./panel";
import { PALETTE, Pond, type Spot } from "./pond";
import { makePrint } from "./print";
import { plop } from "./sound";
import { Water, type Camera, type Ripple } from "./water";
import { WORDS } from "./words";

const get = <T extends HTMLElement>(id: string): T =>
  document.getElementById(id) as T;
const canvas = get<HTMLCanvasElement>("water");
const [top, intro, labels, panel, text] = [
  "top",
  "intro",
  "labels",
  "panel",
  "text",
].map((id) => get(id)) as [
  HTMLElement,
  HTMLElement,
  HTMLElement,
  HTMLElement,
  HTMLElement,
];
const dialog = get<HTMLDialogElement>("print");
const still = matchMedia("(prefers-reduced-motion: reduce)");

type View =
  | { at: "home" }
  | { at: "spot"; id: string }
  | { at: "meet"; pair: [string, string]; what: Meeting };

let lang: Lang = firstLang();
let view: View = { at: "home" };
let sound = false;
let reading = false;
/** The stone somebody followed last. The next one meets it. */
let last: string | null = null;
/** The pairs that met already. They meet once. */
const pairs = new Set<string>();

const start = performance.now();
const now = (): number => (performance.now() - start) / 1000;

let water: Water | null = null;
try {
  water = new Water(canvas, PALETTE);
} catch {
  reading = true;
}
/** The space between the words above and the words below, in units of half the page. */
function room(): [aspect: number, top: number, bottom: number] {
  const y = (px: number): number => (px / innerHeight) * 2 - 1;
  const lead = intro.querySelector("p")?.getBoundingClientRect().bottom ?? 0;
  const note = intro.querySelector("small")?.getBoundingClientRect();
  const title = intro.querySelector("h1")?.getBoundingClientRect().bottom ?? 0;
  const below = note && note.top > innerHeight / 2;
  const top = Math.max(lead, title, below ? 0 : (note?.bottom ?? 0));
  return [
    innerWidth / innerHeight,
    y(top + 10),
    y(below ? note.top - 8 : innerHeight - 14),
  ];
}
/** The words are part of the layout, so the letters have to be there first. */
await Promise.race([
  Promise.all([
    document.fonts.load('400 40px "Young Serif"'),
    document.fonts.load('400 17px "Karla Variable"'),
  ]),
  new Promise((done) => setTimeout(done, 1200)),
]).catch(() => undefined);
introduce();
let pond = new Pond(wheel, ...room());
if (still.matches) for (const o of pond.ops) o.at = -99;
let ripples: Ripple[] = [];
let cam: Camera = { x: 0, y: 0, zoom: innerHeight / 2 };
let moved = true;

const stoneOf = (s: Spot): Spot => (s.parent ? stoneOf(s.parent) : s);

// ---------- Where the camera looks ----------

/** The part of the page that the panel leaves free. */
function free(): { x: number; y: number; w: number; h: number } {
  const [w, h] = [innerWidth, innerHeight];
  if (view.at === "home" || panel.hidden) return { x: 0, y: 0, w, h };
  const box = panel.getBoundingClientRect();
  return box.width < w * 0.7
    ? { x: box.right, y: 56, w: w - box.right, h: h - 56 }
    : { x: 0, y: 56, w, h: Math.max(180, box.top - 56) };
}
function target(): Camera {
  const f = free();
  const look = (p: Point, zoom: number): Camera => ({
    x: p.x - (f.x + f.w / 2 - innerWidth / 2) / zoom,
    y: p.y - (f.y + f.h / 2 - innerHeight / 2) / zoom,
    zoom,
  });
  if (view.at === "spot") {
    const s = pond.spots.get(view.id);
    if (s) {
      const ring = Math.min(f.w * 0.31, f.h * 0.33, 250);
      const p = pond.at(s);
      // What follows lies on one side, so the camera leaves room there.
      const side = s.parent && s.item.next.length > 0 ? s.reach * 0.4 : 0;
      const a = (s.angle * Math.PI) / 180;
      return look(
        { x: p.x + Math.cos(a) * side, y: p.y + Math.sin(a) * side },
        (ring / s.reach) * (s.item.next.length > 0 ? 1 : 1.35),
      );
    }
  }
  if (view.at === "meet") {
    const [a, b] = view.pair.map((id) => pond.spots.get(id));
    if (a && b) {
      const [p, q] = [pond.at(a), pond.at(b)];
      const pad = pond.radius * 2.5;
      return look(
        { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 },
        Math.min(
          f.w / (Math.abs(p.x - q.x) + pad),
          f.h / (Math.abs(p.y - q.y) + pad),
        ),
      );
    }
  }
  // The ink takes more room with every drop. When a stone would leave the page, step back.
  const all = wheel.stones.flatMap((s) => {
    const spot = pond.spots.get(s.id);
    return spot ? [pond.at(spot)] : [];
  });
  const [xs, ys] = [all.map((p) => p.x), all.map((p) => p.y)];
  const [x0, x1, y0, y1] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ];
  const base = innerHeight / 2;
  const pad = pond.radius * 1.9;
  const zoom = Math.min(
    innerWidth / (x1 - x0 + pad),
    ((pond.bottom - pond.top) * base) / (y1 - y0 + pad),
  );
  if (zoom > base * 0.95) return { x: 0, y: 0, zoom: base };
  return {
    x: (x0 + x1) / 2,
    y: (y0 + y1) / 2 - ((pond.top + pond.bottom) * base) / 2 / zoom,
    zoom,
  };
}
const onPage = (p: Point): Point => ({
  x: (p.x - cam.x) * cam.zoom + innerWidth / 2,
  y: (p.y - cam.y) * cam.zoom + innerHeight / 2,
});
const onWater = (x: number, y: number): Point => ({
  x: (x - innerWidth / 2) / cam.zoom + cam.x,
  y: (y - innerHeight / 2) / cam.zoom + cam.y,
});

// ---------- The labels that float with the ink ----------

let meeting: HTMLElement | null = null;
let meetFrom = 0;
let floating: { spot: Spot; node: HTMLElement; from: number }[] = [];
function floaters(): void {
  const focus = view.at === "spot" ? pond.spots.get(view.id) : undefined;
  const items: Spot[] =
    view.at === "home"
      ? wheel.stones.flatMap((s) => pond.spots.get(s.id) ?? [])
      : view.at === "meet"
        ? view.pair.flatMap((id) => pond.spots.get(id) ?? [])
        : (focus?.item.next.flatMap((c) => pond.spots.get(c.id) ?? []) ?? []);
  const t = now();
  floating = items.map((spot, i) => {
    const words =
      view.at === "home" ? (spot.item as Stone).question : spot.item.short;
    const node = el(
      "button",
      {
        type: "button",
        class: `label${spot.open ? " open" : ""}${spot.item.prediction ? " known" : ""}${view.at === "home" ? " stone" : ""}`,
        click: () => choose(spot.item.id),
      },
      el("span", {}, words[lang]),
    );
    const fresh = spot.parent && !spot.open && pond.busyUntil() > t;
    return {
      spot,
      node,
      from: still.matches ? 0 : fresh ? t + 0.9 + i * 0.2 : t + 0.1,
    };
  });
  meeting =
    view.at === "meet"
      ? el("div", { class: "label met" }, el("span", {}, view.what.short[lang]))
      : null;
  meetFrom = still.matches ? 0 : Math.max(t, pond.busyUntil() - 0.7);
  labels.replaceChildren(
    ...floating.map((f) => f.node),
    ...(meeting ? [meeting] : []),
  );
}
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** Names never lie on top of each other. The later one moves down. */
function place(box: Box, taken: Box[]): Box {
  for (const o of taken)
    if (
      Math.abs(box.x - o.x) < (box.w + o.w) / 2 + 4 &&
      box.y < o.y + o.h + 6 &&
      o.y < box.y + box.h + 6
    )
      box = { ...box, y: o.y + o.h + 6 };
  taken.push(box);
  return box;
}
function float(t: number): void {
  const f = free();
  const home = view.at === "home";
  const taken: Box[] = [];
  const put = (
    node: HTMLElement,
    p: Point,
    drop: number,
    here: boolean,
  ): void => {
    const [w, h] = [node.offsetWidth, node.offsetHeight];
    const x = Math.min(f.x + f.w - w / 2 - 6, Math.max(f.x + w / 2 + 6, p.x));
    const box = place(
      { x, y: Math.min(p.y + drop, innerHeight - h - 4), w, h },
      taken,
    );
    node.style.transform = `translate(-50%, 0) translate(${box.x.toFixed(1)}px, ${box.y.toFixed(1)}px)`;
    node.classList.toggle("here", here);
  };
  const met = view.at === "meet" ? pond.metAt(t) : null;
  if (met && meeting)
    put(meeting, onPage(met), -meeting.offsetHeight / 2, t > meetFrom);
  // On the first view the question lies on the lower edge of its ink. Later the name hangs
  // under its point.
  for (const { spot, node, from } of floating) {
    const drop = home ? pond.radius * cam.zoom * 0.96 - node.offsetHeight : 13;
    put(node, onPage(pond.at(spot, t)), drop, t >= from);
  }
}

// ---------- What happens when somebody touches the ink ----------

function splash(p: Point, strength: number, later = 0): void {
  ripples = [
    ...ripples.filter((r) => now() - r.at < 5),
    { ...p, at: now() + later, strength },
  ];
  if (sound) plop(Math.min(1, strength), later);
}
function show(next: View): void {
  view = next;
  if (next.at === "spot") {
    const s = pond.spots.get(next.id);
    if (s) last = stoneOf(s).item.id;
  }
  draw();
  panel.scrollTop = 0;
  panel.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
}
function choose(id: string): void {
  const s = pond.spots.get(id);
  if (!s) return;
  const before = last;
  const t = still.matches ? -99 : now() + 0.15;
  pond.open(id, t);
  splash(pond.at(s), s.parent ? 0.7 : 1);
  const pair = [id, before].sort().join("+");
  if (!s.parent && before && before !== id && !pairs.has(pair)) {
    const what = wheel.together.find(
      (m) => m.stones.includes(id) && m.stones.includes(before),
    );
    const other = pond.spots.get(before);
    if (what && other) {
      pairs.add(pair);
      splash(pond.meet(other, s, still.matches ? -99 : t + 1.5), 1, 1.6);
      last = id;
      show({ at: "meet", pair: [before, id], what });
      return;
    }
  }
  show({ at: "spot", id });
}
const acts: Acts = {
  go: (id) => {
    show({ at: "spot", id });
  },
  back: () => {
    const s = view.at === "spot" ? pond.spots.get(view.id) : undefined;
    show(s?.parent ? { at: "spot", id: s.parent.item.id } : { at: "home" });
  },
  home: () => {
    show({ at: "home" });
  },
  print: () => void print(),
};

async function print(): Promise<void> {
  const w = WORDS[lang];
  const page = await makePrint(pond, lang);
  const url = page.toDataURL("image/jpeg", 0.92);
  const blob = await (await fetch(url)).blob().catch(() => null);
  const file =
    blob && new File([blob], "open-futures.jpg", { type: "image/jpeg" });
  const canShare = Boolean(file && navigator.canShare?.({ files: [file] }));
  // A preview inside another page can't save files, so it only shows the picture.
  const framed = window.self !== window.top;
  dialog.replaceChildren(
    el("h2", {}, w.print),
    el("p", {}, w.printHint),
    el("img", {
      src: url,
      alt: pond.opened
        .map((id) => pond.spots.get(id)?.item.short[lang])
        .join(", "),
    }),
    ...(framed ? [el("p", {}, w.hold)] : []),
    el(
      "div",
      { class: "acts" },
      el(
        "button",
        {
          type: "button",
          click: () => {
            dialog.close();
          },
        },
        w.close,
      ),
      !framed &&
        el(
          "a",
          { class: "button", href: url, download: "open-futures.jpg" },
          w.save,
        ),
      !framed && canShare && file
        ? el(
            "button",
            {
              type: "button",
              class: "main",
              click: () => {
                navigator
                  .share({ files: [file], text: wheel.question[lang] })
                  .catch(() => undefined);
              },
            },
            w.share,
          )
        : null,
    ),
  );
  dialog.showModal();
}

// ---------- The words on the page ----------

function introduce(): void {
  const w = WORDS[lang];
  intro.hidden = reading || view.at !== "home";
  intro.replaceChildren(
    el("h1", {}, wheel.question[lang]),
    el("p", {}, last ? w.second : w.lead),
    el("small", {}, wheel.approved_by === null ? w.notice : w.approved),
  );
}
function draw(): void {
  const w = WORDS[lang];
  document.documentElement.lang = lang;
  document.title = wheel.question[lang];
  const flip = (label: string, act: () => void): HTMLElement =>
    el("button", { type: "button", click: act }, label);
  top.replaceChildren(
    el("span", {}, `Open Futures${wheel.draft ? `. ${w.draft}` : ""}`),
    el(
      "nav",
      {},
      water &&
        !reading &&
        el(
          "button",
          {
            type: "button",
            "aria-pressed": String(sound),
            click: () => {
              sound = !sound;
              if (sound) plop(0.5);
              draw();
            },
          },
          w.sound,
        ),
      water &&
        flip(reading ? w.asWater : w.asText, () => {
          reading = !reading;
          draw();
          scrollTo(0, 0);
        }),
      flip(w.other, () => {
        lang = lang === "en" ? "pt-BR" : "en";
        keepLang(lang);
        draw();
      }),
    ),
  );
  document.body.classList.toggle("reading", reading);
  document.body.classList.toggle("home", view.at === "home");
  text.hidden = !reading;
  text.replaceChildren(
    ...(reading
      ? [...(water ? [] : [el("p", {}, w.noWater)]), ...asText(lang)]
      : []),
  );
  introduce();
  const s = view.at === "spot" ? pond.spots.get(view.id) : undefined;
  panel.hidden = reading || view.at === "home";
  if (view.at === "meet")
    panel.replaceChildren(
      ...meetPanel(
        view.what,
        view.pair.map((id) => pond.spots.get(id)?.item.short[lang] ?? ""),
        lang,
        acts,
      ),
    );
  else panel.replaceChildren(...(s ? spotPanel(s, lang, acts) : []));
  labels.hidden = reading;
  floaters();
  moved = true;
}

// ---------- The surface ----------

let finger: Point | null = null;
let stirred = false;
canvas.addEventListener("pointerdown", (e) => {
  finger = { x: e.clientX, y: e.clientY };
  stirred = false;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => {
  if (!finger) return;
  const [dx, dy] = [e.clientX - finger.x, e.clientY - finger.y];
  if (Math.hypot(dx, dy) < 22) return;
  const k = 0.55 / cam.zoom;
  pond.stir(onWater(finger.x, finger.y), dx * k, dy * k, 64 / cam.zoom, now());
  finger = { x: e.clientX, y: e.clientY };
  stirred = true;
  moved = true;
});
/** A touch that didn't move is a drop. One that moved has stirred the water, and that is all. */
canvas.addEventListener("click", (e) => {
  if (stirred) return;
  const hit = floating.find(({ spot }) => {
    const p = onPage(pond.at(spot));
    const r = view.at === "home" ? pond.radius * cam.zoom * 0.85 : 26;
    return Math.hypot(p.x - e.clientX, p.y - e.clientY) < r;
  });
  if (hit) choose(hit.spot.item.id);
  else splash(onWater(e.clientX, e.clientY), 0.35);
});
for (const end of ["pointerup", "pointercancel"])
  canvas.addEventListener(end, () => (finger = null));
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !dialog.open && view.at !== "home") acts.back();
});

function size(): void {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  const aspect = innerWidth / innerHeight;
  // The address bar of a phone comes and goes. That is no reason to lay everything out again.
  if (Math.abs(aspect / pond.aspect - 1) > 0.2) {
    const was = intro.hidden;
    intro.hidden = false;
    pond = pond.again(...room());
    intro.hidden = was;
    if (view.at === "meet") {
      const [a, b] = view.pair.map((id) => pond.spots.get(id));
      if (a && b) pond.meet(a, b, -99);
    }
    cam = target();
    floaters();
  }
  moved = true;
}
addEventListener("resize", size);

// Slower machines get a coarser picture while things move, never a slower one.
let quality = 0.75;
let fine = false;
let before = 0;
let nextRipple = 3;
function frame(): void {
  requestAnimationFrame(frame);
  if (!water || reading || document.hidden) return;
  const t = now();
  const step = Math.min(0.05, t - before);
  if (before > 0 && t - before > 0.034 && !fine)
    quality = Math.max(0.45, quality * 0.97);
  before = t;
  const to = target();
  const ease = still.matches ? 1 : 1 - Math.exp(-step * 3.2);
  const far =
    Math.hypot(to.x - cam.x, to.y - cam.y) * cam.zoom +
    Math.abs(to.zoom / cam.zoom - 1) * 400;
  if (far > 0.3) {
    cam = {
      x: cam.x + (to.x - cam.x) * ease,
      y: cam.y + (to.y - cam.y) * ease,
      zoom: cam.zoom * (to.zoom / cam.zoom) ** ease,
    };
    moved = true;
  }
  const busy = moved || t < pond.busyUntil() + 0.1 || finger !== null;
  if (busy) {
    water.drawInk(pond.ops, cam, t, quality, false);
    fine = false;
  } else if (!fine) {
    water.drawInk(pond.ops, cam, t, 1, true);
    fine = true;
  } else if (still.matches) {
    float(t);
    return;
  }
  moved = false;
  // Now and then something falls by itself, so the water looks alive before anybody touches it.
  if (view.at === "home" && !still.matches && t > nextRipple) {
    const all = [...floating];
    const f = all[Math.floor(Math.random() * all.length)];
    if (f)
      ripples = [
        ...ripples.slice(-8),
        { ...pond.at(f.spot), at: t, strength: 0.45 },
      ];
    nextRipple = t + 2.5 + Math.random() * 2;
  }
  water.drawSurface(ripples, cam, t, still.matches);
  float(t);
}

size();
cam = target();
draw();
const asked = location.hash.slice(1);
if (wheel.stones.some((s) => s.id === asked)) choose(asked);
frame();
