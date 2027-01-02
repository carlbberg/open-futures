import { el, out } from "../shared/dom";
import { describe, known, mark, signals } from "../shared/evidence";
import type { Guide } from "../shared/guide";
import { button } from "../shared/options";
import { ways } from "../shared/ways";
import type { Lang } from "../shared/lang";
import { layers, type Dive, type Story, type Thing } from "./data";
import { BOTTOM, thingsIn } from "./dive";
import { WORDS } from "./words";

export interface Acts {
  go: (layer: number) => void;
  pick: (thing: number) => void;
  tell: (other: boolean) => void;
  home: () => void;
}
type Kid = Node | false | null;
const kids = (...all: Kid[]): Node[] =>
  all.filter((x): x is Node => Boolean(x));
/** The words scroll if they have to. The way out above them and the buttons below them stay where they are. */
const board = (acts: HTMLElement, head: HTMLElement, ...all: Kid[]): Node[] => [
  head,
  el("div", { class: "words" }, ...kids(...all)),
  acts,
];
/** The name of something else at this depth, in a sentence. */
const word = (label: string, act: () => void, kind: string): HTMLElement =>
  el("button", { type: "button", class: kind, click: act }, label);

const self = (ours: boolean, lang: Lang): Kid =>
  ours && el("p", { class: "self" }, WORDS[lang].self);
const headline = (d: Dive, lang: Lang): string =>
  `${WORDS[lang].imagine} ${d.other.surface.headline[lang]}`;

/** The words for where somebody is. */
export function layerPanel(
  d: Dive,
  layer: number,
  other: boolean,
  changed: boolean,
  at: number,
  lang: Lang,
  acts: Acts,
): Node[] {
  const w = WORDS[lang];
  const here = w.layers[layer];
  const things = thingsIn(d, layer, other);
  const thing = things[at] ?? things[0];
  const last = layer === 0 && other;
  const head = ways(
    el(
      "p",
      { class: "layer" },
      el("b", {}, here?.name ?? ""),
      ` ${here?.asks ?? ""}`,
    ),
    // With another story, to swim up is what happens next, so there it is a button below.
    layer > 0 &&
      !other && {
        icon: "up",
        name: w.up,
        act: () => {
          acts.go(layer - 1);
        },
      },
    !last && { icon: "close", name: w.topics, act: acts.home },
  );
  // As soon as there are two stories, every layer can be seen with either of them.
  const which =
    changed &&
    el(
      "div",
      { class: "which", role: "group", "aria-label": w.view },
      ...[false, true].map((o) =>
        el(
          "button",
          {
            type: "button",
            id: o ? "other-story" : "first-story",
            "aria-pressed": String(other === o),
            click: () => {
              acts.tell(o);
            },
          },
          el("span", { class: "short" }, o ? w.other : w.old),
          el(
            "span",
            { class: "long" },
            (o ? d.other.story : d.story).image[lang],
          ),
        ),
      ),
    );
  const moves = (...extra: Kid[]): HTMLElement =>
    el("div", { class: "acts" }, ...extra);
  const down = (words: string): Node =>
    button(
      "down",
      words,
      () => {
        acts.go(layer + 1);
      },
      other ? "" : "main",
    );
  if (layer === 0)
    return other
      ? board(
          moves(button("back", w.topics, acts.home, "main"), down(w.again)),
          head,
          which,
          mark(true, lang, w.headline),
          el("h2", { tabindex: "-1" }, headline(d, lang)),
          el("p", { class: "why" }, d.other.surface.because[lang]),
        )
      : board(
          moves(
            signals(d.surface.prediction, lang),
            down(w.dive),
            el("small", { class: "hint" }, w.hint),
            el("small", { class: "hint finger" }, w.hintTouch),
          ),
          head,
          which,
          mark(false, lang),
          el("h2", { tabindex: "-1" }, d.short[lang]),
          el(
            "p",
            { class: "why" },
            describe(d.surface.prediction, lang, d.surface.says),
          ),
        );
  if (layer === BOTTOM) {
    const s = other ? d.other.story : d.story;
    return board(
      moves(
        other
          ? button(
              "up",
              w.swim,
              () => {
                acts.go(layer - 1);
              },
              "main",
            )
          : button(
              "swap",
              w.change,
              () => {
                acts.tell(true);
              },
              "main",
            ),
      ),
      head,
      which,
      s.known
        ? mark(true, lang, w.proverb, w.saying)
        : mark(true, lang, w.image),
      el("h2", { tabindex: "-1", class: "story" }, s.image[lang]),
      el("p", { class: "tells" }, s.says[lang]),
    );
  }
  if (!thing) return board(moves(down(w.deeper)), head, which);
  const link = thing.prediction && signals(thing.prediction, lang);
  return board(
    other
      ? el(
          "div",
          { class: "acts" },
          link,
          button(
            "up",
            w.up,
            () => {
              acts.go(layer - 1);
            },
            "main",
          ),
          down(w.deeper),
        )
      : moves(link, down(w.deeper)),
    head,
    which,
    mark(!thing.prediction, lang),
    el("h2", { tabindex: "-1" }, thing.short[lang]),
    el(
      "p",
      { class: "why" },
      describe(thing.prediction, lang, thing.says, thing.because),
    ),
    things.length > 1 &&
      el(
        "p",
        { class: "also" },
        `${w.next} `,
        ...things.flatMap((t, i) =>
          t === thing
            ? []
            : [
                word(
                  t.short[lang],
                  () => {
                    acts.pick(i);
                  },
                  t.prediction ? "word" : "word ours",
                ),
              ],
        ),
      ),
  );
}

