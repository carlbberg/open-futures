import { el, out } from "../shared/dom";
import { known } from "../shared/evidence";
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
/** The words scroll if they have to. The buttons stay where they are. */
const board = (acts: HTMLElement, ...all: Kid[]): Node[] => [
  el("div", { class: "words" }, ...kids(...all)),
  acts,
];
const button = (label: string, act: () => void, kind = ""): HTMLElement =>
  el("button", { type: "button", class: kind, click: act }, label);

/** A solid line for the records, and a broken one for us. */
const kind = (words: string, ours: boolean): HTMLElement =>
  el("p", { class: ours ? "tag ours" : "tag" }, words);
const why = (words: string | undefined, label: string): Kid =>
  words
    ? el("p", { class: "why" }, label && el("b", {}, `${label} `), words)
    : null;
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
  const head = el(
    "p",
    { class: "layer" },
    el("b", {}, here?.name ?? ""),
    ` ${here?.asks ?? ""}`,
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
    el(
      "div",
      { class: "acts" },
      ...extra,
      layer > 0 && !(layer === BOTTOM && other)
        ? button(w.up, () => {
            acts.go(layer - 1);
          })
        : null,
    );
  const down = (words: string): Node =>
    button(
      words,
      () => {
        acts.go(layer + 1);
      },
      other ? "" : "main",
    );
  if (layer === 0)
    return other
      ? board(
          moves(button(w.topics, acts.home, "main"), down(w.again)),
          head,
          which,
          kind(w.headline, true),
          el("h2", { tabindex: "-1" }, headline(d, lang)),
          el("p", { class: "why" }, d.other.surface.because[lang]),
          el(
            "p",
            { class: "was" },
            el("b", {}, w.headlineWas),
            ` ${d.surface.says[lang]}`,
          ),
        )
      : board(
          moves(
            down(w.dive),
            button(w.topics, acts.home),
            el("small", { class: "hint" }, w.hint),
            el("small", { class: "hint finger" }, w.hintTouch),
          ),
          head,
          which,
          kind(w.known, false),
          el("h2", { tabindex: "-1" }, d.surface.says[lang]),
          self(d.surface.ours, lang),
          known(d.surface.prediction, lang, false),
          d.surface.fact ? nearby(d, lang) : null,
        );
  if (layer === BOTTOM) {
    const s = other ? d.other.story : d.story;
    return board(
      moves(
        other
          ? button(
              w.swim,
              () => {
                acts.go(layer - 1);
              },
              "main",
            )
          : button(
              w.change,
              () => {
                acts.tell(true);
              },
              "main",
            ),
      ),
      head,
      which,
      kind(s.known ? w.proverb : w.image, true),
      el("h2", { tabindex: "-1", class: "story" }, s.image[lang]),
      el("p", { class: "tells" }, s.says[lang]),
      other && el("p", { class: "why" }, w.otherHint),
      other && el("p", { class: "method" }, here?.who ?? ""),
      !other &&
        el(
          "p",
          { class: "method" },
          `${w.method(layers.method.by, layers.method.year)} `,
          out(w.source, layers.method.url),
        ),
    );
  }
  if (!thing) return board(moves(down(w.deeper)), head, which);
  const before = thingsIn(d, layer, false);
  return board(
    other
      ? el(
          "div",
          { class: "acts" },
          button(
            w.up,
            () => {
              acts.go(layer - 1);
            },
            "main",
          ),
          down(w.deeper),
        )
      : moves(down(w.deeper)),
    head,
    which,
    thing.prediction ? kind(w.known, false) : kind(w.ours, true),
    el("h2", { tabindex: "-1" }, thing.says[lang]),
    why(thing.because?.[lang], layer === 1 && !other ? w.holds : ""),
    things.length > 1 &&
      el(
        "p",
        { class: "also" },
        `${w.next} `,
        ...things.flatMap((t, i) =>
          t === thing
            ? []
            : [
                button(
                  t.short[lang],
                  () => {
                    acts.pick(i);
                  },
                  t.prediction ? "word" : "word ours",
                ),
              ],
        ),
      ),
    layer === 2 && !other && things.length > 1
      ? el("p", { class: "note" }, w.disagree)
      : null,
    other &&
      el(
        "p",
        { class: "was" },
        el("b", {}, w.before),
        ` ${before.map((t) => t.short[lang]).join(". ")}.`,
      ),
    self(thing.ours, lang),
    thing.prediction && known(thing.prediction, lang, false),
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
