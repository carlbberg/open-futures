import { sound, status } from "./checks.js";
import { isFact } from "./level.js";
import type { Released, release } from "./release.js";

type Release = ReturnType<typeof release>;

/** From the lightest to the strictest. One strict change makes the whole proposal strict. */
export const LANES = [
  "goes in by itself",
  "waits for a yes or no",
  "a person reads it",
] as const;
export type Lane = (typeof LANES)[number];

export interface Change {
  what: string;
  lane: Lane;
  /** It goes in at once, and a person hears about it and can undo it. */
  tell?: true;
}
export interface Verdict {
  lane: Lane;
  changes: Change[];
  /** What stops it, whatever the lane. */
  blocked: { id: string; status: string }[];
}

const [ALONE, ASK, READ] = LANES;
const ORDER = ["speculative", "early signs", "plausible", "likely"];
const same = (a: unknown, b: unknown): boolean =>
  JSON.stringify(a) === JSON.stringify(b);
const byId = <T extends { id: string }>(items: T[]): Map<string, T> =>
  new Map(items.map((x) => [x.id, x]));

/** Records and what the build writes from them. Any other file is a rule, a tool or a text. */
const RECORDS =
  /^(answers|ideas|predictions|quotes|signals|sources|trends)\/.+\.json$|^pages\/.+\.md$|^checks\/links\.json$|^docs\/source-check\.md$|^scans\/.+\.md$|^(notes|improvements)\/.+\.json$/;

/** The predictions and the ideas, by their ids. */
const futuresOf = (r: Release): Map<string, Released> =>
  byId<Released>([...r.predictions, ...r.ideas]);

function futureChanges(before: Release, after: Release): Change[] {
  const old = futuresOf(before);
  const now = futuresOf(after);
  const out: Change[] = [];
  for (const id of old.keys())
    if (!now.has(id)) out.push({ what: `${id}: removed`, lane: ASK });
  for (const [id, c] of now) {
    const was = old.get(id);
    if (!was) {
      out.push({
        what: `${id}: new ${c.level === null ? "idea" : "prediction"}`,
        lane: ASK,
      });
      if (c.level === "likely" || c.approved_by !== null)
        out.push({ what: `${id}: likely, or approved`, lane: READ });
      continue;
    }
    if ((c.level === null) !== (was.level === null))
      out.push({
        what:
          c.level === null
            ? `${id}: now only an idea, because no quote predicts it`
            : `${id}: now a prediction, because a quote predicts it. Its level is ${c.level}`,
        lane: c.level === "likely" ? READ : ASK,
      });
    // An idea has no level that could move.
    const step =
      c.level === null || was.level === null
        ? 0
        : ORDER.indexOf(c.level) - ORDER.indexOf(was.level);
    if (step !== 0) {
      const what = `${id}: from ${was.level} to ${c.level}`;
      // Early signs says little yet, and two AIs checked each fact behind it.
      if (step < 0 || c.level === "early signs")
        out.push({ what, lane: ALONE, tell: true });
      else out.push({ what, lane: c.level === "likely" ? READ : ASK });
    }
    if (c.contested && !was.contested)
      out.push({ what: `${id}: now contested`, lane: ALONE, tell: true });
    if (!c.contested && was.contested)
      out.push({ what: `${id}: no longer contested`, lane: ASK });
    if (
      !same(
        [c.statement, c.wrong_if, c.by, c.area, c.status],
        [was.statement, was.wrong_if, was.by, was.area, was.status],
      )
    )
      out.push({ what: `${id}: what it says changed`, lane: ASK });
    if (!same(c.outcome, was.outcome))
      out.push({ what: `${id}: what happened`, lane: ASK });
    if (!same(c.relations, was.relations))
      out.push({ what: `${id}: its links to others changed`, lane: ASK });
    if (
      !same([c.approved_by, c.approved_on], [was.approved_by, was.approved_on])
    )
      out.push({ what: `${id}: a person's approval changed`, lane: READ });
  }
  return out;
}

function trendChanges(before: Release, after: Release): Change[] {
  // These two are worked out from the facts, and nobody writes them.
  // The day of the last look isn't part of the text either.
  const written = (t: Release["trends"][number]): unknown => ({
    ...t,
    last_checked: "",
    facts_for: 0,
    facts_against: 0,
  });
  const old = byId(before.trends);
  const now = byId(after.trends);
  return [...new Set([...old.keys(), ...now.keys()])].flatMap((id) => {
    const [a, b] = [old.get(id), now.get(id)];
    if (a && b && same(written(a), written(b))) return [];
    const how = !a ? "new" : !b ? "removed" : "changed";
    return [{ what: `${id}: trend ${how}`, lane: READ }];
  });
}

/**
 * Compares the whole release before and after a proposal. The effect decides who must see it,
 * not the size of the change or who made it. docs/weekly-loop.md says the same in plain words.
 */
export function judge(
  before: Release,
  after: Release,
  files: string[],
): Verdict {
  const old = byId([...before.signals, ...before.quotes]);
  const items = [...after.signals, ...after.quotes];
  const blocked: Verdict["blocked"] = [];
  const changes = [
    ...futureChanges(before, after),
    ...trendChanges(before, after),
  ];
  const kind = (s: (typeof items)[number]): string =>
    isFact(s.type) ? "signal" : "quote";
  for (const s of items) {
    const was = old.get(s.id);
    if (s.checked_by !== (was?.checked_by ?? null))
      changes.push({ what: `${s.id}: a person's check changed`, lane: READ });
    const bare = (x: typeof s): unknown => ({
      ...x,
      ai_checks: [],
      checked_by: null,
      checked_on: null,
      checked: "",
      opened_on: "",
    });
    if (was && same(bare(was), bare(s))) continue;
    changes.push({
      what: `${s.id}: ${kind(s)} ${was ? "changed" : "added"}`,
      lane: ALONE,
    });
    if (!sound(s)) blocked.push({ id: s.id, status: status(s) });
  }
  const now = byId(items);
  for (const [id, s] of old)
    if (!now.has(id))
      changes.push({ what: `${id}: ${kind(s)} removed`, lane: ALONE });
  const sources = byId(before.sources);
  for (const s of after.sources) {
    const was = sources.get(s.id);
    if (was && was.permission !== s.permission)
      changes.push({ what: `${s.id}: its permission changed`, lane: READ });
  }
  for (const f of files)
    if (!RECORDS.test(f))
      changes.push({ what: `${f}: a rule, a tool or a text`, lane: READ });
  const lane =
    LANES.findLast((l) => changes.some((c) => c.lane === l)) ?? ALONE;
  return { lane, changes, blocked };
}

/** The verdict as a short text, for a pull request or a screen. */
export function explain(v: Verdict): string {
  const list = (title: string, items: string[]): string[] =>
    items.length === 0
      ? []
      : [`### ${title}`, items.map((i) => `- ${i}`).join("\n")];
  const of = (l: Lane): string[] =>
    v.changes.filter((c) => c.lane === l && !c.tell).map((c) => c.what);
  return `${[
    `## ${v.lane[0]?.toUpperCase() ?? ""}${v.lane.slice(1)}`,
    ...list(
      "Not ready: these need two AIs or a person",
      v.blocked.map((b) => `${b.id}: ${b.status}`),
    ),
    ...list("A person reads", of(READ)),
    ...list("Needs a yes or no", of(ASK)),
    ...list(
      "Goes in at once, and a person hears about it",
      v.changes.filter((c) => c.tell).map((c) => c.what),
    ),
    ...list("Goes in by itself", of(ALONE)),
  ].join("\n\n")}\n`;
}
