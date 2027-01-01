import "@fontsource-variable/karla/index.css";
import "./style.css";
import { face, type Icon } from "../shared/options";
import { arrived } from "../shared/arrive";
import { el } from "../shared/dom";
import { firstLang, keepLang, type Lang } from "../shared/lang";
import { layers, type Dive } from "./data";
import {
  BOTTOM,
  Pace,
  Steps,
  Swim,
  layerOf,
  rest,
  thingsIn,
  waterAt,
} from "./dive";
import { asText, layerPanel, type Acts } from "./panel";
import { placesFor } from "./places";
import { Sea, type Look } from "./sea";
import { WORDS } from "./words";

const get = <T extends HTMLElement>(id: string): T =>
  document.getElementById(id) as T;
const canvas = get<HTMLCanvasElement>("sea");
const top = get("top");
const home = get("home");
const tags = get("tags");
const panel = get("panel");
const line = get("line");
const text = get("text");
const said = el("p", { class: "unseen", "aria-live": "polite" });
document.body.append(said);
const still = matchMedia("(prefers-reduced-motion: reduce)");
const coarse = matchMedia("(pointer: coarse)");

let lang: Lang = firstLang();
let reading = false;
let dive: Dive | null = null;
/** The topic that somebody dived to last, so the keyboard comes back to its place. */
let last: string | null = null;
let goal = 0;
/** Which story is at the bottom, and if somebody has changed it yet. */
let other = false;
let changed = false;
/** The thing that is open in a layer. */
let at = 0;

let deep = 0;
let warm = 0;
const eye: [number, number] = [0, 0];
let aim: [number, number] = [0, 0];
const lamp: [number, number] = [0.5, 0.5];
let hand: [number, number] | null = null;
let shaded = 0;
let moved = true;

let sea: Sea | null = null;
try {
  sea = new Sea(canvas);
} catch (e) {
  fail(e);
}

// ---------- The pictures ----------

const isTall = (): boolean => innerWidth / innerHeight < 0.8;
let tall = isTall();
/** Where somebody is comes first. The rest comes while they read. */
async function fetchPlaces(): Promise<void> {
  const mine = tall;
  const places = [...placesFor(mine).entries()].sort(
    ([a], [b]) => Math.abs(a - goal) - Math.abs(b - goal),
  );
  for (const [i, p] of places) {
    if (mine !== tall || !sea) return;
    await sea.load(i, p);
    moved = true;
    document.body.classList.add("wet");
    arrived();
  }
}
function fail(why?: unknown): void {
  if (why instanceof Error) console.warn(why.message);
  sea = null;
  reading = true;
  arrived();
  draw();
}
/** A phone can take the picture away while somebody is somewhere else, and give it back later. */
let lost = false;
let readBefore = false;
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  lost = true;
  readBefore = reading;
  fail();
});
canvas.addEventListener("webglcontextrestored", () => {
  try {
    sea = new Sea(canvas);
  } catch (e) {
    fail(e);
    return;
  }
  lost = false;
  reading = readBefore;
  draw();
  scrollTo(0, 0);
  fetchPlaces().catch(fail);
});

// ---------- Going up and down ----------

