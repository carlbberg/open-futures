import { createHash } from "node:crypto";
import { standing } from "./checks.js";
import { type Change, judge, LANES } from "./lane.js";
import {
  checkable,
  PARTS,
  type Prediction,
  type Records,
  type Trend,
} from "./records.js";
import { release } from "./release.js";

export interface Passage {
  /** The trend, the prediction or the skill. */
  trend: string;
  before: string;
  after: string;
}
export interface Card {
  /** Its place in the week, from 1. */
  id: number;
  /** The branch that waits for the answer. Null when the change is already in draft. */
  job: string | null;
  kind: "decide" | "read";
  changes: string[];
  passages: Passage[];
  /** Why it changed, in plain words. Written by one AI. */
  reason: string;
  /** The best argument against it. Written by an AI of another company. */
  against: string;
  answer: "yes" | "no" | "later" | null;
  note: string;
}
/** What a person sees in the weekly hour, and what they answered. */
export interface Week {
  id: string;
  since: string;
  until: string;
  written_by: string;
  argued_by: string | null;
  summary: string;
  numbers: Record<string, number>;
  cards: Card[];
  /** What went in by itself and moved a prediction. A person can undo it. */
  told: string[];
  /** Changes that didn't fit on the page. */
  also: string[];
  sample: { signal: string; answer: "right" | "wrong" | null; note: string }[];
  odd: string[];
}

/** The page stays short, so it gets read. The rest waits for the next week. */
const MOST = 5;
const SAMPLE = 3;

/** The paragraphs of the trends that differ, old and new. */
export function passages(before: Trend[], after: Trend[]): Passage[] {
  const lines = (t: Trend | undefined): string[] =>
    t
      ? [
          t.title,
          t.statement.en,
          t.wrong_if,
          ...PARTS.flatMap((p) => t.text[p]),
        ]
      : [];
  return [...new Set([...before, ...after].map((t) => t.id))].flatMap((id) =>
    differ(
      id,
      lines(before.find((t) => t.id === id)),
      lines(after.find((t) => t.id === id)),
    ),
  );
}
function differ(name: string, old: string[], now: string[]): Passage[] {
  const gone = old.filter((p) => !now.includes(p));
  const come = now.filter((p) => !old.includes(p));
  return Array.from({ length: Math.max(gone.length, come.length) }, (_, i) => ({
    trend: name,
    before: gone[i] ?? "",
    after: come[i] ?? "",
  }));
}
/** What a person needs to read before saying yes to a prediction. */
export function predictionPassages(
  before: Prediction[],
  after: Prediction[],
): Passage[] {
  const lines = (c: Prediction | undefined): string[] =>
    c
      ? [
          c.statement.en,
          ...(c.ours ? [`Predicted by Open Futures: ${c.ours.why}`] : []),
          `It came true if: ${c.test.en}`,
          `It's wrong if: ${c.wrong_if}`,
          ...(c.status === "withdrawn" ? ["This one is withdrawn."] : []),
          ...(c.outcome
            ? [`What happened: ${c.outcome.answer}. ${c.outcome.why}`]
            : []),
          ...c.relations.map(
            (l) =>
              `Link to ${l.prediction} (${l.type.replace("_", " ")}): ${l.why}`,
          ),
        ]
      : [];
  return [...new Set([...before, ...after].map((c) => c.id))].flatMap((id) =>
    differ(
      id,
      lines(before.find((c) => c.id === id)),
      lines(after.find((c) => c.id === id)),
    ),
  );
}
/** The points of a skill that differ, so a person sees the rule and not only the name of a file. */
export function skillPassages(
  name: string,
  before: string,
  after: string,
): Passage[] {
  const points = (text: string): string[] =>
    text
      .split(/\n\s*\n|\n(?=\s*(?:-|\d+\.) )/)
      .map((p) => p.replace(/\s+/g, " ").trim())
      .filter(Boolean);
  return differ(name, points(before), points(after));
}

export interface Waiting {
  job: string;
  waits: boolean;
  changes: Change[];
  passages: Passage[];
}

const about = (what: string): string => what.split(": ")[0] ?? "";

/**
 * Prepares the page of a week. Everything here is worked out from the records. The reasons and
 * the arguments against stay empty, for two AIs to write.
 */
