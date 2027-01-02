import "@fontsource/young-serif/400.css";
import "@fontsource-variable/karla/index.css";
import "./style.css";
import { face, type Icon } from "../shared/options";
import { arrived } from "../shared/arrive";
import { el } from "../shared/dom";
import { option, reached } from "../shared/count";
import { firstLang, keepLang, type Lang } from "../shared/lang";
import { describe } from "../shared/evidence";
import { ways } from "../shared/ways";
import { wheel, type Meeting, type Stone } from "./data";
import type { Point } from "./marble";
import { asText, meetPanel, spotPanel, type Acts } from "./panel";
import { PALETTE, Pond, pairOf, type Spot } from "./pond";
import { Pool, placeFor, shapeOf, shores, type Place } from "./pool";
import { makePrint, type Said } from "./print";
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
/** The meeting that somebody came from, so that Back leads there again. */
let cameFrom: View | null = null;
/** Somebody moved the ink, so there is something to wash away. */
let touched = false;
/** When the clear water has pushed all the ink off the page. */
let cleanAt = Infinity;

let start = performance.now();
const now = (): number => (performance.now() - start) / 1000;

/** The pictures of the pool. Without them the ink lies on flat water, and everything else is the same. */
let pool: Place | null = null;
let water: Water | null = null;
function fill(): void {
  try {
    water = pool && new Pool(canvas, PALETTE, pool);
  } catch (e) {
    console.warn(e);
    pool = null;
  }
  try {
    water ??= new Water(canvas, PALETTE);
  } catch {
    reading = true;
  }
}
/** The space between the words above and the words below, in units of half the page. */
function room(): [aspect: number, top: number, bottom: number] {
  const y = (px: number): number => (px / innerHeight) * 2 - 1;
  const lead = intro.querySelector("p")?.getBoundingClientRect().bottom ?? 0;
  const note = intro.querySelector("small")?.getBoundingClientRect();
  const title = intro.querySelector("h1")?.getBoundingClientRect().bottom ?? 0;
  const below = note && note.top > innerHeight / 2;
  const top = Math.max(lead, title, below ? 0 : (note?.bottom ?? 0));
  const aspect = innerWidth / innerHeight;
  const [from, to] = pool ? shores(aspect) : [-1, 1];
  return [
    aspect,
    Math.max(y(top + 10), from + 0.05),
    Math.min(y(below ? note.top - 8 : innerHeight - 14), to),
  ];
}
/** The words are part of the layout, so the letters have to be there first. */
[pool] = await Promise.all([
  placeFor(shapeOf(innerWidth / innerHeight)).catch((e: unknown) => {
    console.warn(e);
    return null;
  }),
  Promise.race([
    Promise.all([
      document.fonts.load('400 40px "Young Serif"'),
      document.fonts.load('400 17px "Karla Variable"'),
    ]),
    new Promise((done) => setTimeout(done, 1200)),
  ]).catch(() => undefined),
]);
fill();
introduce();
/** Where the ink may be. The words can change after the first drops, for example the language. */
let space = room();
let pond = new Pond(wheel, ...space);
if (still.matches) for (const o of pond.ops) o.at = -99;
let ripples: Ripple[] = [];
let cam: Camera = { x: 0, y: 0, zoom: innerHeight / 2 };
let moved = true;

const stoneOf = (s: Spot): Spot => (s.parent ? stoneOf(s.parent) : s);
const depth = (s: Spot): number => (s.parent ? depth(s.parent) + 1 : 0);
const RINGS = ["drop", "first ring", "second ring", "third ring"] as const;

// ---------- The stones in the pool ----------

