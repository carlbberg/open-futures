import type { release } from "../release.js";

/** What every lens shares: how an edition starts, and what the records add to it. */
export type Release = ReturnType<typeof release>;
export type Prediction = Release["predictions"][number];

export interface Words {
  en: string;
  "pt-BR": string;
}
export const LANGS = ["en", "pt-BR"] as const;

/** What we wrote in one month. It points to predictions, and never copies what they say. */
export interface Edition {
  id: string;
  lens: string;
  written_on: string;
  added_by: string;
  used_ai: boolean;
  approved_by: string | null;
  approved_on: string | null;
  /** Titles of signals and quotes in Brazilian Portuguese, by id. */
  titles: Record<string, string>;
  /** How each prediction stood when this was written. npm run lenses fills it in. */
  seen: Record<string, string>;
}
/** What every lens says about one prediction: the same title and the same summary. See lenses/cards.json. */
export interface Card {
  title: Words;
  summary: Words;
  /** The signals and quotes that the summary takes its facts from. */
  signals: string[];
}
/** The question, who made the method, and what the drawing was tested with. */
export interface Lens {
  id: string;
  question: Words;
  method: { name: string; by: string; year: number; url: string };
  /** A number next to a key such as "short" is the most characters that words under that key may have. */
  limits: { facts: number };
}
export interface Kept<E extends Edition = Edition, L extends Lens = Lens> {
  lens: L;
  /** From the oldest to the newest. */
  editions: E[];
  /** By the id of the prediction. All lenses share them. */
  cards?: Record<string, Card>;
}

export interface About {
  id: string;
  /** What a card says about it. Null while nobody has written it. */
  title: Words | null;
  summary: Words | null;
  level: Prediction["level"];
  contested: boolean;
  signals_for: number;
  signals_against: number;
  page: string;
  evidence: {
    shown: {
      id: string;
      kind: "fact" | "quote";
      effect: string;
      title: { en: string; "pt-BR": string | null };
      publisher: string;
      url: string;
      published: string;
    }[];
    checked: number;
    waiting: number;
  };
}
/** Today's records, as a lens may use them. */
export interface Records {
  /** What we know about a prediction. Null without an id, and for one that was withdrawn. */
  about: (id: string | undefined) => About | null;
  /** The prediction itself, for its words. Undefined if it was withdrawn. */
  live: (id: string | undefined) => Prediction | undefined;
}

/** What is different from one method to the next. One file in this folder for each. */
export interface Method<E extends Edition, L extends Lens, D extends object> {
  /** Every prediction that an edition rests on. */
  used: (e: E) => string[];
  /** What is wrong with an edition, beyond what every lens checks. A prediction that moved later is no mistake. */
  problems: (e: E, lens: L, r: Release) => string[];
  /** What the drawing reads, without the predictions that were withdrawn and all that rests on them. */
  draw: (e: E, records: Records, lens: L) => D;
  /** What to look at after a withdrawal, when too little is left. */
  thin: (d: D, lens: L) => string[];
  /** One sentence for the page: how to read this lens. */
  note: string;
  /** The sections of the page, in Markdown. All text goes through text() or bold(). */
  page: (d: D) => string[];
}
/** The same, for a list of methods with different editions. */
export type AnyMethod = Method<Edition, Lens, object>;

export type Range = [number, number];
export const within = (n: number, [min, max]: Range): boolean =>
  n >= min && n <= max;
export const span = ([min, max]: Range): string =>
  min === max ? String(min) : `${String(min)} to ${String(max)}`;