/** The part of the panel that scrolls. The buttons below it always stay in sight. */
const words = (): Element => panel.firstElementChild ?? panel;
function show(focus = true): void {
  draw();
  words().scrollTop = 0;
  if (!focus) return;
  const place = dive
    ? panel.querySelector<HTMLElement>("h2")
    : (tags.querySelector<HTMLElement>(`[data-id="${last ?? ""}"]`) ??
      home.querySelector<HTMLElement>("h1"));
  place?.focus({ preventScroll: true });
}
function go(layer: number, focus = true): void {
  const to = layerOf(layer);
  if (to === goal) return;
  goal = to;
  at = 0;
  if (still.matches) deep = goal;
  show(focus);
  // Who dives with a wheel or a finger keeps the focus where it was, so a screen reader has to be told.
  said.textContent = focus
    ? ""
    : `${WORDS[lang].layers[goal]?.name ?? ""}. ${panel.querySelector("h2")?.textContent ?? ""}`;
}
/** Under the bottom there is only another story. */
function nudge(): void {
  const b = panel.querySelector(".acts .main");
  if (other || !b) return;
  b.classList.remove("nudge");
  void panel.offsetWidth;
  b.classList.add("nudge");
  setTimeout(() => {
    b.classList.remove("nudge");
  }, 1600);
}
function start(d: Dive): void {
  dive = d;
  last = d.id;
  goal = 0;
  at = 0;
  other = changed = false;
  show();
}
const acts: Acts = {
  go,
  pick: (i) => {
    at = i;
    show();
  },
  tell: (o) => {
    const again = panel.contains(document.activeElement)
      ? document.activeElement?.id
      : "";
    if (o) changed = true;
    other = o;
    at = 0;
    if (still.matches) warm = o ? 1 : 0;
    show(!again);
    if (again) document.getElementById(again)?.focus();
  },
  home: () => {
    dive = null;
    goal = 0;
    other = changed = false;
    if (still.matches) deep = warm = 0;
    show();
  },
};
/** One layer down or up. From the headlines, it starts with the first one. */
function step(way: number, focus = true): void {
  if (reading) return;
  if (!dive) {
    const [first] = layers.dives;
    if (way > 0 && first) start(first);
    return;
  }
  if (goal === BOTTOM && way > 0) nudge();
  go(goal + way, focus);
}

// ---------- The words ----------

function draw(): void {
  const w = WORDS[lang];
  document.documentElement.lang = lang;
  document.title = layers.question[lang];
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
        { href: "../#causal-layers", "aria-label": w.lenses },
        "Open Futures",
      ),
      layers.draft && `. ${w.draft}`,
    ),
    el(
      "nav",
      {},
      sea &&
        flip(
          "read",
          reading ? "view" : "text",
          reading ? w.asSea : w.asText,
          () => {
            reading = !reading;
            draw();
            scrollTo(0, 0);
          },
        ),
      flip("language", "language", w.language, () => {
        lang = lang === "en" ? "pt-BR" : "en";
        keepLang(lang);
        draw();
      }),
    ),
  );
  if (held) document.getElementById(held)?.focus();
  document.body.classList.toggle("reading", reading);
  document.body.classList.toggle("home", !dive);
  document.body.dataset["layer"] = String(goal);
  text.hidden = !reading;
  text.replaceChildren(
    ...(reading
      ? [
          ...(sea ? [] : [el("p", {}, lost ? w.seaGone : w.noSea)]),
          ...asText(lang),
        ]
      : []),
  );
  home.hidden = reading || Boolean(dive);
  home.replaceChildren(
    el("h1", { tabindex: "-1" }, layers.question[lang]),
    el("p", {}, w.lead),
    el(
      "small",
      {},
      `${w.lines} ${w.signal}${layers.used_ai ? ` ${w.made}` : ""}`,
    ),
  );
  panel.hidden = reading || !dive;
  panel.replaceChildren(
    ...(dive && !reading
      ? layerPanel(dive, goal, other, changed, at, lang, acts)
      : []),
  );
  if (held === "language" && unfolded)
    panel.querySelector("details")?.setAttribute("open", "");
  tags.hidden = reading;
  tags.replaceChildren(...float());
  sound();
  moved = true;
}

