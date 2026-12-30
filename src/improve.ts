import type { Exam, Mistake } from "./exam.js";

/** The skills that this loop may change. The others judge the work, or speak for a person. */
export const OPEN_SKILLS = [
  "add-link",
  "search-signals",
  "check-signals",
  "check-links",
  "repair-signals",
  "write-week",
  "argue-against",
] as const;

/** Something that went wrong in one run. */
export interface Note {
  id: string;
  on: string;
  skill: string;
  kind: "page" | "rule" | "script" | "disagreement";
  /** The signal or the job. Three notes about one thing are one case. */
  about: string;
  what: string;
  ai: string;
  company: string;
  /** What fixed it. Null while it can still teach us something. */
  solved: string | null;
}
/** One small change to one skill, and what came of it. */
export interface Improvement {
  /** The Friday when a person decides. */
  id: string;
  on: string;
  by: string;
  skill: string;
  problem: string;
  /** Ids from the command lessons. */
  evidence: string[];
  change: string;
  better: string;
  worse: string;
  look_back_on: string;
  status: "active" | "dropped" | "refused" | "undone";
  trial: {
    by: string;
    on: string;
    cases: {
      about: string;
      was: "problem" | "fine";
      result: "better" | "same" | "worse";
      why: string;
    }[];
  } | null;
  result: {
    by: string;
    on: string;
    verdict: "helped" | "unclear" | "worse";
    why: string;
  } | null;
}
export interface Lesson {
  id: string;
  on: string;
  skill: string;
  about: string;
  what: string;
}

/** One odd case must not change a rule. */
const CASES = 3;

/** Everything that went wrong and isn't solved: the notes, and what a person or an exam caught. */
export function lessons(
  notes: Note[],
  mistakes: Mistake[],
  exams: Exam[],
): Lesson[] {
  return [
    ...notes.filter((n) => n.solved === null),
    ...mistakes.map((m) => ({
      ...{ id: `mistake-${m.signal}`, on: m.on, skill: "check-signals" },
      ...{ about: m.signal, what: `A person found it wrong: ${m.why}` },
    })),
    ...exams.flatMap((e) =>
      e.missed.map((m) => ({
        ...{ id: `missed-${e.id}-${m.signal}`, on: e.on },
        ...{ skill: "check-signals", about: m.signal },
        what: `An exam changed ${m.was} to ${m.became}, and the checker agreed`,
      })),
    ),
  ];
}

/** The skills with enough new cases. A skill whose last change is still being measured has to wait. */
export function ripe(
  all: Lesson[],
  done: Improvement[],
): Map<string, Lesson[]> {
  const used = new Set(done.flatMap((i) => i.evidence));
  const out = new Map<string, Lesson[]>();
  for (const skill of OPEN_SKILLS) {
    if (
      done.some(
        (i) => i.skill === skill && i.status === "active" && i.result === null,
      )
    )
      continue;
    const mine = all.filter((l) => l.skill === skill && !used.has(l.id));
    if (new Set(mine.map((l) => l.about)).size >= CASES) out.set(skill, mine);
  }
  return out;
}

/** It must help at least half of the bad cases, and spoil none of the good ones. */
export function helps(t: NonNullable<Improvement["trial"]>): boolean {
  const bad = t.cases.filter((c) => c.was === "problem");
  return (
    bad.filter((c) => c.result === "better").length * 2 >= bad.length &&
    t.cases.every((c) => c.result !== "worse")
  );
}

/** What stops a branch, whatever a person says. */
export function guard(
  job: string,
  now: Improvement[],
  files: string[],
): { id: string; status: string }[] {
  const out = now
    .filter((i) => i.status === "active" && (!i.trial || !helps(i.trial)))
    .map((i) => ({
      id: `improvement ${i.id}`,
      status: i.trial ? "its trial didn't help" : "nobody has tried it",
    }));
  if (!/^(improve|review)-/.test(job)) return out;
  const open = new RegExp(
    `^(improvements/.+|notes/.+|skills/(${OPEN_SKILLS.join("|")})/SKILL\\.md)$`,
  );
  return [
    ...out,
    ...files
      .filter((f) => !open.test(f))
      .map((f) => ({ id: f, status: "this loop may not change it" })),
  ];
}

/** The rules that the format can't express. */
export function improvementProblems(
  notes: Note[],
  items: Improvement[],
): string[] {
  const known = new Map(notes.map((n) => [n.id, n]));
  return items.flatMap((i) => {
    const bad: string[] = [];
    const say = (what: string): void => void bad.push(`${i.id}: ${what}`);
    for (const e of i.evidence)
      if (e.startsWith("note-") && !known.has(e)) say(`unknown note ${e}`);
    if (new Set(i.evidence.map((e) => known.get(e)?.about ?? e)).size < CASES)
      say(`it needs ${String(CASES)} different cases`);
    if (i.look_back_on <= i.on) say("look back later than that");
    if (i.trial) {
      if (i.trial.by === i.by) say("another company has to try it");
      for (const was of ["problem", "fine"] as const) {
        const cases = i.trial.cases.filter((c) => c.was === was);
        if (new Set(cases.map((c) => c.about)).size < CASES)
          say(`the trial needs ${String(CASES)} cases that were "${was}"`);
      }
    }
    return bad;
  });
}

const DAY = 86_400_000;

/** The same number of days before and after a change, so a person can compare. */
export function compare(
  i: Improvement,
  today: string,
  notes: Note[],
  runs: { on: string }[],
): string[] {
  const start = Date.parse(i.on);
  const days = Math.round((Date.parse(today) - start) / DAY);
  const part = (name: string, inside: (on: number) => boolean): string => {
    const mine = notes.filter(
      (n) => n.skill === i.skill && inside(Date.parse(n.on)),
    );
    const kinds = ["page", "rule", "script", "disagreement"].map(
      (k) => `${k} ${String(mine.filter((n) => n.kind === k).length)}`,
    );
    const answers = runs.filter((r) => inside(Date.parse(r.on))).length;
    return `${String(days)} days ${name}: ${kinds.join(", ")}. Answers from AIs: ${String(answers)}`;
  };
  return [
    part("before", (on) => on < start && on >= start - days * DAY),
    part("after", (on) => on > start && on <= Date.parse(today)),
  ];
}
