import "@fontsource-variable/karla/index.css";
import "./style.css";
import { face, type Icon } from "../shared/options";
import { arrived } from "../shared/arrive";
import { el } from "../shared/dom";
import { reached } from "../shared/count";
import { guide } from "../shared/guide";
import { firstLang, keepLang, type Lang } from "../shared/lang";
import { data, type Light } from "./data";
import {
  asText,
  explain,
  homePanel,
  lamp,
  stopPanel,
  type Acts,
} from "./panel";
import { Road } from "./road";
import {
  LAMPS,
  look,
  pace,
  poseFrom,
  poseOf,
  seconds,
  stopsOf,
  stroll,
  type Layer,
  type Pose,
  type Stop,
  type World,
} from "./walk";
import { WORDS } from "./words";

const get = (id: string): HTMLElement =>
  document.getElementById(id) as HTMLElement;
const [top, panel, bar, spots, text, said] = [
  "top",
  "panel",
  "stops",
  "spots",
  "text",
  "said",
].map(get) as [
  HTMLElement,
  HTMLElement,
  HTMLElement,
  HTMLElement,
  HTMLElement,
  HTMLElement,
];
const still = matchMedia("(prefers-reduced-motion: reduce)");
const narrow = matchMedia(
  "(max-width: 760px) and (min-height: 481px), (max-aspect-ratio: 85/100)",
);

let lang: Lang = firstLang();
/** Which future, and the stop where somebody is. Null is the first page. */
let chosen = 0;
let stop: number | null = null;
let reading = data.roads.length === 0;
/** The sign that somebody wants to look out for. It lives only as long as this page. */
let watched: string | null = null;
let road: Road | null = null;

const stops = (): Stop[] => {
  const way = data.roads[chosen];
  return way ? stopsOf(way) : [{ at: "today" }];
};
/** The first page and today look at the same place, so the walk starts and ends there. */
const goal = (): number => stop ?? stops().length - 1;
let s = goal();
let speed = 0;
/** A walk of more than one step goes its own way, past the lamps. */
let long: { from: Pose; to: number; seconds: number; gone: number } | null =
  null;
let drawn: Layer[] = [];

// ---------- Words ----------

const acts: Acts = {
  pick(i) {
    chosen = i;
    s = goal();
    long = null;
    show(false);
    panel
      .querySelector<HTMLElement>('.futures [aria-pressed="true"]')
      ?.focus({ preventScroll: true });
  },
  start: () => move(0),
  go: (i) => move(i),
  watch(id) {
    watched = watched === id ? null : id;
    show(false);
    panel
      .querySelector<HTMLElement>(
        watched ? '.futures [aria-pressed="true"]' : ".futures button",
      )
      ?.focus({ preventScroll: true });
    if (watched) said.textContent = WORDS[lang].chosen;
  },
  home() {
    if (stop !== null && stop < stops().length - 2)
      move(stops().length - 1, false);
    stop = null;
    watched = null;
    show(true);
  },
};
/** How many steps in one go are still small steps. */
const NEAR = 1.3;
const PLACES = {
  end: "future",
  sign: "lamp",
  against: "warning",
  today: "today",
} as const;
/** Who goes home is only led past today, so that isn't a step of theirs. */
function move(to: number, theirs = true): void {
  const last = stops().length - 1;
  stop = Math.min(last, Math.max(0, to));
  if (theirs)
    reached(PLACES[stops()[stop]?.at ?? "today"], `${chosen} ${stop}`);
  const steps = Math.abs(stop - s);
  if (road && drawn.length > 0 && !still.matches && (long || steps > NEAR)) {
    const from = poseFrom(world(road), drawn);
    long = { from, to: stop, seconds: seconds(long ? 2 : steps), gone: 0 };
    speed = 0;
  }
  show(true);
  loadRest();
}