export function prepare(at: {
  id: string;
  since: string;
  until: string;
  writtenBy: string;
  before: Records;
  now: Records;
  open: Waiting[];
  weeks: Week[];
}): Week {
  const [, , READ] = LANES;
  const now = release(at.now);
  // A change counts more when more predictions and trends rest on it.
  const weight = (changes: string[]): number => {
    const ids = new Set(changes.map(about));
    return (
      ids.size +
      at.now.trends.filter((t) => t.predictions.some((c) => ids.has(c.id)))
        .length
    );
  };
  const card = (
    c: Pick<Card, "job" | "kind" | "changes"> & { passages?: Passage[] },
  ): Card => ({
    id: 0,
    passages: [],
    ...c,
    reason: "",
    against: "",
    answer: null,
    note: "",
  });
  const waiting = at.open
    .filter((o) => o.waits)
    .map((o) =>
      card({
        job: o.job,
        kind: o.changes.some((c) => c.lane === READ) ? "read" : "decide",
        changes: o.changes
          .filter((c) => c.lane !== LANES[0] || c.tell)
          .map((c) => c.what),
        passages: o.passages,
      }),
    );
  const told = judge(release(at.before), now, [])
    .changes.filter((c) => c.tell)
    .map((c) => {
      const prediction = now.predictions.find((x) => x.id === about(c.what));
      return `${c.what}. "${prediction?.statement.en ?? ""}"`;
    });
  const answered = new Set(
    at.weeks.flatMap((w) =>
      w.cards.filter((c) => c.answer === "no").flatMap((c) => c.changes),
    ),
  );
  const nearly = now.predictions
    .filter(
      (c) => c.missing.length === 1 && c.missing[0] === "a person's approval",
    )
    .map((c) => `${c.id}: could be likely, if a person approves it`)
    .filter((what) => !answered.has(what));
  const all = [
    ...waiting,
    ...nearly.map((what) =>
      card({ job: null, kind: "decide", changes: [what] }),
    ),
  ].sort((a, b) => weight(b.changes) - weight(a.changes));

  const seen = new Set(at.weeks.flatMap((w) => w.sample.map((s) => s.signal)));
  const order = (id: string): string =>
    createHash("sha256")
      .update(at.id + id)
      .digest("hex");
  const sample = checkable(at.now)
    .filter(
      (s) =>
        s.status !== "withdrawn" &&
        standing(s) === "two AIs" &&
        !seen.has(s.id),
    )
    .sort((a, b) => order(a.id).localeCompare(order(b.id)))
    .slice(0, SAMPLE)
    .map((s) => ({ signal: s.id, answer: null, note: "" }));

  const old = new Set(checkable(at.before).map((s) => s.id));
  const searches = (r: Records): number =>
    r.predictions.flatMap((c) =>
      c.search_log.filter((l) => l.searched !== false),
    ).length;
  const looks = (r: Records): number =>
    checkable(r).flatMap((s) => s.ai_checks ?? []).length;
  return {
    id: at.id,
    since: at.since,
    until: at.until,
    written_by: at.writtenBy,
    argued_by: null,
    summary: "",
    numbers: {
      "new signals and quotes": checkable(at.now).filter((s) => !old.has(s.id))
        .length,
      searches: searches(at.now) - searches(at.before),
      "answers from AIs": looks(at.now) - looks(at.before),
      "branches waiting": at.open.length,
    },
    cards: all.slice(0, MOST).map((c, i) => ({ ...c, id: i + 1 })),
    told,
    also: all.slice(MOST).flatMap((c) => c.changes),
    sample,
    odd: [],
  };
}

/** What is still missing before a person can sit down with it. */
export const unwritten = (w: Week): string[] => [
  ...(w.summary ? [] : ["the summary"]),
  ...w.cards
    .filter((c) => !c.reason)
    .map((c) => `the reason of card ${String(c.id)}`),
];
export const unargued = (w: Week): string[] =>
  w.cards.filter((c) => !c.against).map((c) => `card ${String(c.id)}`);

const KIND = {
  decide: "Yes, no or later",
  read: "Read it, then yes, no or later",
} as const;

/** The page that a person reads in the weekly hour. */
export function weekPage(w: Week, r: Records): string {
  const quote = (text: string): string => `> ${text || "(nothing)"}`;
  const signals = new Map(checkable(r).map((s) => [s.id, s]));
  const part = (title: string, items: string[]): string[] =>
    items.length === 0 ? [] : [`## ${title}`, ...items];
  const bullets = (items: string[]): string[] =>
    items.length === 0 ? [] : [items.map((i) => `- ${i}`).join("\n")];
  return `${[
    `# The hour of ${w.id}`,
    w.summary,
    bullets(
      Object.entries(w.numbers).map(([k, n]) => `${k}: ${String(n)}`),
    ).join(""),
    ...part(
      "Decide",
      w.cards.flatMap((c) => [
        `### ${String(c.id)}. ${KIND[c.kind]}`,
        ...bullets(c.changes),
        ...c.passages.flatMap((p) => [
          `**${p.trend}, before**`,
          quote(p.before),
          "**After**",
          quote(p.after),
        ]),
        `**Why:** ${c.reason || "not written yet"}`,
        `**The best argument against it:** ${c.against || "not written yet"}`,
        ...(c.job ? [`Branch: \`job/${c.job}\``] : []),
        ...(c.answer
          ? [`**Answer: ${c.answer}.**${c.note ? ` ${c.note}` : ""}`]
          : []),
      ]),
    ),
    ...part("Already in. Say which one to undo", bullets(w.told)),
    ...part(
      "Is this fair to the page?",
      w.sample.flatMap((x) => {
        const s = signals.get(x.signal);
        return [
          `**[${s?.title ?? x.signal}](<${s?.url ?? ""}>)**`,
          ...(s?.quote ? [quote(s.quote)] : []),
          `We say: ${s?.summary ?? "nothing more"}`,
          ...(x.answer
            ? [`**Answer: ${x.answer}.**${x.note ? ` ${x.note}` : ""}`]
            : []),
        ];
      }),
    ),
    ...part("Odd news", bullets(w.odd)),
    ...part("No time for these", bullets(w.also)),
  ]
    .filter(Boolean)
    .join("\n\n")}\n`;
}

export const weekPages = (r: Records): Map<string, string> =>
  new Map(r.weeks.map((w) => [`pages/weeks/${w.id}.md`, weekPage(w, r)]));
