import { num } from "./num";
import "./style.css";
import { face, type Icon } from "../shared/options";
import { arrived as pageArrived } from "../shared/arrive";
import { el } from "../shared/dom";
import { reached } from "../shared/count";
import { firstLang, keepLang, type Lang } from "../shared/lang";
import { triangle } from "./data";
import { asText, panel as panelOf, type Acts, type Tab } from "./panel";
import {
  FORCES,
  REACH,
  Ropes,
  corner,
  placeOf,
  way,
  type Force,
  type Place,
  type Point,
  type Rope,
} from "./rope";
import { Pace } from "./pace";
import { HIGH, Scene } from "./scene";
import { WORDS } from "./words";

const get = <T extends HTMLElement>(id: string): T =>
  document.getElementById(id) as T;
const canvas = get<HTMLCanvasElement>("view");
const [top, panel, stage, tags, place, text] = [
  "top",
  "panel",
  "stage",
  "tags",
  "place",
  "text",
].map((id) => get(id)) as [
  HTMLElement,
  HTMLElement,
  HTMLElement,
  HTMLElement,
  HTMLElement,
  HTMLElement,
];
const ring = get<HTMLButtonElement>("ring");
const live = get("live");
const still = matchMedia("(prefers-reduced-motion: reduce)");
/** The two layouts for small screens, as in style.css. There, what the ring says is the first thing in the panel. */
const small = matchMedia(
  "(max-width: 820px) and (orientation: portrait), (max-width: 559px), (max-width: 640px) and (min-height: 561px), (max-height: 560px) and (orientation: landscape) and (min-width: 560px)",
);
const said = el("div", { id: "said" });

let lang: Lang = firstLang();
let reading = false;
/** The browser can't draw, or has taken the drawing away. */
let failed = false;
let tab: Tab = "prediction";
const asked = location.hash.slice(1);
let question =
  triangle.questions.find((q) => q.id === asked) ?? triangle.questions[0];
/** Where somebody left the ring for each question. Only this page knows, and it forgets when it closes. */
const left = new Map<string, Point>();

const ropes = new Ropes();
let scene: Scene | null = null;
let at: Place = { at: "middle" };
/** The hand on the ring: which finger, how far from the middle of the ring it took hold, and where the ring was. */
let hand: { id: number; dx: number; dy: number; from: Point } | null = null;
/** The ring moves by itself to here, and is let go when it arrives. */
let errand: { to: Point; until: number } | null = null;

// ---------- Words ----------

const same = (a: Place, b: Place): boolean =>
  JSON.stringify(a) === JSON.stringify(b);

function sayPlace(): void {
  const w = WORDS[lang];
  const q = question;
  if (!q) return;
  const held = hand !== null;
  const back = el(
    "button",
    {
      type: "button",
      id: "reset",
      click: () => {
        send({ x: 0, y: 0 });
        ring.focus({ preventScroll: true });
      },
    },
    w.reset,
  );
  const focus = document.activeElement?.id === "reset";
  const mark = el(
    "p",
    { class: at.at === "corner" ? "mark" : "none" },
    ...(at.at === "middle"
      ? [el("b", {}, held ? w.held : w.middle), ` ${w.middleMore}`]
      : at.at === "between"
        ? [
            el("b", {}, w.between(...at.forces)),
            held ? ` ${w.betweenMore}` : "",
          ]
        : [`${w.won(at.force)}. ${w.mine}`]),
  );
  const wins =
    at.at === "corner"
      ? [el("p", { class: "wins" }, q[at.force].wins[lang])]
      : [];
  const why =
    held || at.at === "middle"
      ? []
      : [
          el(
            "p",
            { class: "ask" },
            el("b", {}, at.at === "corner" ? w.ask(at.force) : w.askBetween),
            ` ${w.yours}`,
          ),
        ];
  const reset = held || at.at === "middle" ? [] : [back];
  const { x, y } = ropes.ring;
  const side =
    at.at === "middle" || (y > 0.02 && Math.abs(x) < 0.05)
      ? ""
      : x > 0
        ? " left"
        : " right";
  place.className = at.at + side;
  if (small.matches) {
    place.replaceChildren(mark, ...reset);
    said.replaceChildren(...wins, ...why);
  } else {
    place.replaceChildren(mark, ...wins, ...why, ...reset);
    said.replaceChildren();
  }
  said.className = at.at;
  if (focus)
    (document.getElementById("reset") ?? ring).focus({ preventScroll: true });
  // A screen reader hears it once, and only when it changed.
  const all = [mark, ...wins, ...why].map((e) => e.textContent).join(" ");
  if (live.textContent === all) return;
  live.textContent = all;
  if (small.matches && at.at !== "middle") panel.scrollTop = 0;
}

