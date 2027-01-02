import type { Lang } from "../shared/lang";
import { el, out } from "../shared/dom";
import { describe, known, mark, signals } from "../shared/evidence";
import type { Guide } from "../shared/guide";
import { button } from "../shared/options";
import { ways } from "../shared/ways";
import { wheel, type Item, type Meeting } from "./data";
import { INKS, type Spot } from "./pond";
import { WORDS } from "./words";

export interface Acts {
  go: (id: string) => void;
  back: () => void;
  home: () => void;
  print: () => void;
}

/** A drop in the ink of its stone. Each step away from the stone it is smaller, as on the water. */
const drop = (s: Spot, level: number): HTMLElement => {
  const [dark, , light] = INKS[s.stone % INKS.length] ?? [];
  return el("i", {
    class: "drop",
    "aria-hidden": "true",
    style: `--size:${String(17 - level * 3)}px;--dark:${dark ?? "currentColor"};--light:${light ?? "transparent"}`,
  });
};

/**
 * Where this drop came from: every drop before it, one below the other, down to the title. Each one is a way back.
 * `came` is true when somebody came from a meeting, which is no part of that path.
 */
export function spotPanel(
  s: Spot,
  lang: Lang,
  came: boolean,
  acts: Acts,
): Node[] {
  const w = WORDS[lang];
  const way: Spot[] = [];
  for (let x = s.parent; x; x = x.parent) way.unshift(x);
  const { item } = s;
  const level = (n: number): string => `--level:${String(n)}`;
  return [
    ways(mark(!item.prediction, lang), {
      icon: "close",
      name: w.close,
      act: acts.home,
    }),
    way.length > 0 &&
      el(
        "nav",
        { class: "trail", "aria-label": w.trail },
        el(
          "ol",
          {},
          ...way.map((x, i) =>
            el(
              "li",
              { style: level(i) },
              el(
                "button",
                {
                  type: "button",
                  title: x.item.short[lang],
                  click: () => {
                    acts.go(x.item.id);
                  },
                },
                drop(x, i),
                el("span", {}, x.item.short[lang]),
              ),
            ),
          ),
        ),
      ),
    el(
      "h2",
      { tabindex: "-1", class: "here", style: level(way.length) },
      way.length > 0 && drop(s, way.length),
      el("span", {}, item.short[lang]),
    ),
    el(
      "p",
      { class: "why" },
      describe(item.prediction, lang, item.says, item.because),
    ),
    actions(
      lang,
      acts,
      way.length > 0 ? w.up : came ? w.toMeeting : w.toAll,
      item.prediction && signals(item.prediction, lang),
    ),
  ].filter((x): x is HTMLElement => Boolean(x));
}

/** The first button always leads one level up, and says where that is. */
const actions = (
  lang: Lang,
  acts: Acts,
  up: string,
  link: HTMLElement | null = null,
): HTMLElement => {
  const w = WORDS[lang];
  return el(
    "div",
    { class: "acts" },
    link,
    button("back", up, acts.back, "main"),
    button("save", w.keep, acts.print),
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
    ways(el("p", { class: "kind" }, `${w.meet}: ${names.join(" + ")}`), {
      icon: "close",
      name: w.close,
      act: acts.home,
    }),
    mark(true, lang),
    el("h2", { tabindex: "-1" }, t.short[lang]),
    el("p", { class: "why" }, describe(null, lang, t.says, t.because)),
    actions(lang, acts, w.toAll),
  ];
}

/** What the guide says here. */
export const explain = (lang: Lang): Guide => ({
  steps: WORDS[lang].doing,
  method: [
    [
      `${WORDS[lang].method(wheel.method.by, wheel.method.year)} `,
      out(wheel.method.name, wheel.method.url),
    ],
  ],
  usedAi: wheel.used_ai,
});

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
