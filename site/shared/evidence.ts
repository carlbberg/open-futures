import "./card.css";
import { el, out } from "./dom";
import { icon } from "./options";
import type { Lang, Words } from "./lang";

export interface Shown {
  id: string;
  kind: string;
  effect: string;
  title: { en: string; "pt-BR": string | null };
  publisher: string;
  url: string;
  published: string;
}
/** A prediction of Open Futures, as the records have it today. */
export interface About {
  id: string;
  /** The title and the summary are the same in every lens. See lenses/cards.json. */
  title: Words | null;
  summary: Words | null;
  level: string;
  contested: boolean;
  signals_for: number;
  signals_against: number;
  page: string;
  evidence: { shown: Shown[]; checked: number; waiting: number };
}
/** How the data of every lens starts. Each drawing adds its own part. */
export interface Head {
  format: number;
  edition: string;
  as_of: string;
  question: Words;
  method: { name: string; by: string; year: number; url: string };
  draft: boolean;
  used_ai: boolean;
  approved_by: string | null;
}
/** Stops a drawing that is older than the data. */
export function readable<T extends Head>(raw: unknown): T {
  const data = raw as T;
  if (data.format !== 1)
    throw new Error("This drawing can't read this version of the data.");
  return data;
}

const en = {
  levels: {
    "no signals yet": "no signals yet",
    speculative: "speculative",
    "early signs": "early signs",
    plausible: "plausible",
    likely: "likely",
  } as Record<string, string>,
  counts: (yes: number, no: number) =>
    yes + no === 0
      ? "We haven't found a signal for or against it yet."
      : `Independent signals for it: ${yes}. Against it: ${no}.`,
  seen: "What two AIs or a person have checked",
  fact: "Signal",
  quote: "Someone's view",
  effects: {
    supports: "points to it",
    weakens: "points against it",
    expects: "expects it to happen",
    context: "background only",
  } as Record<string, string>,
  /** The numbers above count these records too, so the reader has to know. */
  waiting: (n: number, counted: boolean) =>
    (n === 1
      ? "1 record still waits for a full check."
      : `${n} records still wait for a full check.`) +
    (counted ? " The numbers above may include them." : ""),
  none: "None of it has been checked by two AIs or a person yet.",
  all: "See all the evidence on GitHub",
  signals: "See the signals on GitHub",
  /** The guide of every lens says these. See guide.ts. */
  guide: "How to read",
  shut: "Close",
  solid: "A prediction from our records",
  broken: "Imagined by us",
  sure: "Nothing here is certain.",
  behind: "About the method",
  privacy: "Privacy",
  /** Whose words a card holds, in one or two words next to its line. */
  brief: { known: "Prediction", ours: "Imagined" },
  lines:
    "Solid line: a prediction from our records. Broken line: imagined by us. Nothing here is certain.",
  signal: "A signal is something that already happened or was measured.",
  level: "Level",
  contested: "there are signals against it",
  of: "of",
  inEnglish: "",
  known: "A prediction from the Open Futures records",
  ours: "Imagined by us. It isn't a prediction from the records.",
  why: "Why we think so:",
  made: "Made by people and AI, with several rounds of review.",
  draft: "Draft",
  lenses: "Open Futures, all lenses",
  other: "Português",
};
const pt: typeof en = {
  levels: {
    "no signals yet": "nenhum sinal ainda",
    speculative: "especulativo",
    "early signs": "primeiros sinais",
    plausible: "plausível",
    likely: "provável",
  },
  counts: (yes, no) =>
    yes + no === 0
      ? "Ainda não achamos um sinal a favor nem contra."
      : `Sinais independentes a favor: ${yes}. Contra: ${no}.`,
  seen: "O que duas IAs ou uma pessoa já checaram",
  fact: "Sinal",
  quote: "Opinião de alguém",
  effects: {
    supports: "aponta para isso",
    weakens: "aponta contra",
    expects: "espera que aconteça",
    context: "só contexto",
  },
  waiting: (n, counted) =>
    (n === 1
      ? "1 registro ainda espera a checagem completa."
      : `${n} registros ainda esperam a checagem completa.`) +
    (counted ? " Os números acima podem incluir esses registros." : ""),
  none: "Nada disso foi checado por duas IAs ou por uma pessoa ainda.",
  all: "Ver todas as evidências no GitHub (em inglês)",
  signals: "Ver os sinais no GitHub (em inglês)",
  guide: "Como ler",
  shut: "Fechar",
  solid: "Uma previsão dos nossos registros",
  broken: "Imaginado por nós",
  sure: "Nada aqui é certo.",
  behind: "Sobre o método",
  privacy: "Privacidade (em inglês)",
  brief: { known: "Previsão", ours: "Imaginado" },
  lines:
    "Linha cheia: previsão dos nossos registros. Linha tracejada: imaginado por nós. Nada aqui é certo.",
  signal: "Um sinal é algo que já aconteceu ou que alguém mediu.",
  level: "Nível",
  contested: "há sinais contra",
  of: "de",
  inEnglish: "em inglês",
  known: "Uma previsão dos registros do Open Futures",
  ours: "Imaginado por nós. Não é uma previsão dos registros.",
  why: "Por que pensamos assim:",
  made: "Feito por pessoas e IA, com várias rodadas de revisão.",
  draft: "Rascunho",
  lenses: "Open Futures, todas as lentes",
  other: "English",
};
/** The words that every lens uses for the same thing, so that nobody has to learn them twice. */
export const SAYS: Record<Lang, typeof en> = { en, "pt-BR": pt };

