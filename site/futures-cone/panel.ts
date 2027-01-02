import { el, out } from "../shared/dom";
import { describe, known, mark, signals } from "../shared/evidence";
import type { Guide } from "../shared/guide";
import { ways } from "../shared/ways";
import type { Lang } from "../shared/lang";
import { cone, type Future, type Zone } from "./data";
import { WORDS } from "./words";

const button = (label: string, act: () => void, kind = ""): HTMLElement =>
  el("button", { type: "button", class: kind, click: act }, label);

export interface Acts {
  want: () => void;
  after: () => void;
  next: () => void;
  back: () => void;
}

/** Where it stands, and the way back to the sea. */
const head = (label: string, lang: Lang, acts: Acts): HTMLElement =>
  ways(el("p", { class: "zone" }, label), {
    icon: "close",
    name: WORDS[lang].back,
    act: acts.back,
  });

/** The mark that says whose words these are: a solid edge or a broken one. */
const whose = (f: Future, lang: Lang): HTMLElement =>
  el(
    "p",
    { class: f.prediction ? "whose known" : "whose" },
    f.prediction ? WORDS[lang].known : WORDS[lang].ours,
  );

/** What Taylor left outside his cone, with the drawing itself and a source for what came after. */
export const story = (lang: Lang): HTMLElement =>
  el(
    "p",
    { class: "story" },
    `${WORDS[lang].story} `,
    el(
      "span",
      {},
      out(
        WORDS[lang].drawing,
        "https://archive.org/details/DTIC_ADA231618/page/n19/mode/1up",
      ),
      " ",
      out(
        WORDS[lang].ended,
        "https://history.state.gov/milestones/1989-1992/collapse-soviet-union",
      ),
    ),
  );

const reason = (f: Future, lang: Lang): HTMLElement =>
  el(
    "p",
    { class: "why" },
    el("b", {}, f.prediction ? WORDS[lang].why : WORDS[lang].change),
    ` ${f.because[lang]}`,
  );

export function futurePanel(
  f: Future,
  lang: Lang,
  wanted: boolean,
  acts: Acts,
): Node[] {
  const w = WORDS[lang];
  return [
    head(w.zones[f.zone], lang, acts),
    mark(!f.prediction, lang),
    el("h2", { tabindex: "-1" }, f.short[lang]),
    el("p", { class: "why" }, describe(f.prediction, lang, f.says, f.because)),
    el(
      "div",
      { class: "acts" },
      f.prediction && signals(f.prediction, lang),
      wanted && el("p", { class: "wanted", role: "status" }, w.wanted),
      wanted
        ? button(w.after, acts.after, "main")
        : button(w.want, acts.want, "main"),
      button(w.next, acts.next),
    ),
  ].filter((x): x is HTMLElement => Boolean(x));
}

/** The last word is a question, because which future is good isn't ours to say. */
export function askPanel(f: Future, lang: Lang, acts: Acts): Node[] {
  const w = WORDS[lang];
  return [
    head(w.yours, lang, acts),
    el("p", {}, w.chose),
    el(
      "blockquote",
      { class: f.prediction ? "whose known" : "whose" },
      f.says[lang],
    ),
    el("h2", { tabindex: "-1" }, w.ask[f.zone]),
    el("p", { class: "stands" }, w.oursToSay),
    el("div", { class: "acts" }, button(w.another, acts.back, "main")),
  ];
}

/** A spot of light, as strong as the light over such a future. */
const spot = (kind: string): HTMLElement => el("i", { class: `spot ${kind}` });
/** What the guide says here. */
export function explain(lang: Lang): Guide {
  const w = WORDS[lang];
  return {
    steps: w.steps,
    keys: [
      [spot("bright"), w.bright],
      [spot("dim"), w.dim],
    ],
    method: [
      [w.chance],
      [
        `${w.method(cone.method.by, cone.method.year)} ${w.changed} `,
        out(cone.method.name, cone.method.url),
      ],
      [el("b", {}, w.storyTitle)],
      [story(lang)],
    ],
    usedAi: cone.used_ai,
  };
}

/** Everything at once, for a screen reader, for paper, or for whoever would rather read. */
export function asText(lang: Lang, lost: "" | "view" | "picture"): Node[] {
  const w = WORDS[lang];
  const part = (zone: Zone, ...about: string[]): HTMLElement =>
    el(
      "section",
      {},
      el("h3", {}, w.zones[zone]),
      ...about.map((x) => el("p", {}, x)),
      ...cone.futures
        .filter((f) => f.zone === zone)
        .map((f) =>
          el(
            "article",
            {},
            el("h4", {}, f.short[lang]),
            el("p", { class: "says" }, f.says[lang]),
            reason(f, lang),
            f.prediction ? known(f.prediction, lang) : whose(f, lang),
          ),
        ),
    );
  return [
    ...(lost
      ? [el("p", { class: "note" }, lost === "view" ? w.noView : w.noPicture)]
      : []),
    el("h2", {}, cone.question[lang]),
    el("p", {}, `${w.legend} ${w.chance} ${w.about}`),
    part("light", w.nearer),
    part("edge", w.edgeAbout),
    part("dark", w.darkAbout, w.dark),
    el("section", {}, el("h3", {}, w.storyTitle), story(lang)),
    el(
      "section",
      {},
      el("h3", {}, w.yours),
      el("p", {}, w.wantText),
      el(
        "ul",
        {},
        ...(["light", "edge", "dark"] as const).map((z) =>
          el("li", {}, w.ask[z]),
        ),
      ),
      el("p", {}, w.oursToSay),
    ),
    el(
      "p",
      { class: "method" },
      `${w.method(cone.method.by, cone.method.year)} ${w.changed} ${w.history} `,
      out(cone.method.name, cone.method.url),
    ),
    ...(cone.used_ai ? [el("p", {}, el("small", {}, w.made))] : []),
  ];
}
