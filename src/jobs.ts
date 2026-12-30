import { about, answers, mark, sound, standing } from "./checks.js";
import { type Improvement, type Lesson, ripe } from "./improve.js";
import { isFact } from "./level.js";
import type { Result } from "./quotes.js";
import {
  checkable,
  cited,
  futures,
  PARTS,
  type Records,
  type Signal,
} from "./records.js";
import { release } from "./release.js";
import { due, reviews } from "./review.js";
import type { Waiting, Week } from "./week.js";

export const KINDS = [
  "check",
  "repair",
  "write",
  "argue",
  "hour",
  "test",
  "improve",
  "review",
  "search",
] as const;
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
export interface OpenWork extends Waiting {
  /** The company that took the job. */
  by: string;
  /** Its signals and its quotes. */
  signals: Signal[];
  /** The new or changed ones that still need checks. */
  unchecked: string[];
  /** It is ready, and nobody has to see it. */
  alone: boolean;
  week: Week | null;
  improvement: Improvement | null;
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
/** With more than this many finished changes waiting to go in, nobody searches for more. */
const FULL = 20;
const DAY = 86_400_000;

/** The Monday of a week. The open search of a week carries its date. */
export function monday(today: string): string {
  const d = new Date(`${today}T00:00:00Z`);
  return new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * DAY)
    .toISOString()
    .slice(0, 10);
}

/** The Friday of a week. The page for the weekly hour carries its date. */
export const friday = (today: string): string =>
  new Date(Date.parse(`${monday(today)}T00:00:00Z`) + 4 * DAY)
    .toISOString()
    .slice(0, 10);

