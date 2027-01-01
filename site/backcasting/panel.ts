import type { Lang } from "../shared/lang";
import { el, out } from "../shared/dom";
import { describe, known, mark, signals } from "../shared/evidence";
import { ways } from "../shared/ways";
import { data, type Light, type Sign, type Way } from "./data";
import type { Stop } from "./walk";
import { WORDS } from "./words";

type Node_ = Node | string | null | undefined | false;
export interface Acts {
  /** Lights the road for another future. */
  pick: (way: number) => void;
  start: () => void;
  go: (step: number) => void;
  watch: (id: string) => void;
  home: () => void;
}
const button = (label: string, act: () => void, kind = ""): HTMLElement =>
  el("button", { type: "button", class: kind, click: act }, label);

const LAMP = `<path class="post" d="M10 20v13M6.5 33h7M10 1v2.4"/><path class="glass" d="M6.8 5h6.4l2 8.6-2.4 4.6H7.2l-2.4-4.6z"/>`;
/** The sign that says no has a form of its own, so that nobody needs to see red. */
const BARRIER = `<path class="post" d="M4.5 17v16M15.5 17v16"/><path class="board" d="M-1.5 17h23v7h-23z"/><path class="stripe" d="M1.5 24l4-7M8 24l4-7M14.5 24l4-7"/><path class="glass" d="M6.6 6h6.8l1.4 5-1.4 5H6.6l-1.4-5z"/><path class="post" d="M8 6a2 2 0 0 1 4 0"/>`;
/** A small street lamp that says the same as the one on the road. */
export function lamp(light: Light, red = false): HTMLElement {
  const box = el("span", {
    class: `lamp ${light}${red ? " red" : ""}`,
    "aria-hidden": "true",
  });
  box.innerHTML = `<svg viewBox="0 0 20 34">${red ? BARRIER : LAMP}</svg>`;
  return box;
}
/** Solid for a prediction from the records, broken for what we imagined. The words say it too. */
const card = (ours: boolean, ...inside: Node_[]): HTMLElement =>
  el("div", { class: ours ? "card ours" : "card known-card" }, ...inside);
const origin = (ours: boolean, lang: Lang): HTMLElement =>
  el("p", { class: "origin" }, ours ? WORDS[lang].ours : WORDS[lang].known);

/** What the lamp says, and the facts behind it. */
function light(s: Sign, way: Way, lang: Lang, red: boolean): HTMLElement {
  const w = WORDS[lang];
  return el(
    "div",
    { class: `state ${s.light}${red ? " red" : ""}` },
    lamp(s.light, red),
    el(
      "div",
      {},
      el(
        "p",
        {},
        s.light === "waits" ? w.waiting(s.waiting) : w.lamps[s.light],
      ),
      ...s.facts.map((f) =>
        el(
          "p",
          { class: "fact" },
          el("span", { class: "mark" }, w.shows),
          out(f.title[lang] ?? f.title.en, f.url),
          el(
            "small",
            {},
            `${f.publisher}, ${f.published.slice(0, 4)}${f.title[lang] === null ? ` (${w.inEnglish})` : ""}`,
          ),
        ),
      ),
      s.but && el("p", {}, el("b", {}, w.but), ` ${s.but[lang]}`),
      s.light === "burns" && s.waiting > 0 && el("p", {}, w.more(s.waiting)),
      s.light === "waits" && el("p", {}, out(w.records, way.prediction.page)),
    ),
  );
}

/** A stop on the walk, as a card. The lamp itself shows if a signal lights it, and the text view says why. */
function stopCard(
  s: Sign,
  way: Way,
  lang: Lang,
  title: HTMLElement,
): HTMLElement {
  const w = WORDS[lang];
  return card(
    s.prediction === null,
    mark(s.prediction === null, lang),
    title,
    el(
      "p",
      { class: "says" },
      describe(s.prediction, lang, s.says, s.because),
      !s.prediction && s.light === "dark" && ` ${w.noSignal}`,
    ),
    ...s.facts.map((f) =>
      el("p", { class: "signals" }, out(f.title[lang] ?? f.title.en, f.url)),
    ),
    s.prediction
      ? signals(s.prediction, lang)
      : s.light === "waits" && signals(way.prediction, lang),
  );
}

function signCard(
  s: Sign,
  way: Way,
  lang: Lang,
  red: boolean,
  title: HTMLElement,
): HTMLElement {
  const w = WORDS[lang];
  const ours = s.prediction === null;
  return card(
    ours,
    origin(ours, lang),
    title,
    el("p", { class: "says" }, s.says[lang]),
    s.prediction ? el("p", {}, w.predicted) : light(s, way, lang, red),
    s.prediction && known(s.prediction, lang, false),
    el(
      "p",
      { class: "why" },
      el("b", {}, red ? w.whyNo : w.first),
      ` ${s.because[lang]}`,
    ),
  );
}