function show(): void {
  const w = WORDS[lang];
  const q = question;
  document.documentElement.lang = lang;
  document.title = triangle.question[lang];
  document.body.classList.toggle("reading", reading);
  const flip = (
    id: string,
    icon: Icon,
    label: string,
    act: () => void,
  ): HTMLElement =>
    el("button", { type: "button", id, click: act }, ...face(icon, label));
  const focus = document.activeElement?.id;
  top.replaceChildren(
    el(
      "a",
      { href: "../#futures-triangle", "aria-label": w.lenses },
      "Open Futures",
    ),
    ...(triangle.draft ? [el("span", { class: "draft" }, w.draft)] : []),
    el("h1", {}, triangle.question[lang]),
    el(
      "nav",
      {},
      !failed &&
        flip(
          "read",
          reading ? "view" : "text",
          reading ? w.asRopes : w.asText,
          () => {
            reading = !reading;
            show();
            scrollTo(0, 0);
            wake();
          },
        ),
      flip("other", "language", w.other, () => {
        lang = lang === "en" ? "pt-BR" : "en";
        keepLang(lang);
        show();
        wake();
      }),
    ),
  );
  text.hidden = !reading;
  panel.hidden = stage.hidden = place.hidden = reading || !q;
  text.replaceChildren(
    ...(reading
      ? [
          ...(!failed ? [] : [el("p", { class: "none" }, w.noRopes)]),
          ...asText(lang),
        ]
      : []),
  );
  if (q) {
    const open =
      Boolean(panel.querySelector("details[open]")) && focus === "other";
    panel.replaceChildren(said, ...panelOf(q, tab, lang, acts));
    if (open) panel.querySelector("details")?.setAttribute("open", "");
    tags.replaceChildren(
      ...FORCES.map((f) =>
        el(
          "button",
          {
            type: "button",
            id: `tag-${f}`,
            class: `tag ${f}`,
            "aria-pressed": String(tab === f),
            click: () => {
              acts.tab(f);
            },
          },
          el("b", {}, w.name[f]),
          " ",
          el("span", {}, w.does[f]),
        ),
      ),
    );
  }
  ring.setAttribute("aria-label", w.ring);
  sayPlace();
  // The buttons are new, so whoever stood on one of them has to be put back there.
  if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
}

const acts: Acts = {
  tab: (t) => {
    tab = t;
    if (t !== "prediction") reached("rope", `${question?.id ?? ""} ${t}`);
    show();
    panel.scrollTop = 0;
    // A small screen shows the words of the rope first, and not the question again.
    const row = panel.querySelector(".tabs");
    if (small.matches && row)
      panel.scrollTop =
        row.getBoundingClientRect().top - panel.getBoundingClientRect().top;
    if (t !== "prediction") tug(t);
  },
  go: (id) => {
    const q = triangle.questions.find((x) => x.id === id);
    if (!q || !question) return;
    question = q;
    tab = "prediction";
    show();
    panel.scrollTop = 0;
    if (!["before", "after"].includes(document.activeElement?.id ?? ""))
      panel.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
    send(left.get(id) ?? { x: 0, y: 0 });
  },
  pull: (f) => {
    send(corner(f));
  },
};

// ---------- The ring ----------

const now = (): number => performance.now() / 1000;
let awake = 0;
let running = false;
/** Goes on drawing until nothing moves any more. */
function wake(seconds = 5): void {
  awake = Math.max(awake, now() + seconds);
  if (running) return;
  running = true;
  before = now();
  requestAnimationFrame(frame);
}
/** Where a tug on a rope started, and where the ring goes back to. */
let back: Point | null = null;
/** Where the arrow keys want the ring. Heavy ropes may stop it a little earlier. */
let wanted: Point | null = null;
/** Moves the ring somewhere without a hand. */
function send(to: Point): void {
  hand = null;
  ring.classList.remove("held");
  back = null;
  wanted = to;
  ropes.hold(to);
  if (still.matches) {
    ropes.settle();
    ropes.hold(null);
    ropes.settle();
    arrived();
  } else errand = { to, until: now() + 2.5 };
  wake();
}
/** The ring has come to rest where somebody put it. */
function arrived(): void {
  errand = null;
  if (question) left.set(question.id, { ...ropes.ring });
  at = placeOf(ropes.ring, at);
  // Only that it was pulled. Where to is nobody's business.
  if (at.at !== "middle") reached("ring", question?.id);
  sayPlace();
}
/** A rope that somebody chose is pulled a little, so it is clear which one it is. */
function tug(f: Force): void {
  if (still.matches || errand || hand || !ropes.asleep) return;
  const w = way(f);
  const { x, y } = ropes.ring;
  ropes.hold({ x: x + w.x * 0.012, y: y + w.y * 0.012 });
  errand = { to: { x, y }, until: now() + 0.16 };
  back = { x, y };
  wake();
}