/** Adds the answers that wait on other branches, so nobody repeats them. */
function pool(r: Records, open: OpenWork[]): Signal[] {
  return checkable(r)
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

/** The name says nothing, so the AI that takes the exam doesn't know that it is one. */
const isExam = (job: string): boolean => job.startsWith("update-");

/** A round of checks on signals that are already in draft. */
const isRound = (job: string): boolean => job.startsWith("check-");

/** Signals that still need this company's answer. */
const wants = (s: Signal, company: string): boolean =>
  ["nobody", "one AI", "disputed"].includes(standing(s)) &&
  !about(s, company) &&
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
    /** Trends whose predictions moved since the text was last looked at. */
    stale: string[];
    /** The months that had an exam. */
    exams: string[];
    /** What went wrong and isn't solved. */
    lessons: Lesson[];
  },
): Job[] {
  const live = pool(r, at.open);
  const inTrends = new Set(
    r.trends.flatMap((t) => cited(PARTS.flatMap((p) => t.text[p]).join(" "))),
  );
  const trendPredictions = new Set(
    r.trends.flatMap((t) => t.predictions.map((c) => c.id)),
  );

  // New signals first: other work waits for them. A branch with only answers about old signals
  // comes after them, or each day's round would push the new ones back.
  const queue = [...at.open].sort(
    (a, b) => Number(isRound(a.job)) - Number(isRound(b.job)),
  );
  const fresh = queue.flatMap((o): Job[] => {
    // In an exam, one company answers it all, or the result says nothing about either.
    const began = isExam(o.job)
      ? o.signals.find(
          (s) => o.unchecked.includes(s.id) && standing(s) !== "nobody",
        )
      : undefined;
    if (began && !answers(began).some((a) => a.company === at.company))
      return [];
    const signals = o.signals
      .filter((s) => o.unchecked.includes(s.id) && wants(s, at.company))
      // And never the one that wrote it.
      .filter(
        (s) =>
          !isExam(o.job) || (o.by !== at.company && standing(s) === "nobody"),
      )
      .map((s) => s.id);
    if (signals.length === 0) return [];
    signals.splice(ROUND);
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
      // Two AIs opened the page, so it only refuses programs.
      if (l.result === "did not open" && !sound(s))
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
    (futures(r).find((c) => c.id === id)?.search_log ?? []).some(
      (l) =>
        l.looked_for === side &&
        l.searched !== false &&
        Date.parse(at.today) - Date.parse(l.on) < REST * DAY,
    );
  const { predictions, ideas } = release(r);
  const wanted = [...predictions, ...ideas]
    .filter((c) => c.status !== "withdrawn" && !c.outcome && !due(c, at.today))
    .sort(
      (a, b) =>
        Number(trendPredictions.has(b.id)) -
          Number(trendPredictions.has(a.id)) ||
        a.missing.length - b.missing.length ||
        a.id.localeCompare(b.id),
    );
  const against = wanted
    .filter((c) => !recent(c.id, "against"))
    .map((c): Job => ({
      id: `against-${c.id}`,
      kind: "search",
      what: `Look for facts against "${c.statement.en}"`,
    }));
  const gaps = wanted
    .filter((c) => c.level !== "likely" && !recent(c.id, "for"))
    .map((c): Job => ({
      id: `gap-${c.id}`,
      kind: "search",
      what:
        c.level === null
          ? `Look for a source that predicts "${c.statement.en}" Look for facts about it too`
          : `Look for facts about "${c.statement.en}" It needs ${c.missing.join(", ")}`,
    }));
  const week = monday(at.today);
  const open: Job[] = at.scans.includes(week)
    ? []
    : [
        {
          id: `open-${week}`,
          kind: "search",
          what: `Look for news that fits no prediction or idea, and write scans/${week}.md`,
        },
      ];
  if (!at.scans.includes(`views-${week}`))
    open.push({
      id: `views-${week}`,
      kind: "search",
      what: `Look for what others predict, also on prediction markets, add it as quotes, and write scans/views-${week}.md`,
    });
  const review = reviews(r, {
    ...{ today: at.today, week, scans: at.scans },
    open: at.open.map((o) => o.job),
  }).map((j): Job => ({ ...j, kind: "review" }));
  // One of each in turn, so evidence against gets as many searches as evidence for.
  const pairs = Array.from(
    { length: Math.max(against.length, gaps.length) },
    (_, i) => [...against.slice(i, i + 1), ...gaps.slice(i, i + 1)],
  ).flat();
  const write = at.stale.map((id): Job => ({
    id: `trend-${id}`,
    kind: "write",
    what: `Read the text of the trend ${id} again, because its predictions moved`,
  }));
  const hour = friday(at.today);
  const page = at.open.find((o) => o.week?.id === hour)?.week;
  const thursday = Date.parse(at.today) >= Date.parse(hour) - DAY;
  if (thursday && !page && !r.weeks.some((w) => w.id === hour))
    write.push({
      id: `week-${hour}`,
      kind: "write",
      what: `Write the page for the hour of ${hour}, after the trends`,
    });
  const talk: Job[] =
    !page || page.cards.some((c) => c.answer !== null)
      ? []
      : page.argued_by === null && page.cards.length > 0
        ? page.written_by === at.company
          ? []
          : [
              {
                id: `argue-${hour}`,
                kind: "argue",
                what: `Argue against the ${String(page.cards.length)} cards of ${hour}`,
                onto: `week-${hour}`,
              },
            ]
        : [
            {
              id: `hour-${hour}`,
              kind: "hour",
              what: "Go through the page with Carlos, only when Carlos asks",
              onto: `week-${hour}`,
            },
          ];
  const month = at.today.slice(0, 7);
  const exam = at.open.find(
    (o) => isExam(o.job) && !at.exams.includes(o.job.replace("update-", "")),
  );
  const test: Job[] = exam
    ? exam.signals.some(
        (s) => exam.unchecked.includes(s.id) && standing(s) === "nobody",
      )
      ? []
      : [
          {
            id: exam.job.replace("update-", "score-"),
            kind: "test",
            what: `Count what the exam job/${exam.job} caught`,
          },
        ]
    : at.exams.includes(month)
      ? []
      : [
          {
            id: `update-${month}`,
            kind: "test",
            what: "Hide known mistakes among real signals, for another AI",
          },
        ];
  // Another company tries a change on old cases before a person sees it.
  const waiting = at.open.filter((o) => o.job.startsWith("improve-"));
  const better: Job[] = waiting
    .filter((o) => o.improvement?.status === "active" && !o.improvement.trial)
    .filter((o) => o.by !== at.company)
    .map((o) => ({
      id: o.job.replace("improve-", "try-"),
      kind: "improve",
      what: `Try the new rule of job/${o.job} on old cases`,
      onto: o.job,
    }));
  for (const i of r.improvements)
    if (i.status === "active" && !i.result && i.look_back_on <= at.today)
      better.push({
        id: `review-${i.id}`,
        kind: "improve",
        what: `See if the change of ${i.id} to ${i.skill} helped`,
      });
  const skills = [...ripe(at.lessons, r.improvements).keys()];
  if (
    skills.length > 0 &&
    waiting.length === 0 &&
    !r.improvements.some((i) => i.id === hour)
  )
    better.push({
      id: `improve-${hour}`,
      kind: "improve",
      what: `Find one pattern in what went wrong with ${skills.join(" or ")}`,
    });
  const full = at.open.filter((o) => o.waits || o.alone).length > FULL;
  return [
    ...[...fresh, ...round, ...broken, ...write, ...talk, ...test, ...better],
    ...(full ? [] : [...review, ...open, ...pairs]),
  ];
}