/**
 * Whose words these are, for a card: a solid line for a prediction from the records, a broken one for what we
 * imagined. One or two words say it next to the line, and a screen reader hears the whole sentence.
 */
export const mark = (
  ours: boolean,
  lang: Lang,
  say = ours ? SAYS[lang].ours : SAYS[lang].known,
  brief = SAYS[lang].brief[ours ? "ours" : "known"],
): HTMLElement =>
  el(
    "div",
    { class: ours ? "whose-line ours-line" : "whose-line" },
    el("i", {}),
    el("span", { "aria-hidden": "true" }, brief),
    el("span", { class: "told" }, say),
  );
/** A link that leaves the lens. It shows that before somebody follows it, and GitHub has its own mark. */
export const leave = (label: string, url: string): HTMLElement => {
  const a = out(label, url);
  if (!a.matches("a")) return a;
  a.classList.add("leads-out");
  if (new URL(url).hostname === "github.com") a.prepend(icon("github"));
  a.append(icon("out"));
  return a;
};
/** The one link of a card. The page behind it has the level, the counts and every source. */
export const signals = (p: About, lang: Lang): HTMLElement =>
  el("p", { class: "signals" }, leave(SAYS[lang].signals, p.page));
/** What a card says under its title: the shared summary of a prediction, or our own sentences. */
export const describe = (
  p: About | null,
  lang: Lang,
  ...own: (Words | null | undefined)[]
): string =>
  p?.summary?.[lang] ??
  own
    .filter((x): x is Words => Boolean(x))
    .map((x) => x[lang])
    .join(" ");

/** Everything that the records say, for the text view. A fact, a quote and our own words never look the same. */
export function known(p: About, lang: Lang, named = true): HTMLElement {
  const w = SAYS[lang];
  return el(
    "section",
    { class: "known" },
    named && el("p", { class: "kind" }, w.known),
    p.summary && el("p", {}, p.summary[lang]),
    el(
      "p",
      {},
      `${w.level}: `,
      el("strong", {}, w.levels[p.level] ?? p.level),
      p.contested && ` (${w.contested})`,
      `. ${w.counts(p.signals_for, p.signals_against)}`,
    ),
    p.evidence.shown.length === 0
      ? p.evidence.waiting > 0 && el("p", {}, w.none)
      : el(
          "details",
          {},
          el(
            "summary",
            {},
            `${w.seen} (${p.evidence.shown.length < p.evidence.checked ? `${String(p.evidence.shown.length)} ${w.of} ` : ""}${String(p.evidence.checked)})`,
          ),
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
    p.evidence.waiting > 0 &&
      el(
        "p",
        {},
        w.waiting(p.evidence.waiting, p.signals_for + p.signals_against > 0),
      ),
    leave(w.all, p.page),
  );
}
