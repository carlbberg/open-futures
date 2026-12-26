import type { Records } from "./records.js";
import { evidenceFor } from "./records.js";
import { verdict } from "./strength.js";

/** Goes up by one when something is removed, renamed or changes meaning. See docs/release-file.md. */
export const FORMAT = 1;

/** The newest day any record was looked at. Used as "today", so two builds are the same. */
export const asOf = (r: Records): string =>
  [
    ...r.signals.map((s) => s.opened_on),
    ...r.claims.map((c) => c.last_checked),
    ...r.measurements.map((m) => m.fetched_on),
  ]
    .sort()
    .at(-1) ?? "1970-01-01";

export function release(r: Records, today = asOf(r)) {
  const signals = r.signals.filter((s) => s.status !== "withdrawn");
  const checked = signals.filter((s) => s.checked_by !== null).length;
  return {
    format: FORMAT,
    as_of: today,
    draft: checked < signals.length,
    notice:
      checked < signals.length
        ? "Draft. Not every signal has been checked by a person."
        : "Every signal has been checked by a person.",
    licence: "CC BY 4.0 for our own text. Sources keep their own terms.",
    credit: "Open Futures, https://github.com/carlbberg/open-futures",
    counts: {
      claims: r.claims.length,
      signals: signals.length,
      checked_by_a_person: checked,
      unlinked: signals.filter((s) => s.claims.length === 0).length,
    },
    claims: r.claims.map((c) => ({
      ...c,
      ...verdict(
        evidenceFor(c.id, r.signals),
        { world: c.world, lastChecked: c.last_checked },
        today,
      ),
      signals: signals
        .filter((s) => s.claims.some((l) => l.id === c.id))
        .map((s) => s.id),
    })),
    signals,
    sources: r.sources,
    measurements: r.measurements,
  };
}