const under = (e: PointerEvent): Point => {
  const box = canvas.getBoundingClientRect();
  return (
    scene?.under(e.clientX - box.left, e.clientY - box.top) ?? { x: 0, y: 0 }
  );
};
function letGo(): void {
  if (!hand) return;
  hand = null;
  ring.classList.remove("held");
  ropes.hold(null);
  if (still.matches) ropes.settle();
  arrived();
  wake();
}
ring.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 || !scene) return;
  if (hand) return;
  const p = under(e);
  hand = {
    id: e.pointerId,
    dx: ropes.ring.x - p.x,
    dy: ropes.ring.y - p.y,
    from: { ...ropes.ring },
  };
  errand = back = wanted = null;
  ring.setPointerCapture(e.pointerId);
  ring.classList.add("held");
  ropes.hold({ ...ropes.ring });
  sayPlace();
  wake();
});
ring.addEventListener("pointermove", (e) => {
  if (!hand || e.pointerId !== hand.id) return;
  const p = under(e);
  ropes.hold({ x: p.x + hand.dx, y: p.y + hand.dy });
  wake();
});
for (const end of ["pointerup", "pointercancel", "lostpointercapture"] as const)
  ring.addEventListener(end, (e) => {
    if (hand?.id === e.pointerId) letGo();
  });
// Whoever puts down a second finger, anywhere, wants to zoom.
addEventListener("pointerdown", (e) => {
  if (hand && e.pointerId !== hand.id) letGo();
});
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && hand) send(hand.from);
});
const KEYS: Record<string, [number, number] | undefined> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};
ring.addEventListener("keydown", (e) => {
  if (e.key === "Home") {
    e.preventDefault();
    send({ x: 0, y: 0 });
    return;
  }
  const k = KEYS[e.key];
  if (!k) return;
  e.preventDefault();
  const from = wanted ?? ropes.ring;
  const far = Math.hypot(from.x + k[0] * 0.03, from.y + k[1] * 0.03);
  const s = far > REACH ? REACH / far : 1;
  send({ x: (from.x + k[0] * 0.03) * s, y: (from.y + k[1] * 0.03) * s });
});

// ---------- One picture after the other ----------

const FINE = Math.min(2, devicePixelRatio || 1);
const pace = new Pace();
let before = 0;
let crisp = false;

function frame(): void {
  if (!scene || reading) {
    running = false;
    return;
  }
  const t = now();
  const gap = t - before;
  const step = Math.min(0.05, gap);
  before = t;
  // The sharp picture at the end of a movement takes longer, and says nothing about the others.
  if (!crisp) pace.feed(gap);
  crisp = false;
  if (errand && t > errand.until) {
    if (back) {
      // The tug is over, and the ring goes back to where it was.
      ropes.hold(back);
      errand = { to: back, until: t + 0.5 };
      back = null;
    } else {
      ropes.hold(null);
      arrived();
    }
  } else if (
    errand &&
    !back &&
    Math.hypot(ropes.ring.x - errand.to.x, ropes.ring.y - errand.to.y) < 0.0012
  ) {
    ropes.hold(null);
    arrived();
  }
  // Without motion, the ropes jump to where they would be a moment later.
  if (still.matches && hand) ropes.settle(60);
  else ropes.go(step);
  if (!still.matches) {
    for (const f of ropes.jerks) scene.jerk(f, ropes, t);
    scene.drift(
      step * Math.min(1, Math.max(0, awake - t) + (scene.dusty ? 0.6 : 0)),
      t,
    );
  }
  ropes.jerks = [];
  const next = placeOf(ropes.ring, at);
  if (!same(next, at)) {
    at = next;
    sayPlace();
  }
  const busy =
    floats(still.matches ? Infinity : step) ||
    hand !== null ||
    errand !== null ||
    !ropes.asleep ||
    (!still.matches && (scene.dusty || t < awake));
  if (!busy) {
    // The last picture stays, so it is the best one.
    crisp = true;
    running = false;
  }
  const { sharp, hair } = pace.level;
  scene.draw(ropes, t, busy ? FINE * sharp : FINE, busy ? hair : 1);
  if (busy) requestAnimationFrame(frame);
}

