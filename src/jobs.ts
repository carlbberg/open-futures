import { answers, mark, standing } from "./checks.js";
import { isFact } from "./level.js";
import type { Result } from "./quotes.js";
import { cited, PARTS, type Records, type Signal } from "./records.js";
import { release } from "./release.js";

export const KINDS = ["check", "repair", "search"] as const;
export interface Job {
  id: string;
  kind: (typeof KINDS)[number];
  what: string;
  /** Checks only. */
  signals?: string[];
  /** The job whose branch the work goes to, when it isn't a new branch. */
  onto?: string;
}
/** Work that somebody pushed and that isn't in draft yet. */
export interface OpenWork {
  job: string;
  signals: Signal[];
  /** The new or changed signals that still need checks. */
  unchecked: string[];
  /** It is ready, and a person has to decide or read. */
  waits: boolean;
}
/** What the last visit to a page gave, and the last day that it was fine. */
export type Links = Record<
  string,
  { url: string; result: Result; last_fine: string | null }
>;

/** Nobody searches for the same thing again before this many days. */
const REST = 90;
/** Signals in one round of checks. */
const ROUND = 10;
/** With more than this many decisions waiting for a person, nobody searches for more. */
const FULL = 20;
const DAY = 86_400_000;

/** The Monday of a week. The open search of a week carries its date. */
export function monday(today: string): string {
  const d = new Date(`${today}T00:00:00Z`);
  return new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * DAY)
    .toISOString()
    .slice(0, 10);
}

/** Adds the answers that wait on other branches, so nobody repeats them. */
function pool(r: Records, open: OpenWork[]): Signal[] {
  return r.signals
    .filter((s) => s.status !== "withdrawn")
    .map((s) => {
      const said = open.flatMap((o) =>
        o.signals
          .filter((x) => x.id === s.id && mark(x) === mark(s))
          .flatMap(answers),
      );
      return said.length === 0
        ? s
        : { ...s, ai_checks: [...said, ...(s.ai_checks ?? [])] };
    });
}

/** Signals that still need this company's answer. */
const wants = (s: Signal, company: string): boolean =>
  ["nobody", "one AI", "disputed"].includes(standing(s)) &&
  !answers(s).some((a) => a.company === company);

/**
 * What needs doing, the most useful first. It is worked out from the records each time, so
 * there is no list to keep. A company gets only the checks that it hasn't done.
 */
export function jobs(
  r: Records,
  at: {
    today: string;
    company: string;
    links: Links;
    scans: string[];
    open: OpenWork[];
  },
): Job[] {
  const live = pool(r, at.open);
  const inTrends = new Set(
    r.trends.flatMap((t) => cited(PARTS.flatMap((p) => t.text[p]).join(" "))),
  );
  const trendClaims = new Set(
    r.trends.flatMap((t) => t.claims.map((c) => c.id)),
  );

  // New signals first: other work waits for them.
  const fresh = at.open.flatMap((o): Job[] => {
    const signals = o.signals
      .filter((s) => o.unchecked.includes(s.id) && wants(s, at.company))
      .map((s) => s.id);
    if (signals.length === 0) return [];
    return [
      {
        id: `check-${o.job}-${at.company}`,
        kind: "check",
        what: `Check ${String(signals.length)} new, from job/${o.job}`,
        signals,
        onto: o.job,
      },
    ];
  });
  const old = live
    .filter((s) => wants(s, at.company))
    .map((s) => ({
      s,
      rank:
        (standing(s) === "disputed" ? 8 : 0) +
        (inTrends.has(s.id) ? 4 : 0) +
        (isFact(s.type) ? 2 : 0) +
        (standing(s) === "one AI" ? 1 : 0),
    }))
    .sort((a, b) => b.rank - a.rank || a.s.id.localeCompare(b.s.id))
    .slice(0, ROUND)
    .map(({ s }) => s.id);
  // One round a day has one name, so two runs of the same company can't both do it.
  const round: Job[] =
    old.length === 0
      ? []
      : [
          {
            id: `check-${at.today}-${at.company}`,
            kind: "check",
            what: `Check ${String(old.length)} that are already in draft`,
            signals: old,
          },
        ];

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
  const full = at.open.filter((o) => o.waits).length > FULL;
  return [...fresh, ...round, ...broken, ...(full ? [] : [...open, ...pairs])];
}
