import type { Lang } from "../shared/lang";
import { el, out } from "../shared/dom";
import { describe, known, mark, signals } from "../shared/evidence";
import { wheel, type Item, type Meeting } from "./data";
import type { Spot } from "./pond";
import { WORDS } from "./words";

const button = (label: string, act: () => void, kind = ""): HTMLElement =>
  el("button", { type: "button", class: kind, click: act }, label);

export interface Acts {
  go: (id: string) => void;
  back: () => void;
  home: () => void;
  print: () => void;
}

export function spotPanel(s: Spot, lang: Lang, acts: Acts): Node[] {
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
    mark(!item.prediction, lang),
    el("h2", { tabindex: "-1" }, item.short[lang]),
    el(
      "p",
      { class: "why" },
      describe(item.prediction, lang, item.says, item.because),
    ),
    actions(lang, acts, item.prediction && signals(item.prediction, lang)),
  ].filter((x): x is HTMLElement => Boolean(x));
}

const actions = (
  lang: Lang,
  acts: Acts,
  link: HTMLElement | null = null,
): HTMLElement => {
  const w = WORDS[lang];
  return el(
    "div",
    { class: "acts" },
    link,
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
    mark(true, lang),
    el("h2", { tabindex: "-1" }, t.short[lang]),
    el("p", { class: "why" }, describe(null, lang, t.says, t.because)),
    actions(lang, acts),
  ];
}

/** Everything at once, for a screen reader, for paper, or for whoever would rather read. */
export function asText(lang: Lang): Node[] {
  const w = WORDS[lang];
  const mine = (): HTMLElement => el("p", { class: "ours" }, w.ours);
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
            el("em", {}, `${w.why} ${c.because?.[lang] ?? ""}`),
          ),
          c.prediction ? known(c.prediction, lang) : mine(),
          c.next.length > 0 && list(c.next),
        ),
      ),
    );
  const name = (id: string | undefined): string =>
    wheel.stones.find((s) => s.id === id)?.short[lang] ?? "";
  return [
    el("h2", {}, wheel.question[lang]),
    el("p", {}, w.about),
    ...wheel.stones.map((s) =>
      el(
        "section",
        {},
        el("h3", {}, s.question[lang]),
        el("p", {}, s.says[lang]),
        s.prediction && known(s.prediction, lang),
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
            el("strong", {}, t.short[lang]),
            el("p", {}, `${name(t.stones[0])} + ${name(t.stones[1])}`),
            el(
              "p",
              {},
              `${t.says[lang]} `,
              el("em", {}, `${w.why} ${t.because[lang]}`),
            ),
            mine(),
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
    ...(wheel.used_ai ? [el("p", {}, el("small", {}, w.made))] : []),
  ];
}