/** Where the tags are now. They follow their ropes, and glide when they have to make room. */
const hangs = new Map<Force, Point>();
/** Puts the tags and the handle where the ropes and the ring are. Says if a tag is still on its way. */
function floats(step: number): boolean {
  if (!scene) return false;
  const { x, y } = scene.where([ropes.ring.x, ropes.ring.y, HIGH]);
  const edge = scene.where([ropes.ring.x + 0.1, ropes.ring.y, HIGH]);
  const r = Math.max(44, edge.x - x);
  const s = stage.getBoundingClientRect();
  const over = place.getBoundingClientRect();
  /** What a tag may not cover: the ring, the words on the picture, and the tags before it. */
  const taken = [
    { x, y, w: r * 1.6, h: r * 1.6 },
    {
      x: over.left + over.width / 2,
      y: over.top + over.height / 2,
      w: over.width,
      h: over.height,
    },
  ];
  const on = scene;
  /** Where the other ropes are, from the eye on. A tag on one of them would name the wrong rope. */
  const others = (own: Rope): Point[] =>
    ropes.ropes
      .filter((o) => o !== own)
      .flatMap((o) =>
        Array.from({ length: o.at.length / 2 }, (_, i) =>
          on.where([num(o.at, i * 2), num(o.at, i * 2 + 1), 0.02]),
        ),
      );
  const puts: [HTMLElement, string][] = [];
  const spots = new Map<Force, Point>();
  const hung = ropes.ropes.flatMap((rope) => {
    const tag = document.getElementById(`tag-${rope.force}`);
    return tag
      ? [{ rope, tag, box: { w: tag.offsetWidth, h: tag.offsetHeight } }]
      : [];
  });
  // First whoever has room on the own rope, then the others next to theirs.
  for (const find of [onRope, nextTo])
    for (const { rope, box } of hung) {
      if (spots.has(rope.force)) continue;
      const spot = find(rope, box, s, taken, others(rope), on);
      if (!spot) continue;
      spots.set(rope.force, spot);
      taken.push({ ...spot, ...box });
    }
  let moving = false;
  for (const { rope, tag, box } of hung) {
    const { force } = rope;
    const { w, h } = box;
    const spot = spots.get(force);
    if (!spot) continue;
    const was = hangs.get(force) ?? spot;
    const k = 1 - Math.exp(-step * 16);
    const far = Math.hypot(spot.x - was.x, spot.y - was.y);
    const now =
      far < 0.4
        ? spot
        : { x: was.x + (spot.x - was.x) * k, y: was.y + (spot.y - was.y) * k };
    if (far >= 0.4) moving = true;
    hangs.set(force, now);
    puts.push([
      tag,
      `translate(${(now.x - w / 2).toFixed(1)}px, ${(now.y - h / 2).toFixed(1)}px) rotate(${String(TILT[force])}deg)`,
    ]);
  }
  ring.style.width = ring.style.height = `${(r * 2).toFixed(0)}px`;
  ring.style.transform = `translate(${(x - r).toFixed(1)}px, ${(y - r).toFixed(1)}px)`;
  for (const [tag, to] of puts) tag.style.transform = to;
  return moving;
}
interface Box extends Point {
  w: number;
  h: number;
}
type Find = (
  rope: Rope,
  size: { w: number; h: number },
  s: DOMRect,
  taken: Box[],
  others: Point[],
  on: Scene,
) => Point | null;
const inside = (p: Point, { w, h }: { w: number; h: number }, s: DOMRect) =>
  p.x - w / 2 >= s.left + 6 &&
  p.x + w / 2 <= s.right - 6 &&
  p.y - h / 2 >= s.top + 2 &&
  p.y + h / 2 <= s.bottom - 6;
const free = (
  p: Point,
  { w, h }: { w: number; h: number },
  taken: Box[],
  others: Point[],
): boolean =>
  taken.every(
    (o) =>
      Math.abs(o.x - p.x) >= (o.w + w) / 2 + 2 ||
      Math.abs(o.y - p.y) >= (o.h + h) / 2 + 2,
  ) &&
  others.every(
    (o) => Math.abs(o.x - p.x) >= w / 2 + 6 || Math.abs(o.y - p.y) >= h / 2 + 6,
  );