/** Where the headlines float on the first view, as a part of the page. */
const SPOTS: [number, number][] = [
  [0.6, 0.38],
  [0.83, 0.47],
  [0.55, 0.6],
  [0.78, 0.68],
  [0.6, 0.83],
];
/** On a phone they float in the space between the words above and the words below. */
const SIDES = [0.4, 0.62, 0.37, 0.63, 0.43];
/** Short names in the sea: the headlines at the start, and what stands in a layer. */
function float(): HTMLElement[] {
  const w = WORDS[lang];
  if (reading) return [];
  if (!dive)
    return layers.dives.map((d, i) =>
      el(
        "button",
        {
          type: "button",
          class: "tag-name headline",
          "data-id": d.id,
          style: `--turn:${String(i)}`,
          click: () => {
            start(d);
          },
        },
        d.short[lang],
      ),
    );
  return thingsIn(dive, goal, other).map((t, i) =>
    el(
      "button",
      {
        type: "button",
        class: `tag-name${t.prediction ? "" : " ours"}${i === at ? " on" : ""}`,
        "aria-pressed": String(i === at),
        click: () => {
          acts.pick(i);
        },
      },
      el("span", {}, t.short[lang]),
      el("span", { class: "unseen" }, `, ${t.prediction ? w.theirs : w.mine}`),
    ),
  );
}
/** The line that a diver follows, with a knot for each layer. */
function sound(): void {
  const w = WORDS[lang];
  line.hidden = reading || !dive;
  line.setAttribute("aria-label", w.route);
  line.replaceChildren(
    ...w.layers.map((l, i) =>
      el(
        "button",
        {
          type: "button",
          class: i === goal ? "on" : "",
          ...(i === goal ? { "aria-current": "step" } : {}),
          click: () => {
            go(i);
          },
        },
        el("span", {}, l.name),
      ),
    ),
    el("i", { "aria-hidden": "true" }),
  );
}

// ---------- Fingers, wheels and keys ----------

const steps = new Steps();
/** Words that don't fit scroll first. Only then does the dive go on. */
const scrolls = (target: EventTarget | null, way: number): boolean => {
  if (!(target instanceof Node) || !panel.contains(target)) return false;
  const box = words();
  const room = box.scrollHeight - box.clientHeight;
  return room > 4 && (way > 0 ? box.scrollTop < room - 2 : box.scrollTop > 2);
};
addEventListener(
  "wheel",
  (e) => {
    if (reading || e.ctrlKey || scrolls(e.target, e.deltaY)) return;
    e.preventDefault();
    const way = steps.take(
      e.deltaY * (e.deltaMode === 1 ? 24 : 1),
      e.timeStamp,
    );
    if (way) step(way, false);
  },
  { passive: false },
);

/** Somebody who made the page larger moves around in it with one finger, and doesn't dive. */
const large = (): boolean => (visualViewport?.scale ?? 1) > 1.05;
visualViewport?.addEventListener("resize", () => {
  document.body.classList.toggle("large", large());
});
/** One finger dives and points the lamp. A second one stops the dive, and nothing jumps. */
let grip: {
  id: number;
  x: number;
  y: number;
  t: number;
  speed: number;
} | null = null;
let pulled = false;
let fingers = 0;
for (const place of [canvas, tags, home]) {
  place.addEventListener("pointerdown", (e) => {
    fingers = e.isPrimary ? 1 : fingers + 1;
    pulled = false;
    grip =
      fingers === 1 && !large()
        ? {
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            t: e.timeStamp,
            speed: 0,
          }
        : null;
    point(e);
  });
}
function point(e: PointerEvent): void {
  hand = [e.clientX / innerWidth, e.clientY / innerHeight];
  aim = [hand[0] * 2 - 1, hand[1] * 2 - 1];
  moved = true;
}
addEventListener("pointermove", (e) => {
  if (reading) return;
  if (e.pointerType === "mouse" || e.pointerId === grip?.id) point(e);
  if (!grip || e.pointerId !== grip.id) return;
  const dy = grip.y - e.clientY;
  if (!pulled && Math.abs(dy) < 9) return;
  if (!pulled) canvas.setPointerCapture(e.pointerId);
  pulled = true;
  const by = dy / (innerHeight * 0.55);
  const dt = Math.max(1, e.timeStamp - grip.t) / 1000;
  grip = {
    ...grip,
    y: e.clientY,
    t: e.timeStamp,
    speed: grip.speed * 0.6 + (by / dt) * 0.4,
  };
  if (!still.matches && dive)
    deep = Math.min(
      Math.min(BOTTOM, goal + 1) + 0.12,
      Math.max(Math.max(0, goal - 1) - 0.12, deep + by),
    );
  else grip.y = e.clientY + dy;
  moved = true;
});
for (const end of ["pointerup", "pointercancel"] as const)
  addEventListener(end, (e) => {
    fingers = Math.max(0, fingers - 1);
    if (e.pointerId !== grip?.id) return;
    const { speed, y } = grip;
    grip = null;
    if (!pulled) return;
    const way = y - e.clientY;
    if (still.matches || !dive) {
      const swipe = still.matches ? way : speed;
      if (Math.abs(swipe) > (still.matches ? 40 : 0.2))
        step(Math.sign(swipe), false);
    } else {
      swim.speed = Math.max(-2, Math.min(2, speed));
      if (goal === BOTTOM && deep > BOTTOM + 0.05) nudge();
      go(rest(deep, speed, goal), false);
    }
  });