function heading(): void {
  const w = WORDS[lang];
  const swap = (
    icon: Icon,
    label: string,
    act: () => void,
    props = {},
  ): HTMLElement =>
    el(
      "button",
      { type: "button", click: act, ...props },
      ...face(icon, label),
    );
  top.replaceChildren(
    el(
      "a",
      { href: "../", "aria-label": w.lenses },
      "Open Futures",
      el("span", { class: "rest" }, w.lenses.replace("Open Futures", "")),
    ),
    el(
      "div",
      {},
      ...(data.draft ? [el("span", { class: "draft" }, w.draft)] : []),
      guide(lang, () => explain(lang)),
      ...(road
        ? [
            swap(
              reading ? "view" : "text",
              reading ? w.asView : w.asText,
              () => {
                reading = !reading;
                all();
                (reading ? text : panel)
                  .querySelector<HTMLElement>("h1, h2")
                  ?.focus();
              },
            ),
          ]
        : []),
      swap(
        "language",
        w.other,
        () => {
          lang = lang === "en" ? "pt-BR" : "en";
          keepLang(lang);
          all();
          top.querySelector<HTMLElement>("[lang]")?.focus();
        },
        { lang: lang === "en" ? "pt-BR" : "en" },
      ),
    ),
  );
}

/** Writes the panel. With `arrive`, somebody came to a new stop. */
function show(arrive: boolean): void {
  const w = WORDS[lang];
  const way = data.roads[chosen];
  const list = stops();
  const keep = arrive ? 0 : panel.scrollTop;
  panel.replaceChildren(
    ...(stop === null || !way
      ? homePanel(chosen, lang, acts)
      : stopPanel(way, list, stop, watched, lang, acts)),
  );
  panel.scrollTop = keep;
  measure();
  document.body.classList.toggle("walking", stop !== null);
  if (arrive) {
    panel.classList.remove("fresh");
    void panel.offsetWidth;
    panel.classList.add("fresh");
    panel.querySelector<HTMLElement>("h1, h2")?.focus({ preventScroll: true });
  }

  // One small lamp for each stop, from the future on the left to today on the right.
  const state = (l: Light = "dark"): string => `, ${w.states[l]}`;
  const label = (x: Stop): string =>
    x.at === "end"
      ? w.end
      : x.at === "today"
        ? w.today
        : x.at === "against"
          ? w.against + state(way?.against.light)
          : `${w.sign(x.i + 1, way?.signs.length ?? 0)}: ${way?.signs[x.i]?.short[lang] ?? ""}${state(way?.signs[x.i]?.light)}`;
  bar.setAttribute("aria-label", w.stops);
  bar.hidden = !way;
  if (way)
    bar.replaceChildren(
      ...list.map((x, i) =>
        el(
          "button",
          {
            type: "button",
            class: x.at,
            title: label(x),
            "aria-label": label(x),
            ...(i === stop ? { "aria-current": "step" } : {}),
            click: () => move(i),
          },
          x.at === "sign"
            ? lamp(way.signs[x.i]?.light ?? "dark")
            : x.at === "against"
              ? lamp(way.against.light, true)
              : x.at === "end"
                ? "⌂"
                : w.today,
        ),
      ),
    );

  // The lamps in the picture can be touched too. The bar above says the same to a keyboard.
  spots.replaceChildren(
    ...(way
      ? list.flatMap((x, i) =>
          x.at === "sign" || x.at === "against"
            ? [
                el(
                  "button",
                  {
                    type: "button",
                    tabindex: "-1",
                    "aria-hidden": "true",
                    "data-spot": x.at === "sign" ? `lamp${x.lamp}` : "no",
                    class: i === stop ? "here" : "",
                    click: () => {
                      if (!dragged) move(i);
                    },
                  },
                  el(
                    "span",
                    {},
                    x.at === "sign"
                      ? (way.signs[x.i]?.short[lang] ?? "")
                      : way.against.short[lang],
                  ),
                ),
              ]
            : [],
        )
      : []),
  );
  wake();
}

/** Does the panel hold more than the page shows? */
function measure(): void {
  panel.classList.remove("long");
  panel.classList.toggle("long", panel.scrollHeight > panel.clientHeight + 2);
}
function all(): void {
  document.documentElement.lang = lang;
  document.title = data.question[lang];
  document.body.classList.toggle("reading", reading);
  heading();
  for (const x of [panel, bar, spots]) x.hidden = reading;
  text.hidden = !reading;
  if (reading)
    text.replaceChildren(
      ...(road ? [] : [el("p", { class: "note" }, WORDS[lang].noView)]),
      ...asText(lang),
    );
  else {
    text.replaceChildren();
    show(false);
  }
  if (reading) scrollTo(0, 0);
}

// ---------- The walk ----------

const eye: [number, number] = [0, 0];
const eyeTo: [number, number] = [0, 0];
/** Each future has a morning of its own. The lamps say the same in all of them. */
const MORNINGS: [number, number, number][] = [
  [1, 1, 1],
  [0.95, 1, 1.07],
  [1.06, 1, 0.96],
  [0.98, 1.03, 1],
];
const dawn: [number, number, number] = [1, 1, 1];

