import { createHash } from "node:crypto";
import type { Effect } from "./level.js";
import type { Signal } from "./records.js";

/** One AI's look at a signal. It says what the page shows before it sees our summary. */
export interface AiCheck {
  /** The signal and the company, which is also the name of its file. */
  id: string;
  signal: string;
  ai: string;
  company: string;
  on: string;
  /** What was checked. When the signal changes, this no longer matches and the check ends. */
  of: string;
  shows: string;
  /** The predictions it chose by itself, from the whole list. */
  predictions: { id: string; effect: Effect }[];
  agrees: boolean;
  why: string;
}

/** A short code for everything in a signal that a check covers. */
export const mark = (s: Signal): string =>
  createHash("sha256")
    .update(
      JSON.stringify([
        ...[s.title, s.summary, s.url, s.quote, s.type, s.source],
        ...[s.published, s.data_from, s.data_until, s.by, s.places],
        ...[s.origin_id, s.predictions.map((c) => [c.id, c.effect, c.why])],
      ]),
    )
    .digest("hex")
    .slice(0, 12);

/** A company doesn't check what it published itself. */
export const about = (s: Signal, company: string): boolean =>
  s.source === company || s.source.startsWith(`${company}-`);

/** The newest answer of each company about the signal as it is now. */
export function answers(s: Signal): AiCheck[] {
  const now = (s.ai_checks ?? []).filter(
    (c) => c.of === mark(s) && !about(s, c.company),
  );
  return [...new Map(now.map((c) => [c.company, c])).values()];
}

export type Standing =
  "a person" | "two AIs" | "disputed" | "rejected" | "one AI" | "nobody";

/**
 * Who stands behind a signal. Two AIs count only when they come from different companies.
 * A third one decides when the first two disagree.
 */
export function standing(s: Signal): Standing {
  if (s.checked_by !== null) return "a person";
  const all = answers(s);
  const yes = all.filter((c) => c.agrees).length;
  const no = all.length - yes;
  if (yes >= 2 && yes > no) return "two AIs";
  if (no >= 2) return no > yes ? "rejected" : "disputed";
  if (no === 1) return "disputed";
  return yes === 1 ? "one AI" : "nobody";
}

/** The same in plain words. */
export const status = (s: Signal): string => {
  const is = standing(s);
  if (is === "nobody") return "not checked yet";
  return is === "disputed" || is === "rejected" ? is : `checked by ${is}`;
};

/** What makes a summary hard to read. The skills ask for the same. */
export function hard(summary: string): string[] {
  // Only a new sentence starts with a capital, a digit or a quote after a full stop.
  const parts = summary.split(/(?<=[.!?]["'”’]?)\s+(?=["'“‘]?[A-Z0-9])/);
  const long = parts.filter((p) => p.trim().split(/\s+/).length > 18);
  return [
    ...(parts.length > 3
      ? [`It has ${String(parts.length)} sentences. The most is 3`]
      : []),
    ...long.map((p) => `More than 18 words: "${p}"`),
  ];
}

/** The terminal reads "$600" as a variable, and leaves "00". What is left looks like this. */
export function lost(text: string): boolean {
  return /\S {2,}\S|(^|[\s(])0\d|(^|[\s(])[.,]\d/.test(text);
}

/** Strong enough to go in without a person looking at it. */
export const sound = (s: Signal): boolean =>
  ["a person", "two AIs"].includes(standing(s));
