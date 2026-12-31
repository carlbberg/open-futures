import type { Lang } from "../shared/lang";
import { el, out } from "../shared/dom";
import { wheel, type About, type Item, type Meeting } from "./data";
import type { Spot } from "./pond";
import { WORDS } from "./words";

/** What the records say. A fact, a quote and our own words never look the same. */
function known(p: About, lang: Lang): HTMLElement {
  const w = WORDS[lang];
  return el(
    "section",
    { class: "known" },
    el("p", { class: "kind" }, w.known),
    el(
      "p",
      {},
      `${w.level}: `,
      el("strong", {}, w.levels[p.level] ?? p.level),
      `. ${w.counts(p.signals_for, p.signals_against)}`,
    ),
    p.evidence.shown.length === 0
      ? p.evidence.waiting > 0 && el("p", {}, w.none)
      : el(
          "details",
          {},
          el("summary", {}, `${w.seen} (${String(p.evidence.checked)})`),
          el(
            "ul",
            {},
            ...p.evidence.shown.map((s) =>
              el(
                "li",
                { class: s.kind },
                el(
                  "span",
                  { class: "mark" },
                  `${s.kind === "fact" ? w.fact : w.quote}, ${w.effects[s.effect] ?? s.effect}`,
                ),
                out(s.title[lang] ?? s.title.en, s.url),
                el(
                  "small",
                  {},
                  `${s.publisher}, ${s.published.slice(0, 4)}${s.title[lang] === null ? ` (${w.inEnglish})` : ""}`,
                ),
              ),
            ),
          ),
        ),
    p.evidence.waiting > 0 && el("p", {}, w.waiting(p.evidence.waiting)),
    out(w.all, p.page),
  );
}

const button = (label: string, act: () => void, kind = ""): HTMLElement =>
  el("button", { type: "button", class: kind, click: act }, label);

export interface Acts {
  go: (id: string) => void;
  back: () => void;
  home: () => void;
  print: () => void;
}

export function spotPanel(s: Spot, lang: Lang, acts: Acts): Node[] {
  const w = WORDS[lang];
  const way: Spot[] = [];
  for (let x = s.parent; x; x = x.parent) way.unshift(x);
  const { item } = s;
  return [
    way.length > 0 &&
      el(
        "nav",
        { class: "way" },
        ...way.map((x) => button(x.item.short[lang], () => acts.go(x.item.id))),
      ),
    el("h2", { tabindex: "-1" }, item.says[lang]),
    item.because &&
      el("p", { class: "why" }, el("b", {}, w.why), ` ${item.because[lang]}`),
    el("p", { class: "hint" }, item.next.length > 0 ? w.touch : w.end),
    item.prediction
      ? known(item.prediction, lang)
      : el("p", { class: "ours" }, w.ours),
    actions(lang, acts),
  ].filter((x): x is HTMLElement => Boolean(x));
}

const actions = (lang: Lang, acts: Acts): HTMLElement => {
  const w = WORDS[lang];
  return el(
    "div",
    { class: "acts" },
    button(w.back, acts.back),
    button(w.another, acts.home, "main"),
    button(w.keep, acts.print),
  );
};

export function meetPanel(
  t: Meeting,
  names: string[],
  lang: Lang,
  acts: Acts,
): Node[] {
  const w = WORDS[lang];
  return [
    el("p", { class: "kind" }, `${w.meet}: ${names.join(" + ")}`),
    el("h2", { tabindex: "-1" }, t.says[lang]),
    el("p", { class: "why" }, el("b", {}, w.why), ` ${t.because[lang]}`),
    el("p", { class: "ours" }, w.ours),
    actions(lang, acts),
  ];
}

/** Everything at once, for a screen reader, for paper, or for whoever would rather read. */
export function asText(lang: Lang): Node[] {
  const w = WORDS[lang];
  const list = (items: Item[]): HTMLElement =>
    el(
      "ul",
      {},
      ...items.map((c) =>
        el(
          "li",
          {},
          el("strong", {}, c.short[lang]),
          el(
            "p",
            {},
            `${c.says[lang]} `,
            el("em", {}, c.because?.[lang] ?? ""),
          ),
          c.prediction &&
            el(
              "p",
              { class: "kind" },
              `${w.known}. ${w.level}: ${w.levels[c.prediction.level] ?? ""}. `,
              out(w.all, c.prediction.page),
            ),
          c.next.length > 0 && list(c.next),
        ),
      ),
    );
  const name = (id: string | undefined): string =>
    wheel.stones.find((s) => s.id === id)?.short[lang] ?? "";
  return [
    el("h2", {}, wheel.question[lang]),
    el("p", {}, wheel.approved_by === null ? w.notice : w.approved),
    ...wheel.stones.map((s) =>
      el(
        "section",
        {},
        el("h3", {}, s.question[lang]),
        el("p", {}, s.says[lang]),
        list(s.next),
      ),
    ),
    el(
      "section",
      {},
      el("h3", {}, w.meet),
      el(
        "ul",
        {},
        ...wheel.together.map((t) =>
          el(
            "li",
            {},
            el("strong", {}, `${name(t.stones[0])} + ${name(t.stones[1])}`),
            el("p", {}, `${t.says[lang]} `, el("em", {}, t.because[lang])),
          ),
        ),
      ),
    ),
    el(
      "p",
      {},
      `${w.method(wheel.method.by, wheel.method.year)} `,
      out(wheel.method.name, wheel.method.url),
    ),
  ];
}