function lights(): { lamps: Light[]; no: Light } {
  const way = data.roads[chosen];
  const lamps = Array<Light>(LAMPS).fill("dark");
  if (way)
    for (const x of stops())
      if (x.at === "sign") lamps[x.lamp - 1] = way.signs[x.i]?.light ?? "dark";
  return { lamps, no: way?.against.light ?? "dark" };
}

const world = (r: Road): World =>
  r.world(narrow.matches ? [0.5, 0.25] : [0.67, 0.42]);
const start = performance.now();
let before = 0;
let asked = 0;
function wake(): void {
  if (!asked) asked = requestAnimationFrame(frame);
}
function frame(at: number): void {
  asked = 0;
  if (!road || reading || document.hidden) return;
  const t = (at - start) / 1000;
  // A slow computer shows fewer steps, but the walk takes as long.
  const dt = Math.min(0.2, Math.max(0.001, t - before));
  before = t;
  const to = goal();
  const w = world(road);
  if (still.matches) {
    s = to;
    long = null;
  } else if (long) {
    // The walk waits until the places on the way are there.
    if (rest === "here" || t > 12) long.gone += dt;
    if (long.gone >= long.seconds) {
      s = long.to;
      long = null;
    }
  } else if (!held) {
    // A step is slow, like a real one.
    const pull = 2.6;
    speed += (pull * pull * (to - s) - 2 * pull * speed) * dt;
    s += speed * dt;
    if (Math.abs(to - s) < 0.0008 && Math.abs(speed) < 0.002)
      [s, speed] = [to, 0];
  }
  for (const i of [0, 1] as const)
    eye[i] +=
      ((still.matches ? 0 : eyeTo[i]) - eye[i]) * (1 - Math.exp(-dt * 3));
  const morning = MORNINGS[chosen % MORNINGS.length] ?? [1, 1, 1];
  for (const i of [0, 1, 2] as const)
    dawn[i] +=
      (morning[i] - dawn[i]) * (still.matches ? 1 : 1 - Math.exp(-dt * 1.5));
  const list = stops();
  drawn = long
    ? stroll(
        w,
        long.from,
        poseOf(w, list[long.to] as Stop),
        pace(long.gone / long.seconds),
      )
    : look(w, list, s);
  road.draw({
    ...lights(),
    layers: drawn,
    way: chosen,
    eye,
    dawn,
    time: t,
    still: still.matches,
  });
  // How high the whole picture is, in pixels of the page.
  const tall = Math.max(innerHeight, innerWidth / 1.78);
  const calm = !long && held === null && Math.abs(to - s) < 0.25;
  for (const b of spots.children as HTMLCollectionOf<HTMLElement>) {
    const p = calm ? road.where(b.dataset.spot ?? "") : null;
    b.hidden = !p;
    if (!p) continue;
    b.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
    // The name stays above the top of the lamp, however near that is, and inside the page.
    b.dataset.half ||= String(
      (b.firstElementChild as HTMLElement).offsetWidth / 2,
    );
    const half = Number(b.dataset.half);
    const side = Math.min(innerWidth - half - 8, Math.max(half + 8, p.x)) - p.x;
    const size = b.dataset.spot === "no" ? 0.12 : 0.165;
    const over = p.near * size * (drawn[0]?.zoom ?? 1) * tall - 34;
    const up = Math.max(0, Math.min(over, p.y - 34 - 28 - 58));
    b.style.setProperty("--up", `${up.toFixed(1)}px`);
    b.style.setProperty("--side", `${side.toFixed(1)}px`);
  }
  if (!still.matches) wake();
}

// ---------- Hands ----------