/** A fact that floats next to the headline. It is there only while it is checked. */
function nearby(d: Dive, lang: Lang): HTMLElement {
  const w = WORDS[lang];
  const { fact: f, under } = d.surface;
  return el(
    "p",
    { class: "nearby" },
    el(
      "span",
      { class: "mark" },
      under
        ? w.factBelow(under[lang])
        : w.fact(w.effects[f?.effect ?? ""] ?? ""),
    ),
    f && out(f.title[lang] ?? f.title.en, f.url),
    el(
      "small",
      {},
      f
        ? `${f.publisher}, ${f.published.slice(0, 4)}${f.title[lang] === null ? ` (${w.inEnglish})` : ""}`
        : "",
    ),
  );
}

/** What the guide says here. */
export const explain = (lang: Lang): Guide => ({
  steps: WORDS[lang].steps,
  method: [
    [
      `${WORDS[lang].method(layers.method.by, layers.method.year)} `,
      out(layers.method.name, layers.method.url),
    ],
  ],
  usedAi: layers.used_ai,
});

/** Everything at once, for a screen reader, for paper, or for whoever would rather read. */
export function asText(lang: Lang): Node[] {
  const w = WORDS[lang];
  const ours = (): HTMLElement => el("p", { class: "ours" }, w.ours);
  const list = (items: Thing[], label = ""): HTMLElement =>
    el(
      "ul",
      {},
      ...items.map((t) =>
        el(
          "li",
          {},
          el("strong", {}, t.short[lang]),
          el(
            "p",
            {},
            t.says[lang],
            t.because &&
              el("em", {}, ` ${label && `${label} `}${t.because[lang]}`),
          ),
          self(t.ours, lang),
          t.prediction ? known(t.prediction, lang) : ours(),
        ),
      ),
    );
  const layer = (i: number, ...what: Kid[]): HTMLElement => {
    const l = w.layers[i];
    return el(
      "section",
      {},
      el("h4", {}, `${l?.name ?? ""}. ${l?.asks ?? ""}`),
      ...what,
      el("p", { class: "who" }, l?.who ?? ""),
    );
  };
  const story = (s: Story): Node[] => [
    el("p", {}, el("strong", {}, s.image[lang])),
    el("p", {}, s.says[lang]),
    el("p", { class: "ours" }, s.known ? w.proverb : w.ours),
  ];
  return kids(
    el("h2", {}, layers.question[lang]),
    el("p", {}, `${w.lead} ${w.about}`),
    ...layers.dives.map((d) =>
      el(
        "section",
        {},
        el("h3", {}, d.short[lang]),
        layer(
          0,
          el("p", {}, d.surface.says[lang]),
          self(d.surface.ours, lang),
          known(d.surface.prediction, lang),
          d.surface.fact ? nearby(d, lang) : null,
        ),
        layer(1, list(d.systems, w.holds)),
        layer(2, el("p", {}, w.disagree), list(d.ways)),
        layer(3, ...story(d.story)),
        el(
          "section",
          { class: "again" },
          el("h4", {}, w.withOther),
          ...story(d.other.story),
          list(d.other.ways),
          list(d.other.systems),
          el("p", {}, el("strong", {}, headline(d, lang))),
          el("p", {}, d.other.surface.because[lang]),
          el("p", { class: "ours" }, w.headline),
        ),
      ),
    ),
    el(
      "p",
      {},
      `${w.method(layers.method.by, layers.method.year)} `,
      out(layers.method.name, layers.method.url),
    ),
    layers.used_ai && el("p", {}, el("small", {}, w.made)),
  );
}