// A finger that dived didn't choose the name under it. A click of the keyboard has no detail.
tags.addEventListener(
  "click",
  (e) => {
    if (pulled && e.detail > 0) e.stopPropagation();
  },
  true,
);
addEventListener("keydown", (e) => {
  if (reading || e.altKey || e.ctrlKey || e.metaKey) return;
  const way = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key];
  if (way) {
    if (e.key.startsWith("Page") && scrolls(document.activeElement, way))
      return;
    e.preventDefault();
    step(way);
  } else if (e.key === "Escape" && dive) acts.home();
  else if (e.key === "Home" && dive) go(0);
  else if (e.key === "End" && dive) go(BOTTOM);
});
addEventListener("focusin", () => {
  moved = true;
});

// ---------- Every moment ----------

let clock = 0;
let before = performance.now();
const pace = new Pace(Math.min(coarse.matches ? 1.5 : 1.75, devicePixelRatio));
const swim = new Swim();
let look: Look | null = null;

/** The part of the page that the words leave free, as a part of its height. */
const free = (): number =>
  tall ? (dive ? panel.offsetTop : home.offsetTop) / innerHeight : 1;

/** The space for the headlines on a phone: where it starts, and how high it is. */
function between(): [number, number] {
  const from = home.querySelector("p")?.getBoundingClientRect().bottom ?? 0;
  const to =
    home.querySelector("small")?.getBoundingClientRect().top ?? innerHeight;
  return [from + 8, to - from - 14];
}
function names(v: Look): void {
  const nodes = [...tags.children] as HTMLElement[];
  const [w, h] = [innerWidth, innerHeight];
  const place = placesFor(tall)[goal];
  const calm = still.matches ? 0 : 1;
  const lowest = free() * h;
  const highest = top.offsetHeight + 4;
  const taken: { x: number; y: number; half: number; tall: number }[] = [];
  const quiet = Math.abs(deep - goal) > 0.22;
  const [from, high] = tall && !dive ? between() : [0, 0];
  nodes.forEach((node, i) => {
    let x: number, y: number;
    if (!dive) {
      const spot = SPOTS[i] ?? [0.5, 0.5];
      x = (tall ? (SIDES[i] ?? 0.5) : spot[0]) * w;
      y = tall
        ? from + (high * i) / nodes.length
        : (h < 521 ? 0.18 + i * 0.16 : spot[1]) * h;
      const swing = tall ? Math.min(6, high / nodes.length - 44) : 6;
      x += Math.sin(clock * 0.5 + i * 2) * 5 * calm;
      y += Math.sin(clock * 0.8 + i * 1.7) * Math.max(0, swing) * calm;
    } else {
      const [tx, ty, near] = place?.tags[i] ?? [0.5, 0.5, 0];
      const p = sea?.where(goal, tx, ty, near, v) ?? {
        x: tx * w,
        y: ty * h,
      };
      [x, y] = [p.x, Math.max(highest, Math.min(lowest - 60, p.y))];
    }
    const half = node.offsetWidth / 2 + 10;
    // Names keep away from the words and from the line.
    const words = dive ? panel : home;
    const left = tall ? half : words.offsetLeft + words.offsetWidth + half;
    x = Math.min(w - half - (dive ? 44 : 0), Math.max(left, x));
    // Two names never lie on each other. The later one goes down.
    for (const t of taken)
      if (
        dive &&
        Math.abs(x - t.x) < half + t.half &&
        Math.abs(y - t.y) < t.tall
      )
        y = t.y + t.tall;
    taken.push({ x, y, half, tall: Math.max(48, node.offsetHeight + 6) });
    node.style.transform = `translate(-50%, 0) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    node.classList.toggle("here", !quiet);
  });
  const mark = line.querySelector<HTMLElement>("i");
  if (mark) mark.style.setProperty("--deep", (deep / BOTTOM).toFixed(4));
}

function frame(now: number): void {
  requestAnimationFrame(frame);
  if (!sea || reading || document.hidden) {
    before = now;
    return;
  }
  const calm = still.matches;
  if (calm && !moved) return;
  const dt = Math.min(0.1, (now - before) / 1000);
  before = now;
  if (!calm) pace.take(dt);
  const ease = (rate: number): number => (calm ? 1 : 1 - Math.exp(-dt * rate));
  if (!calm) clock += dt;
  if (!grip || !pulled) deep = calm ? goal : swim.on(deep, goal, dt);
  else swim.speed = 0;
  warm += ((other ? 1 : 0) - warm) * ease(1.1);
  eye[0] += ((calm ? 0 : aim[0]) - eye[0]) * ease(2);
  eye[1] += ((calm ? 0 : aim[1]) - eye[1]) * ease(2);
  const wander: [number, number] = [
    0.56 + Math.sin(clock * 0.23) * 0.2,
    (tall ? 0.33 : 0.58) + Math.sin(clock * 0.31) * 0.05,
  ];
  const to = hand && !calm ? hand : calm ? [0.55, tall ? 0.34 : 0.58] : wander;
  lamp[0] += ((to[0] ?? 0.5) - lamp[0]) * ease(3.2);
  lamp[1] += (Math.min(tall ? 0.55 : 1, to[1] ?? 0.5) - lamp[1]) * ease(3.2);
  shaded += ((dive ? 1 : 0.8) - shaded) * ease(3);
  const place = placesFor(tall)[goal];
  const tag = dive && place?.tags[at];
  const things = dive ? thingsIn(dive, goal, other).length : 0;
  look = {
    deep,
    water: waterAt(deep, warm),
    other: warm,
    eye,
    lamp,
    spot: [0, 0, 1, 0],
    shade: tall
      ? [shaded * 0.9, 0, free() - (dive ? 0.07 : 0.16)]
      : [
          shaded * 0.92,
          innerHeight < 521 ? (goal === 0 ? 0.76 : 0.56) : 0.46,
          2,
        ],
    time: calm ? 12 : clock,
    alive: calm ? 0 : 1,
  };
  if (tag && things > 0) {
    const p = sea.where(goal, tag[0], tag[1], tag[2], look);
    if (p)
      look = {
        ...look,
        spot: [
          p.x / innerWidth,
          p.y / innerHeight + 0.05,
          0.26,
          0.55 * Math.max(0, 1 - 4 * Math.abs(deep - goal)),
        ],
      };
  }
  sea.draw(look, pace.sharp);
  names(look);
  moved = false;
}

function size(): void {
  moved = true;
  if (isTall() === tall) return;
  tall = isTall();
  sea?.forget();
  fetchPlaces().catch(fail);
}
addEventListener("resize", size);
still.addEventListener("change", () => {
  moved = true;
});

draw();
document.body.classList.toggle("touch", coarse.matches);
if (sea) fetchPlaces().catch(fail);
requestAnimationFrame(frame);
