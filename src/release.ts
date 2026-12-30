import { standing } from "./checks.js";
import { rate } from "./level.js";
import {
  checkable,
  predicting,
  type Prediction,
  type Records,
  type Relation,
  type Signal,
} from "./records.js";

/** Goes up by one when something is removed, renamed or changes meaning. See docs/release-file.md. */
export const FORMAT = 4;

/** The newest day any record was looked at. Used as "today", so two builds are the same. */
export const asOf = (r: Records): string =>
  [
    ...checkable(r).map((s) => s.opened_on),
    ...r.predictions.map((c) => c.last_checked),
    ...r.trends.map((t) => t.last_checked),
  ]
    .sort()
    .at(-1) ?? "1970-01-01";

/** How a relation reads from the other end. */
const OTHER_WAY = {
  part_of: "includes",
  leads_to: "follows_from",
  works_against: "held_back_by",
  contradicts: "contradicts",
  related: "related",
} as const;

export interface Link {
  type: Relation["type"] | "includes" | "follows_from" | "held_back_by";
  prediction: string;
  why: string;
}

/** Every relation of one prediction, whichever file it was written in. */
export const linksOf = (id: string, predictions: Prediction[]): Link[] => [
  ...predictions.flatMap((c) => (c.id === id ? c.relations : [])),
  ...predictions.flatMap((c) =>
    c.relations
      .filter((l) => l.prediction === id)
      .map((l) => ({ type: OTHER_WAY[l.type], prediction: c.id, why: l.why })),
  ),
];

const yearsOf = (s: Signal): number =>
  s.data_from && s.data_until
    ? Number(s.data_until.slice(0, 4)) - Number(s.data_from.slice(0, 4))
    : 0;

const live = (items: Signal[]): Signal[] =>
  items.filter((s) => s.status !== "withdrawn");

/** The first and the last year that the sources give for the change, or null when none gives one. */
function commonBy(quotes: Signal[]): { from: number; to: number } | null {
  const years = quotes.flatMap((q) => q.by ?? []);
  return years.length === 0
    ? null
    : { from: Math.min(...years), to: Math.max(...years) };
}

/** What the facts say about one of them. A quote never counts for a level. */
function judged(c: Prediction, r: Records) {
  const linked = (items: Signal[]) =>
    live(items).flatMap((s) =>
      s.predictions
        .filter((l) => l.id === c.id)
        .map((l) => ({
          id: s.id,
          type: s.type,
          effect: l.effect,
          origin: s.origin_id,
          places: s.places,
          years: yearsOf(s),
        })),
    );
  const signals = linked(r.signals);
  const quotes = linked(r.quotes);
  return {
    ...c,
    ...rate({
      signals,
      lookedAgainst: c.search_log.some((l) => l.looked_for === "against"),
      forecasts: quotes
        .filter((s) => s.type === "forecast" && s.effect === "expects")
        .map((s) => s.origin),
      approved: c.approved_by !== null,
    }),
    signals: signals.map((s) => s.id),
    quotes: quotes.map((s) => s.id),
    /** When it could be common, as the sources that predict it say. */
    common_by: commonBy(predicting(r, c.id)),
    relations: linksOf(c.id, r.predictions),
  };
}

/**
 * Adds up the facts behind the predictions of each trend. Every study or event counts
 * once, also when several of them use it. Nothing here goes back into a prediction.
 */
function trendsOf(r: Records) {
  const facts = live(r.signals);
  return r.trends.map((t) => {
    const mine = new Set(t.predictions.map((c) => c.id));
    const origins = (effect: string): number =>
      new Set(
        facts
          .filter((s) =>
            s.predictions.some((l) => l.effect === effect && mine.has(l.id)),
          )
          .map((s) => s.origin_id),
      ).size;
    return {
      ...t,
      facts_for: origins("supports"),
      facts_against: origins("weakens"),
    };
  });
}

/** Two predictions that can't both be true can't both be likely. */
export function clashes(
  predictions: { id: string; level: string; relations: Link[] }[],
): string[] {
  const likely = new Set(
    predictions.filter((c) => c.level === "likely").map((c) => c.id),
  );
  return predictions
    .filter((c) => likely.has(c.id))
    .flatMap((c) =>
      c.relations
        .filter((l) => l.type === "contradicts" && likely.has(l.prediction))
        .map((l) => `${c.id} and ${l.prediction} contradict each other`),
    );
}

/** What was checked, and by whom. */
const withCheck = (items: Signal[]) =>
  live(items).map((s) => ({ ...s, checked: standing(s) }));

export function release(r: Records, today = asOf(r)) {
  const signals = withCheck(r.signals);
  const quotes = withCheck(r.quotes);
  const all = [...signals, ...quotes];
  const checked = all.filter((s) => s.checked_by !== null).length;
  const predictions = r.predictions.map((c) => judged(c, r));
  const wrong = clashes(predictions);
  if (wrong.length > 0) throw new Error(wrong.join("\n"));
  const draft = checked < all.length;
  const unlinked = (items: Signal[]): number =>
    items.filter((s) => s.predictions.length === 0).length;
  return {
    format: FORMAT,
    as_of: today,
    draft,
    notice: draft
      ? "Draft. Not every record has been checked by a person."
      : "Every signal and quote has been checked by a person.",
    licence: "CC BY 4.0 for our own text. Sources keep their own terms.",
    credit: "Open Futures, https://github.com/carlbberg/open-futures",
    counts: {
      predictions: predictions.filter((c) => c.status !== "withdrawn").length,
      trends: r.trends.length,
      signals: signals.length,
      quotes: quotes.length,
      checked_by_a_person: checked,
      checked_by_two_ais: all.filter((s) => s.checked === "two AIs").length,
      unlinked_signals: unlinked(signals),
      unlinked_quotes: unlinked(quotes),
    },
    trends: trendsOf(r),
    predictions,
    signals,
    quotes,
    sources: r.sources,
  };
}
