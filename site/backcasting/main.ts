import "@fontsource-variable/karla/index.css";
import "./style.css";
import { el } from "../shared/dom";
import { firstLang, keepLang, type Lang } from "../shared/lang";
import { data, type Light } from "./data";
import { asText, homePanel, lamp, stopPanel, type Acts } from "./panel";
import { Road } from "./road";
import { LAMPS, stopsOf, type Stop } from "./walk";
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
const narrow = matchMedia("(max-width: 760px), (max-aspect-ratio: 85/100)");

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

// ---------- Words ----------

const acts: Acts = {
  pick(i) {
    chosen = i;
    s = goal();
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
    stop = null;
    watched = null;
    show(true);
  },
};
function move(to: number): void {
  const last = stops().length - 1;
  stop = Math.min(last, Math.max(0, to));
  show(true);
  loadRest();
}

function heading(): void {
  const w = WORDS[lang];
  const swap = (label: string, act: () => void, props = {}): HTMLElement =>
    el("button", { type: "button", click: act, ...props }, label);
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
      ...(road
        ? [
            swap(reading ? w.asView : w.asText, () => {
              reading = !reading;
              all();
              (reading ? text : panel)
                .querySelector<HTMLElement>("h1, h2")
                ?.focus();
            }),
          ]
        : []),
      swap(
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
  const label = (x: Stop): string =>
    x.at === "end"
      ? w.end
      : x.at === "today"
        ? w.today
        : x.at === "against"
          ? w.against
          : `${w.sign(x.i + 1, way?.signs.length ?? 0)}: ${way?.signs[x.i]?.short[lang] ?? ""}`;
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
/** Each future has an evening of its own. The lamps say the same in all of them. */
const DUSKS: [number, number, number][] = [
  [1, 1, 1],
  [0.84, 0.97, 1.16],
  [1.05, 0.97, 1.05],
  [0.92, 1.03, 1.02],
];
const dusk: [number, number, number] = [1, 1, 1];

function lights(): { lamps: Light[]; no: Light } {
  const way = data.roads[chosen];
  const lamps = Array<Light>(LAMPS).fill("dark");
  if (way)
    for (const x of stops())
      if (x.at === "sign") lamps[x.lamp - 1] = way.signs[x.i]?.light ?? "dark";
  return { lamps, no: way?.against.light ?? "dark" };
}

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
  if (still.matches) s = to;
  else if (!held) {
    // A step is slow, like a real one. The way to the far end goes faster.
    const pull = Math.abs(to - s) > 1.6 ? 1.5 : 2.6;
    speed += (pull * pull * (to - s) - 2 * pull * speed) * dt;
    s += speed * dt;
    if (Math.abs(to - s) < 0.0008 && Math.abs(speed) < 0.002)
      [s, speed] = [to, 0];
  }
  for (const i of [0, 1] as const)
    eye[i] +=
      ((still.matches ? 0 : eyeTo[i]) - eye[i]) * (1 - Math.exp(-dt * 3));
  const evening = DUSKS[chosen % DUSKS.length] ?? [1, 1, 1];
  for (const i of [0, 1, 2] as const)
    dusk[i] +=
      (evening[i] - dusk[i]) * (still.matches ? 1 : 1 - Math.exp(-dt * 1.5));
  road.draw({
    ...lights(),
    stops: stops(),
    s,
    goal: narrow.matches ? [0.5, 0.25] : [0.67, 0.42],
    eye,
    dusk,
    time: t,
    still: still.matches,
  });
  const calm = held === null && Math.abs(to - s) < 0.25;
  for (const b of spots.children as HTMLCollectionOf<HTMLElement>) {
    const p = calm ? road.where(b.dataset.spot ?? "") : null;
    b.hidden = !p;
    if (p)
      b.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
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
  if (!dragged || still.matches) return;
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

let rolled = 0;
let rolledAt = 0;
addEventListener(
  "wheel",
  (e) => {
    if (reading || stop === null || e.ctrlKey) return;
    if (
      panel.contains(e.target as Node) &&
      panel.scrollHeight > panel.clientHeight + 2
    )
      return;
    const t = performance.now();
    if (t - rolledAt < 700) return;
    rolled =
      (Math.sign(rolled) === Math.sign(e.deltaY) ? rolled : 0) + e.deltaY;
    if (Math.abs(rolled) < 50) return;
    move(stop + Math.sign(rolled));
    [rolled, rolledAt] = [0, t];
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

let rest: Promise<void> | null = null;
/** The two pictures farther up the road come when today is on the page. */
function loadRest(): void {
  const r = road;
  if (!r || rest) return;
  rest = r
    .open("A")
    .then(() => r.open("B"))
    .then(wake, () => {
      rest = null;
    });
}
async function begin(): Promise<void> {
  const r = new Road(stage);
  await r.open("C");
  road = r;
  document.body.classList.add("ready");
  heading();
  wake();
  setTimeout(loadRest, 600);
}
all();
if (data.roads.length > 0)
  begin().catch((e: unknown) => {
    console.warn(e);
    road = null;
    reading = true;
    all();
  });
addEventListener("resize", () => {
  if (road?.turned()) {
    road.close();
    road = null;
    rest = null;
    begin().catch(() => {
      reading = true;
      all();
    });
  }
  measure();
  wake();
});
document.addEventListener("visibilitychange", wake);
still.addEventListener("change", wake);