/** A drag pulls the road along, and lets go at the nearest stop. */
let held: { id: number; x: number; y: number; s: number } | null = null;
let dragged = false;
const fingers = new Set<number>();
const stage = get("road");
for (const area of [stage, spots]) {
  area.addEventListener("pointerdown", (e) => {
    fingers.add(e.pointerId);
    dragged = false;
    // Two fingers zoom the page, and never walk.
    held =
      fingers.size === 1 && stop !== null && e.isPrimary
        ? { id: e.pointerId, x: e.clientX, y: e.clientY, s }
        : null;
  });
}
addEventListener("pointermove", (e) => {
  if (e.pointerType === "mouse") {
    eyeTo[0] = (e.clientX / innerWidth) * 2 - 1;
    eyeTo[1] = (e.clientY / innerHeight) * 2 - 1;
  }
  if (held?.id !== e.pointerId || stop === null) return;
  const by =
    (held.y - e.clientY) / (innerHeight * 0.45) +
    (held.x - e.clientX) / (innerWidth * 0.7);
  if (Math.abs(by) > 0.04) dragged = true;
  if (!dragged || still.matches || long) return;
  s = Math.min(stops().length - 1, Math.max(0, held.s + by));
  speed = 0;
  wake();
});
const letGo = (e: PointerEvent): void => {
  fingers.delete(e.pointerId);
  if (held?.id !== e.pointerId) return;
  const by =
    (held.y - e.clientY) / (innerHeight * 0.45) +
    (held.x - e.clientX) / (innerWidth * 0.7);
  held = null;
  if (dragged && stop !== null && e.type === "pointerup") {
    const far =
      Math.abs(by) > 0.14
        ? Math.sign(by) * Math.max(1, Math.round(Math.abs(by)))
        : 0;
    if (far) move(stop + far);
  }
  wake();
};
addEventListener("pointerup", letGo);
addEventListener("pointercancel", letGo);

/** One flick is one step. It goes on for a while, so the next step needs a moment of silence first. */
let rolled = 0;
let rolledAt = 0;
let stepped = false;
addEventListener(
  "wheel",
  (e) => {
    if (reading || stop === null || e.ctrlKey) return;
    if (
      panel.contains(e.target as Node) &&
      panel.scrollHeight > panel.clientHeight + 2
    )
      return;
    const t = e.timeStamp;
    if (t - rolledAt > 150) [rolled, stepped] = [0, false];
    rolledAt = t;
    if (stepped) return;
    rolled += e.deltaY;
    if (Math.abs(rolled) < 40) return;
    stepped = true;
    move(stop + Math.sign(rolled));
  },
  { passive: true },
);
addEventListener("keydown", (e) => {
  if (reading || stop === null || e.altKey || e.ctrlKey || e.metaKey) return;
  const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  const last = stops().length - 1;
  if (by) {
    // Up and down still read a long panel.
    if (
      /Down|Up/.test(e.key) &&
      panel.contains(document.activeElement) &&
      panel.scrollHeight > panel.clientHeight + 2
    )
      return;
    e.preventDefault();
    move(stop + by);
  } else if (e.key === "Home" || e.key === "End") {
    e.preventDefault();
    move(e.key === "Home" ? 0 : last);
  } else if (e.key === "Escape") acts.home();
});

// ---------- Begin ----------

/** The pictures farther up the road come when today is on the page. */
let rest: "no" | "coming" | "here" = "no";
function loadRest(): void {
  const r = road;
  if (!r || rest !== "no") return;
  rest = "coming";
  Promise.all((["B", "A", "E"] as const).map((x) => r.open(x))).then(
    () => {
      if (road === r) rest = "here";
      wake();
    },
    () => {
      if (road === r) rest = "no";
    },
  );
}
/** Takes the road away and draws it again, for a phone that was turned or that took the memory back. */
let tries = 0;
let began = 0;
function again(): void {
  road?.close();
  road = null;
  rest = "no";
  long = null;
  s = goal();
  begin().then(loadRest, noRoad);
}
function noRoad(e: unknown): void {
  console.warn(e);
  road = null;
  reading = true;
  arrived();
  all();
}
async function begin(): Promise<void> {
  const r: Road = new Road(stage, () => {
    // All the pictures of a road are lost at once. The first one speaks for them.
    if (road !== r) return;
    r.close();
    road = null;
    if (performance.now() - began > 20000) tries = 0;
    // A device that does this again and again can't draw the road.
    if (++tries < 4) setTimeout(again, 400);
    else noRoad("The device keeps taking the road away.");
  });
  await r.open("C");
  road = r;
  began = performance.now();
  document.body.classList.add("ready");
  arrived();
  heading();
  wake();
  setTimeout(loadRest, 600);
}
all();
if (data.roads.length > 0) begin().catch(noRoad);
addEventListener("resize", () => {
  if (road?.turned()) again();
  measure();
  wake();
});
document.addEventListener("visibilitychange", wake);
still.addEventListener("change", wake);
