import { answers, standing } from "./checks.js";
import { isFact } from "./level.js";
import type { Result } from "./quotes.js";
import { cited, PARTS, type Records } from "./records.js";
import { release } from "./release.js";

export const KINDS = ["check", "repair", "search"] as const;
export interface Job {
  id: string;
  kind: (typeof KINDS)[number];
  what: string;
}
/** What the last visit to a page gave, and the last day that it was fine. */
export type Links = Record<
  string,
  { url: string; result: Result; last_fine: string | null }
>;

/** Nobody searches for the same thing again before this many days. */
const REST = 90;
const DAY = 86_400_000;

/** The Monday of a week. The open search of a week carries its date. */
export function monday(today: string): string {
  const d = new Date(`${today}T00:00:00Z`);
  return new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * DAY)
    .toISOString()
    .slice(0, 10);
}

/**
 * What needs doing, the most useful first. It is worked out from the records each time, so
 * there is no list to keep. A company gets only the checks that it hasn't done.
 */
export function jobs(
  r: Records,
  at: { today: string; company: string; links: Links; scans: string[] },
): Job[] {
  const live = r.signals.filter((s) => s.status !== "withdrawn");
  const inTrends = new Set(
    r.trends.flatMap((t) => cited(PARTS.flatMap((p) => t.text[p]).join(" "))),
  );
  const trendClaims = new Set(
    r.trends.flatMap((t) => t.claims.map((c) => c.id)),
  );

  const checks = live
    .filter((s) => ["nobody", "one AI", "disputed"].includes(standing(s)))
    .filter((s) => !answers(s).some((a) => a.company === at.company))
    .map((s) => ({
      s,
      rank:
        (standing(s) === "disputed" ? 8 : 0) +
        (inTrends.has(s.id) ? 4 : 0) +
        (isFact(s.type) ? 2 : 0) +
        (standing(s) === "one AI" ? 1 : 0),
    }))
    .sort((a, b) => b.rank - a.rank || a.s.id.localeCompare(b.s.id))
    .map(({ s }): Job => ({
      id: `check-${s.id}-${at.company}`,
      kind: "check",
      what: `Open the page behind ${s.id} and say what it shows`,
    }));

  const broken = live
    .flatMap((s) => {
      const l = at.links[s.id];
      if (standing(s) === "rejected")
        return [{ s, rank: 3, why: "two AIs rejected it" }];
      if (!l || l.url !== s.url) return [];
      if (l.result === "quote not found")
        return [{ s, rank: 2, why: "the page no longer has the quote" }];
      if (l.result === "did not open")
        return l.last_fine === null
          ? [{ s, rank: 1, why: "no program has opened the page yet" }]
          : [{ s, rank: 0, why: `the page last opened on ${l.last_fine}` }];
      return [];
    })
    .sort((a, b) => b.rank - a.rank || a.s.id.localeCompare(b.s.id))
    .map(({ s, why }): Job => ({
      id: `repair-${s.id}`,
      kind: "repair",
      what: `Fix, replace or withdraw ${s.id}: ${why}`,
    }));

  const recent = (id: string, side: "for" | "against"): boolean =>
    (r.claims.find((c) => c.id === id)?.search_log ?? []).some(
      (l) =>
        l.looked_for === side &&
        l.searched !== false &&
        Date.parse(at.today) - Date.parse(l.on) < REST * DAY,
    );
  const claims = release(r)
    .claims.filter((c) => c.status !== "withdrawn")
    .sort(
      (a, b) =>
        Number(trendClaims.has(b.id)) - Number(trendClaims.has(a.id)) ||
        a.missing.length - b.missing.length ||
        a.id.localeCompare(b.id),
    );
  const against = claims
    .filter((c) => !recent(c.id, "against"))
    .map((c): Job => ({
      id: `against-${c.id}`,
      kind: "search",
      what: `Look for facts against "${c.statement.en}"`,
    }));
  const gaps = claims
    .filter((c) => c.level !== "likely" && !recent(c.id, "for"))
    .map((c): Job => ({
      id: `gap-${c.id}`,
      kind: "search",
      what: `Look for facts about "${c.statement.en}" It needs ${c.missing.join(", ")}`,
    }));
  const week = monday(at.today);
  const open: Job[] = at.scans.includes(week)
    ? []
    : [
        {
          id: `open-${week}`,
          kind: "search",
          what: `Look for news that fits no claim, and write scans/${week}.md`,
        },
      ];
  // One of each in turn, so evidence against gets as many searches as evidence for.
  const pairs = Array.from(
    { length: Math.max(against.length, gaps.length) },
    (_, i) => [...against.slice(i, i + 1), ...gaps.slice(i, i + 1)],
  ).flat();
  return [...checks, ...broken, ...open, ...pairs];
}
