import { num } from "./num";
import "./style.css";
import { el } from "../shared/dom";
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
} from "./rope";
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
const still = matchMedia("(prefers-reduced-motion: reduce)");

let lang: Lang = firstLang();
let reading = false;
let tab: Tab = "prediction";
const asked = location.hash.slice(1);
let question =
  triangle.questions.find((q) => q.id === asked) ?? triangle.questions[0];
/** Where somebody left the ring for each question. Only this page knows, and it forgets when it closes. */
const left = new Map<string, Point>();

const ropes = new Ropes();
let scene: Scene | null = null;
let at: Place = { at: "middle" };
/** The hand on the ring: which finger, and how far from the middle of the ring it took hold. */
let hand: { id: number; dx: number; dy: number } | null = null;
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
  const why = (ask: string): HTMLElement =>
    el("p", { class: "ask" }, el("b", {}, ask), ` ${w.yours}`);
  const focus = document.activeElement?.id === "reset";
  const { x, y } = ropes.ring;
  const side =
    at.at === "middle" || (y > 0.02 && Math.abs(x) < 0.05)
      ? ""
      : x > 0
        ? " left"
        : " right";
  place.className = at.at + side;
  place.replaceChildren(
    ...(at.at === "middle"
      ? [
          el(
            "p",
            { class: "none" },
            el("b", {}, held ? w.held : w.middle),
            ` ${w.middleMore}`,
          ),
        ]
      : at.at === "between"
        ? [
            el(
              "p",
              { class: "none" },
              el("b", {}, w.between(...at.forces)),
              held ? ` ${w.betweenMore}` : "",
            ),
            ...(held ? [] : [why(w.askBetween), back]),
          ]
        : [
            el("p", { class: "mark" }, `${w.won(at.force)}. ${w.mine}`),
            el("p", { class: "wins" }, q[at.force].wins[lang]),
            ...(held ? [] : [why(w.ask(at.force)), back]),
          ]),
  );
  if (focus)
    (document.getElementById("reset") ?? ring).focus({ preventScroll: true });
}

function show(): void {
  const w = WORDS[lang];
  const q = question;
  document.documentElement.lang = lang;
  document.title = triangle.question[lang];
  document.body.classList.toggle("reading", reading);
  const flip = (id: string, label: string, act: () => void): HTMLElement =>
    el("button", { type: "button", id, click: act }, label);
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
      scene &&
        flip("read", reading ? w.asRopes : w.asText, () => {
          reading = !reading;
          show();
          scrollTo(0, 0);
          wake();
        }),
      flip("other", w.other, () => {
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
          ...(scene || !failed ? [] : [el("p", { class: "none" }, w.noRopes)]),
          ...asText(lang),
        ]
      : []),
  );
  if (q) {
    const open =
      Boolean(panel.querySelector("details[open]")) && focus === "other";
    panel.replaceChildren(...panelOf(q, tab, lang, acts));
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
          el("b", {}, w.does[f]),
          el("span", {}, w.who[f]),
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
    show();
    panel.scrollTop = 0;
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
  hand = { id: e.pointerId, dx: ropes.ring.x - p.x, dy: ropes.ring.y - p.y };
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
  if (still.matches) ropes.settle(300);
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
let sharp = FINE;
let slow = 0;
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
  // A slower phone gets a coarser picture while things move, never a slower one.
  if (!crisp && gap > 0) {
    slow = gap > 0.024 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 7 && sharp > 0.7) {
      sharp = Math.max(0.7, sharp * 0.85);
      slow = 0;
    }
  }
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
  ropes.go(step);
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
    hand !== null ||
    errand !== null ||
    !ropes.asleep ||
    (!still.matches && (scene.dusty || t < awake));
  if (!busy) {
    // The last picture stays, so it is the best one.
    crisp = true;
    running = false;
  }
  scene.draw(ropes, t, busy ? sharp : FINE);
  floats();
  if (busy) requestAnimationFrame(frame);
}

/** Puts the tags and the handle where the ropes and the ring are. */
function floats(): void {
  if (!scene) return;
  const { x, y } = scene.where([ropes.ring.x, ropes.ring.y, HIGH]);
  const edge = scene.where([ropes.ring.x + 0.1, ropes.ring.y, HIGH]);
  const r = Math.max(44, edge.x - x);
  ring.style.width = ring.style.height = `${(r * 2).toFixed(0)}px`;
  ring.style.transform = `translate(${(x - r).toFixed(1)}px, ${(y - r).toFixed(1)}px)`;
  const s = stage.getBoundingClientRect();
  const over = place.getBoundingClientRect();
  const put: { x: number; y: number; w: number; h: number }[] = [];
  for (const rope of ropes.ropes) {
    const tag = document.getElementById(`tag-${rope.force}`);
    if (!tag) continue;
    // It hangs on its rope, but never on the eye next to the ring.
    let i = 0;
    while (
      i < rope.at.length - 4 &&
      (Math.hypot(num(rope.at, i), num(rope.at, i + 1)) < TAG[rope.force] ||
        Math.hypot(
          num(rope.at, i) - ropes.ring.x,
          num(rope.at, i + 1) - ropes.ring.y,
        ) < 0.25)
    )
      i += 2;
    const p = scene.where([num(rope.at, i), num(rope.at, i + 1), 0.03]);
    const [w, h] = [tag.offsetWidth, tag.offsetHeight];
    let px = Math.min(s.right - w / 2 - 10, Math.max(s.left + w / 2 + 10, p.x));
    let py = Math.min(s.bottom - h / 2 - 8, Math.max(s.top + h / 2 + 4, p.y));
    // Not under the words, which lie over the picture on a wide screen.
    if (
      Math.abs(over.left + over.width / 2 - px) < (over.width + w) / 2 + 6 &&
      py + h / 2 > over.top - 8
    )
      py = Math.min(py, over.top - h / 2 - 8);
    // Nor on the ring, which a small screen brings close to the tags.
    if (
      Math.abs(x - px) < r * 0.8 + w / 2 &&
      Math.abs(y - py) < r * 0.8 + h / 2
    ) {
      const way = px < x && x - r - w > s.left ? -1 : 1;
      px = Math.min(s.right - w / 2 - 6, x + way * (r + w / 2));
    }
    for (const o of put)
      if (
        Math.abs(o.x - px) < (o.w + w) / 2 + 6 &&
        Math.abs(o.y - py) < (o.h + h) / 2 + 6
      )
        py = o.y + (o.h + h) / 2 + 6;
    put.push({ x: px, y: py, w, h });
    tag.style.transform = `translate(${(px - w / 2).toFixed(1)}px, ${(py - h / 2).toFixed(1)}px) rotate(${TILT[rope.force]}deg)`;
  }
}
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
      y: (s.top + s.height * (s.height > 520 ? 0.46 : 0.5) - c.top) / c.height,
    });
  }
  wake(0.2);
}
addEventListener("resize", size);

let failed = false;
async function open(): Promise<void> {
  try {
    scene = await Scene.open(canvas);
    failed = false;
    document.body.classList.add("ready");
  } catch {
    scene = null;
    failed = reading = true;
  }
  show();
  size();
}
// A phone may take the drawing away from a page in the background, and give it back later.
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  scene = null;
});
canvas.addEventListener("webglcontextrestored", () => void open());
document.fonts.addEventListener("loadingdone", size);

show();
await open();