/** A place for a tag on its rope that covers nothing else. */
const onRope: Find = (rope, size, s, taken, others, on) => {
  const last = rope.at.length / 2 - 3;
  const point = (i: number): Point => ({
    x: num(rope.at, i * 2),
    y: num(rope.at, i * 2 + 1),
  });
  const from = (i: number, c: Point): number =>
    Math.hypot(point(i).x - c.x, point(i).y - c.y);
  // It hangs on its rope, but never on the eye next to the ring.
  let first = 0;
  while (
    first < last &&
    (from(first, { x: 0, y: 0 }) < TAG[rope.force] ||
      from(first, ropes.ring) < 0.25)
  )
    first++;
  const order = [
    ...Array.from({ length: last - first + 1 }, (_, k) => first + k),
    ...Array.from({ length: first }, (_, k) => first - 1 - k).filter(
      (i) => from(i, ropes.ring) > 0.19,
    ),
  ];
  for (const i of order) {
    const p = on.where([point(i).x, point(i).y, 0.03]);
    if (inside(p, size, s) && free(p, size, taken, others)) return p;
  }
  return null;
};
/** On a small screen there may be none. Then the nearest place next to what can be seen of the rope, and of its eye. */
const nextTo: Find = (rope, size, s, taken, others, on) => {
  const eye = [0.45, 0.7, 1].map((k) => ({
    x: ropes.ring.x + (num(rope.at, 0) - ropes.ring.x) * k,
    y: ropes.ring.y + (num(rope.at, 1) - ropes.ring.y) * k,
  }));
  const rest = Array.from({ length: rope.at.length / 2 }, (_, i) => ({
    x: num(rope.at, i * 2),
    y: num(rope.at, i * 2 + 1),
  }));
  const seen = [...eye, ...rest]
    .map((p) => on.where([p.x, p.y, 0.03]))
    .filter(
      (p, i) =>
        i === 0 ||
        (p.x > s.left && p.x < s.right && p.y > s.top && p.y < s.bottom),
    );
  let best: Point | null = null;
  let least = Infinity;
  for (let x = s.left + size.w / 2 + 6; x <= s.right - size.w / 2 - 6; x += 10)
    for (
      let y = s.top + size.h / 2 + 2;
      y <= s.bottom - size.h / 2 - 6;
      y += 8
    ) {
      if (!free({ x, y }, size, taken, others)) continue;
      const far = Math.min(
        ...seen.map((p) =>
          Math.hypot(
            Math.max(0, Math.abs(p.x - x) - size.w / 2),
            Math.max(0, Math.abs(p.y - y) - size.h / 2),
          ),
        ),
      );
      if (far < least) {
        least = far;
        best = { x, y };
      }
    }
  return best;
};
/** How far from the middle each tag hangs on its rope, in metres, and how it lies there. */
const TAG: Record<Force, number> = { pull: 0.31, push: 0.36, weight: 0.33 };
const TILT: Record<Force, number> = { pull: -2.5, push: 2, weight: -3 };

function size(): void {
  if (!scene) return;
  const [c, s] = [
    canvas.getBoundingClientRect(),
    stage.getBoundingClientRect(),
  ];
  if (s.width > 0 && c.width > 0) {
    scene.aim({
      x: (s.left + s.width / 2 - c.left) / c.width,
      y: (s.top + s.height * (s.height > 520 ? 0.46 : 0.54) - c.top) / c.height,
    });
  }
  wake(0.2);
}
addEventListener("resize", size);

async function open(): Promise<void> {
  try {
    scene = await Scene.open(canvas);
    failed = false;
    document.body.classList.add("ready");
  } catch {
    scene = null;
    failed = reading = true;
  }
  pageArrived();
  show();
  size();
  // Somebody may have pulled before the ropes were there.
  if (wanted) send(wanted);
}
/** If somebody was reading the text before the drawing was taken away. */
let was = false;
// A phone may take the drawing away from a page in the background, and give it back later.
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  scene = null;
  if (!failed) was = reading;
  failed = reading = true;
  document.body.classList.remove("ready");
  show();
});
canvas.addEventListener("webglcontextrestored", () => {
  reading = was;
  void open();
});
small.addEventListener("change", () => {
  sayPlace();
  size();
});
document.fonts.addEventListener("loadingdone", size);

show();
await open();