/** When the drops began to fall. Each stone comes up with its own. */
let fell = 0;
const stands = wheel.stones.map((s) => ({
  id: s.id,
  thing: s.thing,
  x: 0,
  y: 0,
  size: 0,
  sunk: still.matches ? 0 : 1,
}));
/** A stone sinks when somebody opens its drop, so that it doesn't cover what follows. */
function sink(t: number, step: number): void {
  const spot = view.at === "spot" ? pond.spots.get(view.id) : undefined;
  const opened = spot && stoneOf(spot).item.id;
  const washed = cleanAt < Infinity;
  stands.forEach((s, i) => {
    const own = pond.spots.get(s.id);
    // The clear water pushes the ink away, and no stone.
    if (own && !washed) {
      const p = pond.at(own, t);
      s.size = pond.radius / 0.3375;
      s.x = p.x;
      // On a phone the question covers the lower half of a drop, so the thing stands in the upper one.
      s.y = p.y - (pond.aspect < 0.85 ? pond.radius * 0.24 : 0);
    }
    const waits = !still.matches && t < fell + 0.5 + i * 0.24;
    const down = washed || waits || s.id === opened;
    const by = still.matches ? 1 : step / 1.3;
    s.sunk = Math.min(1, Math.max(0, s.sunk + (down ? by : -by)));
  });
}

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
/** How far somebody has zoomed and moved away from where the camera would look by itself. */
let held: { x: number; y: number; zoom: number } | null = null;
function target(): Camera {
  const to = base();
  return held
    ? { x: to.x + held.x, y: to.y + held.y, zoom: to.zoom * held.zoom }
    : to;
}
function base(): Camera {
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
  return whole();
}
/** All of the stones. The ink takes more room with every drop, so step back when one would leave. */
function whole(): Camera {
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
  const [, top, bottom] = space;
  const zoom = Math.min(
    innerWidth / (x1 - x0 + pad),
    ((bottom - top) * base) / (y1 - y0 + pad),
  );
  const same = top < pond.top + 0.01 && bottom > pond.bottom - 0.01;
  if (same && zoom > base * 0.95) return { x: 0, y: 0, zoom: base };
  return {
    x: (x0 + x1) / 2,
    y: (y0 + y1) / 2 - ((top + bottom) * base) / 2 / zoom,
    zoom,
  };
}
/** Two fingers were at one place and are at another. The water between them goes along. */
function zoomBy(from: Point, to: Point, by: number): void {
  const [near, all, f] = [base(), whole(), free()];
  const zoom = Math.min(
    near.zoom * 4,
    Math.max(Math.min(near.zoom, all.zoom), cam.zoom * by),
  );
  const p = onWater(from.x, from.y);
  // Nobody gets lost on empty water.
  const keep = (
    v: number,
    own: number,
    mid: number,
    page: number,
    seen: number,
    off: number,
  ): number => {
    const far = Math.max(
      0,
      page / 2 / all.zoom - (seen / 2 - Math.abs(off)) / zoom,
    );
    return Math.min(
      Math.max(mid + far, own),
      Math.max(Math.min(mid - far, own), v),
    );
  };
  cam = {
    x: keep(
      p.x - (to.x - innerWidth / 2) / zoom,
      near.x,
      all.x,
      innerWidth,
      f.w,
      f.x + f.w / 2 - innerWidth / 2,
    ),
    y: keep(
      p.y - (to.y - innerHeight / 2) / zoom,
      near.y,
      all.y,
      innerHeight,
      f.h,
      f.y + f.h / 2 - innerHeight / 2,
    ),
    zoom,
  };
  held = { x: cam.x - near.x, y: cam.y - near.y, zoom: zoom / near.zoom };
  moved = true;
}
/** Almost back is back. */
function settle(): void {
  if (
    held &&
    Math.abs(Math.log(held.zoom)) < 0.08 &&
    Math.hypot(held.x, held.y) * cam.zoom < 40
  )
    held = null;
  moved = true;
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
  // While the ink washes away there is nothing to name.
  if (cleanAt < Infinity) {
    floating = [];
    meeting = null;
    labels.replaceChildren();
    return;
  }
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
      // The edge of the label says this to the eye.
      view.at === "spot" &&
        el(
          "span",
          { class: "unseen" },
          `, ${spot.item.prediction ? WORDS[lang].theirs : WORDS[lang].mine}`,
        ),
    );
    const fresh = spot.parent && !spot.open && pond.busyUntil() > t;
    // On the first view, a name comes up with its stone.
    const drop = view.at === "home" ? fell + 0.5 + i * 0.24 : 0;
    return {
      spot,
      node,
      from: still.matches
        ? 0
        : fresh
          ? t + 0.9 + i * 0.2
          : Math.max(drop, t + 0.1),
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
/** Names never lie on top of each other. The later one moves down, or up where there is no room. */
function place(box: Box, taken: Box[], lowest: number): Box {
  const hits = (y: number): Box | undefined =>
    taken.find(
      (o) =>
        Math.abs(box.x - o.x) < (box.w + o.w) / 2 + 4 &&
        y < o.y + o.h + 5 &&
        o.y < y + box.h + 5,
    );
  const go = (down: boolean): number => {
    let y = box.y;
    for (let o = hits(y), n = 0; o && n < taken.length; o = hits(y), n++)
      y = down ? o.y + o.h + 6 : o.y - box.h - 6;
    return y;
  };
  const down = go(true);
  box = { ...box, y: down + box.h > lowest ? go(false) : down };
  taken.push(box);
  return box;
}
function float(t: number): void {
  const f = free();
  const home = view.at === "home";
  const top = held && home ? ((space[1] + 1) / 2) * innerHeight : f.y;
  const taken: Box[] = [];
  // The panel or the notice begins here.
  const lowest = home ? ((space[2] + 1) / 2) * innerHeight + 4 : f.y + f.h - 4;
  const put = (
    node: HTMLElement,
    p: Point,
    drop: number,
    here: boolean,
  ): void => {
    const [w, h] = [node.offsetWidth, node.offsetHeight];
    const x = Math.min(f.x + f.w - w / 2 - 6, Math.max(f.x + w / 2 + 6, p.x));
    const y = Math.max(top + 4, Math.min(p.y + drop, lowest - h));
    const box = place({ x, y, w, h }, taken, lowest);
    node.style.transform = `translate(-50%, 0) translate(${box.x.toFixed(1)}px, ${box.y.toFixed(1)}px)`;
    node.classList.toggle("here", here);
  };
  const met = view.at === "meet" ? pond.metAt(pairOf(...view.pair), t) : null;
  if (met && meeting)
    put(meeting, onPage(met), -meeting.offsetHeight / 2, t > meetFrom);
  // On the first view the question lies on the lower edge of its ink, or beside it on a phone that lies on its side.
  // Later the name hangs under its point.
  const beside = home && innerHeight <= 480 && innerWidth > innerHeight;
  for (const { spot, node, from } of floating) {
    const drop = home ? pond.radius * cam.zoom * 1.05 - node.offsetHeight : 13;
    const p = onPage(pond.at(spot, t));
    // Somebody who zoomed in sees only the names of what is there.
    const r = home ? pond.radius * cam.zoom * 0.7 : 0;
    if (
      held &&
      (p.x + r < f.x ||
        p.x - r > f.x + f.w ||
        p.y + r < top ||
        p.y - r > lowest)
    )
      node.classList.remove("here");
    else if (beside)
      put(
        node,
        { ...p, x: p.x + pond.radius * cam.zoom * 0.7 + node.offsetWidth / 2 },
        -node.offsetHeight / 2,
        t >= from,
      );
    else put(node, p, drop, t >= from);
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
  held = null;
  if (next.at === "spot") {
    const s = pond.spots.get(next.id);
    if (s) last = stoneOf(s).item.id;
    if (s) reached(RINGS[depth(s)] ?? "third ring", next.id);
  }
  if (next.at === "meet") reached("meeting", pairOf(...next.pair));
  draw();
  panel.scrollTop = 0;
  const place =
    next.at === "home"
      ? (floating.find((f) => f.spot.item.id === last)?.node ??
        intro.querySelector<HTMLElement>("h1"))
      : panel.querySelector<HTMLElement>("h2");
  place?.focus({ preventScroll: true });
}
function choose(id: string): void {
  const s = pond.spots.get(id);
  if (!s) return;
  const before = last;
  const t = still.matches ? -99 : now() + 0.15;
  pond.open(id, t);
  touched = true;
  splash(pond.at(s), s.parent ? 0.7 : 1);
  if (view.at === "meet") cameFrom = view;
  else if (view.at === "home") cameFrom = null;
  if (view.at === "home" && before && before !== id) {
    const what = wheel.together.find(
      (m) => m.stones.includes(id) && m.stones.includes(before),
    );
    const other = pond.spots.get(before);
    if (what && other) {
      // The drop falls once. Its words come back whenever somebody touches the same two.
      if (!pond.meetings.has(pairOf(before, id)))
        splash(pond.meet(other, s, still.matches ? -99 : t + 1.5), 1, 1.6);
      last = id;
      show({ at: "meet", pair: [before, id], what });
      return;
    }
  }
  show({ at: "spot", id });
}
/**
 * One large drop of clear water in the middle pushes everything off the page, as it would on real
 * water. Then the six stones fall again.
 */
const WASH = 1.5;
function wash(): void {
  last = null;
  cameFrom = null;
  touched = false;
  held = null;
  ripples = [];
  view = { at: "home" };
  if (still.matches) renew(-99);
  else {
    const t = now();
    const at = target();
    pond.clear(
      at,
      (3 * Math.hypot(innerWidth, innerHeight)) / at.zoom,
      t,
      WASH,
    );
    splash(at, 1);
    cleanAt = t + WASH * 0.75;
  }
  draw();
  intro.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
}
function renew(t: number): void {
  cleanAt = Infinity;
  // The title is still right. Making it again would lose the place of somebody who uses a keyboard.
  space = room();
  pond = new Pond(wheel, ...space);
  for (const o of pond.ops) o.at += t;
  fell = t;
  cam = target();
  floaters();
  moved = true;
}
const acts: Acts = {
  go: (id) => {
    show({ at: "spot", id });
  },
  back: () => {
    const s = view.at === "spot" ? pond.spots.get(view.id) : undefined;
    if (s?.parent) show({ at: "spot", id: s.parent.item.id });
    else show((s && cameFrom) ?? { at: "home" });
  },
  home: () => {
    show({ at: "home" });
  },
  print: () => void print(),
};

/** The words of the card that is open, for the print. */
function saying(): Said | null {
  if (view.at === "meet") {
    const { what, pair } = view;
    return {
      from: [
        pair
          .map((id) => pond.spots.get(id)?.item.short[lang] ?? "")
          .join(" + "),
      ],
      title: what.short[lang],
      text: describe(null, lang, what.says, what.because),
      imagined: true,
    };
  }
  const s = view.at === "spot" ? pond.spots.get(view.id) : undefined;
  if (!s) return null;
  const from: string[] = [];
  for (let x = s.parent; x; x = x.parent) from.unshift(x.item.short[lang]);
  return {
    from,
    title: s.item.short[lang],
    text: describe(s.item.prediction, lang, s.item.says, s.item.because),
    imagined: !s.item.prediction,
  };
}
// A touch next to the print closes it too.
dialog.addEventListener("click", (e) => {
  if (e.target === dialog) dialog.close();
});
async function print(): Promise<void> {
  const w = WORDS[lang];
  const head = (): HTMLElement =>
    ways(el("h2", { id: "print-title" }, w.print), {
      icon: "close",
      name: w.close,
      act: () => {
        dialog.close();
      },
    });
  const said = saying();
  const page = said && (await makePrint(pond, lang, said).catch(() => null));
  if (!page || !said) {
    dialog.replaceChildren(head(), el("p", {}, w.noPrint));
    dialog.showModal();
    return;
  }
  option("print");
  const url = page.toDataURL("image/jpeg", 0.92);
  const blob = await (await fetch(url)).blob().catch(() => null);
  const file =
    blob && new File([blob], "open-futures.jpg", { type: "image/jpeg" });
  const canShare = Boolean(file && navigator.canShare?.({ files: [file] }));
  // A preview inside another page can't save files, so it only shows the picture.
  const framed = window.self !== window.top;
  dialog.replaceChildren(
    head(),
    el("p", {}, w.printHint),
    el("img", {
      src: url,
      alt: `${said.title}. ${said.text}`,
    }),
    ...(framed ? [el("p", {}, w.hold)] : []),
    el(
      "div",
      { class: "acts" },
      !framed &&
        el(
          "a",
          { class: "button main", href: url, download: "open-futures.jpg" },
          w.save,
        ),
      !framed && canShare && file
        ? el(
            "button",
            {
              type: "button",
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
    el("h1", { tabindex: "-1" }, wheel.question[lang]),
    el("p", {}, last ? w.second : w.lead(wheel.stones.length)),
    el(
      "small",
      {},
      `${w.lines} ${w.signal}${wheel.used_ai ? ` ${w.made}` : ""}`,
    ),
  );
}
const cleaner = (): HTMLElement =>
  el(
    "button",
    {
      type: "button",
      id: "clean",
      hidden: !touched,
      "aria-label": WORDS[lang].cleanLong,
      click: wash,
    },
    ...face("again", WORDS[lang].clean),
  );
function draw(): void {
  const w = WORDS[lang];
  document.documentElement.lang = lang;
  document.title = wheel.question[lang];
  const flip = (
    id: string,
    icon: Icon,
    label: string,
    act: () => void,
  ): HTMLElement =>
    el("button", { type: "button", id, click: act }, ...face(icon, label));
  const held = top.contains(document.activeElement)
    ? document.activeElement?.id
    : undefined;
  const unfolded = Boolean(panel.querySelector("details[open]"));
  top.replaceChildren(
    el(
      "span",
      {},
      el(
        "a",
        { href: "../#futures-wheel", "aria-label": w.lenses },
        "Open Futures",
      ),
      wheel.draft && `. ${w.draft}`,
    ),
    el(
      "nav",
      {},
      !reading && cleaner(),
      water &&
        !reading &&
        el(
          "button",
          {
            type: "button",
            id: "sound",
            "aria-pressed": String(sound),
            click: () => {
              sound = !sound;
              if (sound) plop(0.5);
              draw();
            },
          },
          ...face(sound ? "soundOn" : "soundOff", w.sound),
        ),
      water &&
        flip(
          "read",
          reading ? "view" : "text",
          reading ? w.asWater : w.asText,
          () => {
            reading = !reading;
            draw();
            scrollTo(0, 0);
          },
        ),
      flip("other", "language", w.other, () => {
        lang = lang === "en" ? "pt-BR" : "en";
        keepLang(lang);
        draw();
      }),
    ),
  );
  // The buttons are new, so whoever stood on one of them has to be put back there.
  if (held) document.getElementById(held)?.focus();
  document.body.classList.toggle("reading", reading);
  document.body.classList.toggle("home", view.at === "home");
  text.hidden = !reading;
  text.replaceChildren(
    ...(reading
      ? [...(water ? [] : [el("p", {}, w.noWater)]), ...asText(lang)]
      : []),
  );
  introduce();
  if (!intro.hidden) space = room();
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
  else
    panel.replaceChildren(
      ...(s ? spotPanel(s, lang, !s.parent && cameFrom !== null, acts) : []),
    );
  if (held === "other" && unfolded)
    panel.querySelector("details")?.setAttribute("open", "");
  labels.hidden = reading;
  floaters();
  moved = true;
}

// ---------- The surface ----------

let finger: Point | null = null;
let stirred = false;

/** Every finger on the water or on a name. One stirs. Two zoom and move, and never stir. */
const fingers = new Map<number, Point>();
let zoomed = false;
const grip = (): { mid: Point; wide: number } | null => {
  const [a, b] = [...fingers.values()];
  return a && b
    ? {
        mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        wide: Math.max(24, Math.hypot(a.x - b.x, a.y - b.y)),
      }
    : null;
};
for (const place of [canvas, labels]) {
  place.addEventListener("pointerdown", (e) => {
    // The first finger is always a new start, even if the page missed how the last one left.
    if (e.isPrimary) {
      fingers.clear();
      zoomed = false;
      stirred = false;
      finger = { x: e.clientX, y: e.clientY };
    }
    if (fingers.size < 2)
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size > 1) {
      zoomed = true;
      finger = null;
    }
  });
  // On a trackpad, the same movement arrives as a wheel with Ctrl.
  place.addEventListener(
    "wheel",
    (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const at = { x: e.clientX, y: e.clientY };
      zoomBy(at, at, Math.exp(-Math.max(-40, Math.min(40, e.deltaY)) * 0.01));
      settle();
    },
    { passive: false },
  );
}
addEventListener("pointermove", (e) => {
  if (!fingers.has(e.pointerId)) return;
  const from = grip();
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  const to = grip();
  if (from && to) zoomBy(from.mid, to.mid, to.wide / from.wide);
  else stir(e);
});
for (const end of ["pointerup", "pointercancel"] as const)
  addEventListener(end, (e) => {
    if (!fingers.delete(e.pointerId)) return;
    finger = null;
    if (zoomed) settle();
  });
labels.addEventListener(
  "click",
  (e) => {
    // Fingers that zoomed or stirred didn't choose the name under them. A click of the keyboard
    // has no detail.
    if ((zoomed || stirred) && e.detail > 0) e.stopPropagation();
  },
  true,
);
// The keyboard can reach a name that lies outside of what is zoomed in on.
labels.addEventListener("focusin", (e) => {
  if (held && e.target instanceof Element && !e.target.matches(".here")) {
    held = null;
    moved = true;
  }
});

canvas.addEventListener("pointerdown", (e) => {
  canvas.setPointerCapture(e.pointerId);
});
function stir(e: PointerEvent): void {
  if (!finger) return;
  const [dx, dy] = [e.clientX - finger.x, e.clientY - finger.y];
  if (Math.hypot(dx, dy) < 22) return;
  const k = 0.55 / cam.zoom;
  pond.stir(onWater(finger.x, finger.y), dx * k, dy * k, 64 / cam.zoom, now());
  finger = { x: e.clientX, y: e.clientY };
  stirred = true;
  touched = true;
  get("clean").hidden = false;
  moved = true;
}
/** A touch that didn't move is a drop. One that moved has stirred the water, and that is all. */
canvas.addEventListener("click", (e) => {
  if (stirred || zoomed) return;
  const hit = floating.find(({ spot }) => {
    const p = onPage(pond.at(spot));
    const r = view.at === "home" ? pond.radius * cam.zoom * 0.85 : 26;
    return Math.hypot(p.x - e.clientX, p.y - e.clientY) < r;
  });
  if (hit) choose(hit.spot.item.id);
  else splash(onWater(e.clientX, e.clientY), 0.35);
});
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !dialog.open && !reading && view.at !== "home")
    acts.back();
});

/** The pixels for one point of the page. A slow machine gets fewer. */
let sharp = 2;
function size(): void {
  const dpr = Math.min(devicePixelRatio || 1, sharp);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  const aspect = innerWidth / innerHeight;
  // The address bar of a phone comes and goes. That is no reason to lay everything out again.
  if (Math.abs(aspect / pond.aspect - 1) > 0.2) {
    const was = intro.hidden;
    intro.hidden = false;
    space = room();
    pond = pond.again(...space);
    held = null;
    intro.hidden = was;
    cam = target();
    floaters();
  }
  const shape = shapeOf(aspect);
  if (pool && pool.shape !== shape)
    placeFor(shape).then(
      (place) => {
        if (shapeOf(innerWidth / innerHeight) !== shape) return;
        pool = place;
        if (water instanceof Pool) water.lay(place);
        moved = true;
      },
      () => undefined,
    );
  moved = true;
}
addEventListener("resize", size);
// A phone may take the drawing away from a page in the background, and give it back later.
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
});
canvas.addEventListener("webglcontextrestored", () => {
  water = null;
  fill();
  if (!water) draw();
  moved = true;
});

// Slower machines get a coarser picture while things move, never a slower one.
let quality = 0.75;
let fine = false;
let before = 0;
let nextRipple = 3;
let slow = 0;
function frame(): void {
  requestAnimationFrame(frame);
  if (!water || reading || document.hidden) return;
  const t = now();
  const step = Math.min(0.05, t - before);
  if (before > 0 && t - before > 0.034 && !fine)
    quality = Math.max(0.45, quality * 0.97);
  // The pool itself can be too much, even when nothing moves.
  slow = fine && t - before > 0.04 ? slow + 1 : 0;
  if (slow > 20 && sharp > 1 && devicePixelRatio > 1) {
    sharp = Math.max(1, sharp - 0.5);
    slow = 0;
    size();
  }
  before = t;
  if (t >= cleanAt) renew(t);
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
  sink(t, step);
  if (water instanceof Pool)
    water.drawSurface(ripples, cam, t, still.matches, stands);
  else water.drawSurface(ripples, cam, t, still.matches);
  arrived();
  float(t);
}

start = performance.now();
size();
cam = target();
draw();
const asked = location.hash.slice(1);
if (wheel.stones.some((s) => s.id === asked)) choose(asked);
if (!water) arrived();
frame();
