import { el, out } from "./dom";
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
      ? "We haven't found a fact for or against it yet."
      : `Independent facts for it: ${yes}. Against it: ${no}.`,
  seen: "What two AIs or a person have checked",
  fact: "Fact",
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
  all: "See all the evidence",
  level: "Level",
  contested: "there are facts against it",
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
      ? "Ainda não achamos um fato a favor nem contra."
      : `Fatos independentes a favor: ${yes}. Contra: ${no}.`,
  seen: "O que duas IAs ou uma pessoa já checaram",
  fact: "Fato",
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
  all: "Ver todas as evidências (em inglês)",
  level: "Nível",
  contested: "há fatos contra",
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

/** What the records say. A fact, a quote and our own words never look the same. */
export function known(p: About, lang: Lang, named = true): HTMLElement {
  const w = SAYS[lang];
  return el(
    "section",
    { class: "known" },
    named && el("p", { class: "kind" }, w.known),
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
    out(w.all, p.page),
  );
}
