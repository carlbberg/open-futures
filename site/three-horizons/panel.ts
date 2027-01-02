import { el, out } from "../shared/dom";
import { describe, known, mark as line, signals } from "../shared/evidence";
import type { Guide } from "../shared/guide";
import { ways } from "../shared/ways";
import type { Lang } from "../shared/lang";
import { valley, type Item, type Seed } from "./data";
import { HORIZONS, type Horizon } from "./time";
import { READ, WORDS } from "./words";

const button = (label: string, act: () => void, kind = ""): HTMLElement =>
  el("button", { type: "button", class: kind, click: act }, label);
const mark = (x: Item, lang: Lang): HTMLElement =>
  el(
    "p",
    { class: x.prediction ? "tag known" : "tag" },
    x.prediction ? WORDS[lang].known : WORDS[lang].ours,
  );

function seed(s: Seed, lang: Lang): HTMLElement {
  const w = WORDS[lang];
  if (s.fact)
    return el(
      "li",
      { class: "fact" },
      el("span", { class: "mark" }, w.seedFact),
      out(s.fact.title[lang] ?? s.fact.title.en, s.fact.url),
      el(
        "small",
        {},
        `${s.fact.publisher}, ${s.fact.published.slice(0, 4)}${s.fact.title[lang] === null ? ` (${w.inEnglish})` : ""}`,
      ),
    );
  // A fact that nobody has checked yet isn't named, only counted.
  if (s.waiting) return el("li", {}, w.seedWaits);
  return el(
    "li",
    { class: "said" },
    el("span", { class: "mark" }, w.seedPrediction),
    out(s.says[lang], s.prediction.page),
    el(
      "small",
      {},
      `${w.level}: ${w.levels[s.prediction.level] ?? s.prediction.level}${s.prediction.contested ? ` (${w.contested})` : ""}`,
    ),
  );
}

/** What a point says. A prediction is called one, so that nobody takes it for the news of today. */
const claim = (x: Item, lang: Lang): HTMLElement =>
  el(
    "p",
    { class: "claim" },
    x.prediction && el("b", {}, WORDS[lang].prediction),
    x.prediction && " ",
    x.says[lang],
  );

/** What belongs to a point in its horizon: what we could miss, where it leads, or where it starts. */
function more(x: Item, lang: Lang): HTMLElement | null {
  const w = WORDS[lang];
  if (x.miss)
    return el("p", { class: "miss" }, el("b", {}, w.miss), ` ${x.miss[lang]}`);
  if (x.leads)
    return el("p", { class: `leads ${x.leads}` }, `${w.leads[x.leads]}.`);
  if (!x.seeds) return null;
  if (x.seeds.length > 0)
    return el(
      "section",
      { class: "seeds" },
      el("p", { class: "kind" }, w.seeds),
      el("ul", {}, ...x.seeds.map((s) => seed(s, lang))),
    );
  // The facts for a prediction are its seeds, and they stand below it.
  return x.prediction && x.prediction.signals_for > 0
    ? null
    : el("p", { class: "none" }, w.seedNone);
}

export function itemPanel(
  x: Item,
  h: Horizon,
  lang: Lang,
  acts: { close: () => void; next: () => void },
): Node[] {
  const w = WORDS[lang];
  return [
    ways(el("p", { class: "kicker" }, w.horizons[h].name), {
      icon: "close",
      name: w.close,
      act: acts.close,
    }),
    x.prediction ? line(false, lang) : line(true, lang, w.ours, w.mine),
    el("h2", { tabindex: "-1" }, x.short[lang]),
    el(
      "p",
      { class: "claim" },
      describe(x.prediction, lang, x.says, x.because),
    ),
    ...(x.seeds ?? []).map(
      (s) =>
        s.fact &&
        el(
          "p",
          { class: "signals" },
          out(s.fact.title[lang] ?? s.fact.title.en, s.fact.url),
        ),
    ),
    el(
      "div",
      { class: "acts" },
      x.prediction && signals(x.prediction, lang),
      button(w.next, acts.next, "main"),
    ),
  ].filter((n): n is HTMLElement => Boolean(n));
}

/** Who made the method, and what else we read about it. */
const method = (lang: Lang): (Node | string)[][] => {
  const w = WORDS[lang];
  return [
    [
      `${w.method(valley.method.by, valley.method.year)} `,
      out(valley.method.name, valley.method.url),
      ". ",
      w.methodMore,
    ],
    [
      `${w.methodLinks} `,
      ...READ.flatMap(([name, url], i) => [
        ...(i > 0 ? [", "] : []),
        out(name, url),
      ]),
      ".",
    ],
  ];
};
/** What the guide says here. */
export function explain(lang: Lang): Guide {
  const w = WORDS[lang];
  const wave = el("i", { class: "wave" });
  wave.innerHTML = `<svg viewBox="0 0 34 18"><path d="M1 16C10 16 12 3 18 3s8 13 15 13"/></svg>`;
  return {
    steps: w.steps,
    keys: [[wave, w.higher]],
    method: [[w.inLife], ...method(lang)],
    usedAi: valley.used_ai,
  };
}

/** Everything at once, for a screen reader, for paper, or for whoever would rather read. */
export function asText(lang: Lang): Node[] {
  const w = WORDS[lang];
  const titles: Record<Horizon, string> = {
    first: w.inFirst,
    second: w.inSecond,
    third: w.inThird,
  };
  return [
    el("h1", { tabindex: "-1" }, valley.question[lang]),
    el("p", {}, w.about),
    ...valley.parts.map((p) =>
      el(
        "section",
        {},
        el("h2", {}, p.name[lang]),
        ...HORIZONS.flatMap((h) => [
          el("h3", {}, titles[h]),
          el(
            "ul",
            {},
            ...p[h].map((x) =>
              el(
                "li",
                { class: "item" },
                el("strong", {}, x.short[lang]),
                claim(x, lang),
                !x.prediction && mark(x, lang),
                el("p", {}, el("b", {}, w.why), ` ${x.because[lang]}`),
                more(x, lang),
                x.prediction && known(x.prediction, lang),
              ),
            ),
          ),
        ]),
        el("p", { class: "ask" }, el("small", {}, w.toYou), p.question[lang]),
      ),
    ),
    el(
      "footer",
      {},
      ...method(lang).map((m) => el("p", {}, ...m)),
      valley.used_ai && el("p", {}, el("small", {}, w.made)),
    ),
  ];
}