export function homePanel(chosen: number, lang: Lang, acts: Acts): Node[] {
  const w = WORDS[lang];
  const way = data.roads[chosen];
  if (!way) return [el("h1", { tabindex: "-1" }, w.empty)];
  return [
    el("h1", { tabindex: "-1" }, data.question[lang]),
    el("p", { class: "lead" }, w.lead),
    el(
      "div",
      { class: "futures", role: "group", "aria-label": w.futures },
      ...data.roads.map((r, i) =>
        el(
          "button",
          {
            type: "button",
            "aria-pressed": String(i === chosen),
            click: () => acts.pick(i),
          },
          r.short[lang],
        ),
      ),
    ),
    el("p", { class: "key" }, lamp("burns"), w.key),
    card(false, mark(false, lang), el("p", { class: "says" }, way.says[lang])),
    button(w.start, acts.start, "main"),
    el(
      "details",
      { class: "legend" },
      el("summary", {}, w.legend),
      ...(["burns", "waits", "dark"] as const).map((l) =>
        el("p", { class: "row" }, lamp(l), w.lamps[l]),
      ),
      el("p", { class: "row" }, lamp("burns", true), w.red),
      el("p", {}, w.order),
    ),
    how(lang),
  ];
}

const how = (lang: Lang): HTMLElement =>
  el(
    "details",
    { class: "legend" },
    el("summary", {}, WORDS[lang].how),
    ...method(lang),
  );

function method(lang: Lang): HTMLElement[] {
  const w = WORDS[lang];
  return [
    el("p", {}, `${w.lines} ${w.signal}`),
    el("p", {}, w.about),
    el(
      "p",
      {},
      `${w.method(data.method.by, data.method.year)} `,
      out("Energy backcasting", data.method.url),
      `. ${w.idea}`,
    ),
    el("p", {}, `${w.also}:`),
    el(
      "ul",
      {},
      ...data.read.map((r) =>
        el(
          "li",
          {},
          out(r.name, r.url),
          el("small", {}, `${r.by}, ${r.year}. ${r.for[lang]}.`),
        ),
      ),
    ),
    ...(data.used_ai ? [el("p", { class: "made" }, w.made)] : []),
  ];
}

export function stopPanel(
  way: Way,
  stops: Stop[],
  at: number,
  watched: string | null,
  lang: Lang,
  acts: Acts,
): Node[] {
  const w = WORDS[lang];
  const stop = stops[at] as Stop;
  const title = (words: string): HTMLElement =>
    el("h2", { tabindex: "-1" }, words);
  const moves = (next: string): HTMLElement =>
    el(
      "div",
      { class: "moves" },
      button(next, () => acts.go(at + 1), "main"),
    );
  const head = (words: string): HTMLElement =>
    ways(
      el("p", { class: "place" }, words),
      at > 0 && {
        icon: "back",
        name: w.before,
        act: () => {
          acts.go(at - 1);
        },
      },
      { icon: "close", name: w.again, act: acts.home },
    );
  if (stop.at === "end")
    return [
      head(w.end),
      card(
        false,
        mark(false, lang),
        title(way.short[lang]),
        el("p", { class: "says" }, describe(way.prediction, lang, way.says)),
        signals(way.prediction, lang),
      ),
      card(
        true,
        mark(true, lang),
        el("p", {}, el("b", {}, w.scene), ` ${way.scene[lang]}`),
      ),
      moves(w.next),
    ];
  if (stop.at === "sign") {
    const s = way.signs[stop.i] as Sign;
    return [
      head(w.sign(stop.i + 1, way.signs.length)),
      stopCard(s, way, lang, title(s.short[lang])),
      moves(w.next),
    ];
  }
  if (stop.at === "against")
    return [
      head(w.against),
      stopCard(way.against, way, lang, title(way.against.short[lang])),
      moves(w.next),
    ];
  const open = way.signs.filter((s) => s.light !== "burns");
  const mine = open.find((s) => s.id === watched);
  return [
    head(w.today),
    title(w.look),
    el("p", {}, w.lookLead),
    el(
      "div",
      { class: "futures", role: "group", "aria-label": w.look },
      ...[...open].reverse().map((s) =>
        el(
          "button",
          {
            type: "button",
            "aria-pressed": String(s.id === watched),
            click: () => acts.watch(s.id),
          },
          lamp(s.light),
          s.short[lang],
        ),
      ),
    ),
    mine &&
      card(
        mine.prediction === null,
        mark(mine.prediction === null, lang),
        el("p", { class: "says" }, mine.says[lang]),
        el("p", {}, w.chosen),
      ),
    el("p", { class: "tip" }, way.today[lang]),
    el("div", { class: "moves" }, button(w.again, acts.home, "main")),
  ].filter((x): x is HTMLElement => Boolean(x));
}

/** Everything at once, for a screen reader, for paper, or for whoever would rather read. */
export function asText(lang: Lang): Node[] {
  const w = WORDS[lang];
  return [
    el("h1", { tabindex: "-1" }, data.question[lang]),
    el("p", {}, `${w.order} ${w.red}`),
    data.roads.length === 0 && el("p", {}, w.empty),
    ...data.roads.map((r) =>
      el(
        "section",
        {},
        card(
          false,
          origin(false, lang),
          el("h2", {}, r.says[lang]),
          known(r.prediction, lang, false),
        ),
        card(
          true,
          origin(true, lang),
          el("p", {}, el("b", {}, w.scene), ` ${r.scene[lang]}`),
        ),
        ...r.signs.flatMap((s, i) => [
          el("p", { class: "place" }, w.sign(i + 1, r.signs.length)),
          signCard(s, r, lang, false, el("h3", {}, s.short[lang])),
        ]),
        el("p", { class: "place" }, w.against),
        signCard(r.against, r, lang, true, el("h3", {}, r.against.short[lang])),
        el("p", { class: "place" }, w.today),
        el("p", { class: "tip" }, r.today[lang]),
      ),
    ),
    el("section", {}, el("h2", {}, w.how), ...method(lang)),
  ].filter((x): x is HTMLElement => Boolean(x));
}
