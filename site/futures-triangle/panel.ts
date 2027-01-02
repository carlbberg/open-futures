import { el, out } from "../shared/dom";
import {
  describe,
  known,
  leave,
  mark as line,
  signals,
} from "../shared/evidence";
import { line as stroke, type Guide } from "../shared/guide";
import { button as does, icon } from "../shared/options";
import type { Lang } from "../shared/lang";
import { triangle, type Question, type Rope, type Strand } from "./data";
import { FORCES, type Force } from "./rope";
import { WORDS } from "./words";

export type Tab = Force | "prediction";
export interface Acts {
  tab: (t: Tab) => void;
  go: (id: string) => void;
  pull: (f: Force) => void;
}
type Kids = Parameters<typeof el>[2][];

/** A name to pick from a list, or an arrow. */
const button = (
  label: string | Node,
  act: () => void,
  props: Record<string, string | boolean> = {},
  ...more: Kids
): HTMLElement =>
  el("button", { type: "button", ...props, click: act }, label, ...more);

/** One strand of a rope. Whatever is from the records says so, and so does whatever is ours. */
function strand(s: Strand, lang: Lang): HTMLElement {
  const w = WORDS[lang];
  const r = s.record;
  const mark = r
    ? `${r.kind === "fact" ? w.fact : w.quote}, ${r.here ? (w.effects[r.effect] ?? r.effect) : w.elsewhere}`
    : s.prediction
      ? `${w.known}: ${w.levels[s.prediction.level] ?? s.prediction.level}${s.prediction.contested ? ` (${w.contested})` : ""}`
      : w.mine;
  return el(
    "li",
    { class: r ? r.kind : s.prediction ? "record" : "ours" },
    el("span", { class: "mark" }, mark),
    el("h3", {}, s.short[lang]),
    r
      ? el(
          "p",
          {},
          out(r.title[lang] ?? r.title.en, r.url),
          el(
            "small",
            {},
            ` ${r.publisher}, ${r.published.slice(0, 4)}${r.title[lang] === null ? ` (${w.inEnglish})` : ""}`,
          ),
        )
      : el("p", {}, s.says?.[lang]),
    el("p", { class: "why" }, el("b", {}, w.reads), ` ${s.because[lang]}`),
    s.prediction && known(s.prediction, lang, false),
  );
}
/** The same strand as a card: what it is, one description, and a link to the signal. */
function card(s: Strand, lang: Lang): HTMLElement {
  const w = WORDS[lang];
  const r = s.record;
  const ours = !r && !s.prediction;
  const kind = r?.kind === "fact" ? w.fact : w.quote;
  return el(
    "li",
    { class: r ? r.kind : ours ? "ours" : "record" },
    r ? line(false, lang, kind, kind) : line(ours, lang),
    el("h3", {}, s.short[lang]),
    el(
      "p",
      {},
      r ? s.because[lang] : describe(s.prediction, lang, s.says, s.because),
    ),
    r &&
      el("p", { class: "signals" }, leave(r.title[lang] ?? r.title.en, r.url)),
    s.prediction && signals(s.prediction, lang),
  );
}
const list = (r: Rope, lang: Lang, open = false): Node[] => {
  const w = WORDS[lang];
  return [
    r.strands.length > 0
      ? el(
          "ul",
          { class: "strands" },
          ...r.strands.map((s) => (open ? strand(s, lang) : card(s, lang))),
        )
      : el("p", {}, w.empty),
    ...(open && r.waiting > 0
      ? [el("p", { class: "waits" }, w.waits(r.waiting))]
      : []),
  ];
};

export function panel(q: Question, tab: Tab, lang: Lang, acts: Acts): Node[] {
  const w = WORDS[lang];
  const all = triangle.questions;
  const i = all.indexOf(q);
  const to = (by: number): string =>
    all[(i + by + all.length) % all.length]?.id ?? q.id;
  const tabs = el(
    "div",
    { class: "tabs" },
    ...(["prediction", ...FORCES] as const).map((t) =>
      button(
        t === "prediction" ? w.prediction : w.brief[t],
        () => {
          acts.tab(t);
        },
        { id: `tab-${t}`, class: t, "aria-pressed": String(t === tab) },
      ),
    ),
  );
  return [
    el(
      "div",
      { class: "which" },
      button(
        icon("back"),
        () => {
          acts.go(to(-1));
        },
        { id: "before", "aria-label": w.before },
      ),
      el("p", {}, w.number(i + 1, all.length)),
      button(
        icon("next"),
        () => {
          acts.go(to(1));
        },
        { id: "after", "aria-label": w.after },
      ),
    ),
    el("h2", { tabindex: "-1" }, q.question[lang]),
    tabs,
    ...(tab === "prediction"
      ? [
          el("p", {}, w.lead),
          el(
            "div",
            { class: "record main" },
            line(false, lang),
            q.prediction.title && el("h3", {}, q.prediction.title[lang]),
            el("p", {}, describe(q.prediction, lang, q.says)),
            signals(q.prediction, lang),
          ),
          el("h3", { class: "others" }, w.others),
          el(
            "div",
            { class: "chips" },
            ...all
              .filter((x) => x !== q)
              .map((x) =>
                button(x.name[lang], () => {
                  acts.go(x.id);
                }),
              ),
          ),
        ]
      : [
          el("p", { class: "asks" }, w.asks[tab]),
          ...list(q[tab], lang),
          does(
            "ring",
            w.letWin(tab),
            () => {
              acts.pull(tab);
            },
            "main",
            { id: "pull" },
          ),
        ]),
  ].filter((x): x is HTMLElement => Boolean(x));
}

/** What the guide says here. */
export function explain(lang: Lang): Guide {
  const w = WORDS[lang];
  return {
    steps: w.steps,
    keys: [[stroke("double"), w.quote]],
    method: [
      [w.fair],
      [
        `${w.method(triangle.method.by, triangle.method.year)} `,
        out(triangle.method.name, triangle.method.url),
      ],
    ],
    usedAi: triangle.used_ai,
  };
}

/** Everything at once, for a screen reader, for paper, or for whoever would rather read. */
export function asText(lang: Lang): Node[] {
  const w = WORDS[lang];
  return [
    el("h2", {}, triangle.question[lang]),
    el("p", {}, w.key),
    el("p", {}, w.fair),
    ...triangle.questions.map((q) =>
      el(
        "section",
        {},
        el("h2", {}, q.question[lang]),
        el(
          "div",
          { class: "record main" },
          el("span", { class: "mark" }, w.known),
          el("p", { class: "says" }, q.says[lang]),
          known(q.prediction, lang, false),
        ),
        ...FORCES.flatMap((f) => [
          el("h3", { class: "rope" }, `${w.name[f]} ${w.does[f]}`),
          el("p", {}, w.asks[f]),
          ...list(q[f], lang, true),
          el(
            "div",
            { class: "ours wins" },
            el("span", { class: "mark" }, `${w.won(f)}. ${w.mine}`),
            el("p", {}, q[f].wins[lang]),
          ),
        ]),
      ),
    ),
    el(
      "p",
      {},
      `${w.method(triangle.method.by, triangle.method.year)} `,
      out(triangle.method.name, triangle.method.url),
    ),
    ...(triangle.used_ai ? [el("p", {}, el("small", {}, w.made))] : []),
  ];
}
