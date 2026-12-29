import { standing } from "./checks.js";
import { isFact, rate } from "./level.js";
import type { Claim, Records, Relation, Signal } from "./records.js";

/** Goes up by one when something is removed, renamed or changes meaning. See docs/release-file.md. */
export const FORMAT = 3;

/** The newest day any record was looked at. Used as "today", so two builds are the same. */
export const asOf = (r: Records): string =>
  [
    ...r.signals.map((s) => s.opened_on),
    ...r.claims.map((c) => c.last_checked),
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
  claim: string;
  why: string;
}

/** Every relation of one claim, whichever file it was written in. */
export const linksOf = (id: string, claims: Claim[]): Link[] => [
  ...claims.flatMap((c) => (c.id === id ? c.relations : [])),
  ...claims.flatMap((c) =>
    c.relations
      .filter((l) => l.claim === id)
      .map((l) => ({ type: OTHER_WAY[l.type], claim: c.id, why: l.why })),
  ),
];

const yearsOf = (s: Signal): number =>
  s.data_from && s.data_until
    ? Number(s.data_until.slice(0, 4)) - Number(s.data_from.slice(0, 4))
    : 0;

function claimsOf(r: Records) {
  const signals = r.signals.filter((s) => s.status !== "withdrawn");
  return r.claims.map((c) => {
    const linked = signals.flatMap((s) =>
      s.claims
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
    const facts = linked.filter((s) => isFact(s.type));
    const views = linked.filter((s) => !isFact(s.type));
    return {
      ...c,
      ...rate({
        signals: facts,
        lookedAgainst: c.search_log.some((l) => l.looked_for === "against"),
        forecasts: views
          .filter((s) => s.type === "forecast" && s.effect === "expects")
          .map((s) => s.origin),
        approved: c.approved_by !== null,
      }),
      started_from: views.length > 0 ? "sources" : "an idea",
      facts: facts.map((s) => s.id),
      views: views.map((s) => s.id),
      relations: linksOf(c.id, r.claims),
    };
  });
}

/**
 * Adds up the facts behind the claims of each trend. Every study or event counts once,
 * also when several claims use it. Nothing here goes back into a claim.
 */
function trendsOf(r: Records) {
  const facts = r.signals.filter(
    (s) => s.status !== "withdrawn" && isFact(s.type),
  );
  return r.trends.map((t) => {
    const mine = new Set(t.claims.map((c) => c.id));
    const origins = (effect: string): number =>
      new Set(
        facts
          .filter((s) =>
            s.claims.some((l) => l.effect === effect && mine.has(l.id)),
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

/** Two claims that can't both be true can't both be likely. */
export function clashes(
  claims: { id: string; level: string; relations: Link[] }[],
): string[] {
  const likely = new Set(
    claims.filter((c) => c.level === "likely").map((c) => c.id),
  );
  return claims
    .filter((c) => likely.has(c.id))
    .flatMap((c) =>
      c.relations
        .filter((l) => l.type === "contradicts" && likely.has(l.claim))
        .map((l) => `${c.id} and ${l.claim} contradict each other`),
    );
}

export function release(r: Records, today = asOf(r)) {
  const signals = r.signals
    .filter((s) => s.status !== "withdrawn")
    .map((s) => ({ ...s, checked: standing(s) }));
  const checked = signals.filter((s) => s.checked_by !== null).length;
  const facts = signals.filter((s) => isFact(s.type)).length;
  const claims = claimsOf(r);
  const wrong = clashes(claims);
  if (wrong.length > 0) throw new Error(wrong.join("\n"));
  const draft = checked < signals.length;
  return {
    format: FORMAT,
    as_of: today,
    draft,
    notice: draft
      ? "Draft. Not every record has been checked by a person."
      : "Every signal has been checked by a person.",
    licence: "CC BY 4.0 for our own text. Sources keep their own terms.",
    credit: "Open Futures, https://github.com/carlbberg/open-futures",
    counts: {
      claims: claims.length,
      trends: r.trends.length,
      claims_from_an_idea: claims.filter((c) => c.started_from === "an idea")
        .length,
      signals: signals.length,
      facts,
      views: signals.length - facts,
      signals_checked_by_a_person: checked,
      signals_checked_by_two_ais: signals.filter((s) => s.checked === "two AIs")
        .length,
      unlinked_signals: signals.filter((s) => s.claims.length === 0).length,
    },
    trends: trendsOf(r),
    claims,
    signals,
    sources: r.sources,
  };
}
