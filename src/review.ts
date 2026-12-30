import { sound } from "./checks.js";
import { isFact, predicts } from "./level.js";
import {
  checkable,
  type Prediction,
  type Records,
  type Signal,
} from "./records.js";

/** A trend needs this many predictions. */
const ENOUGH = 3;
/** Cards about predictions and trends that may wait for a person at the same time. */
const ROOM = 3;
/** Quotes that one job names. The command hints shows all of them. */
const SHOWN = 10;
const KIND = /^(due|new-prediction|tidy|trends)-/;

/** The year of a prediction is over, and nobody wrote down what happened. */
export const due = (
  c: Pick<Prediction, "status" | "outcome" | "by">,
  today: string,
): boolean =>
  c.status !== "withdrawn" && !c.outcome && today > `${String(c.by)}-12-31`;

const live = (r: Records): Signal[] =>
  checkable(r).filter((s) => s.status !== "withdrawn");
/** Checked signals and quotes that fit no prediction yet. */
const loose = (r: Records): Signal[] =>
  live(r).filter((s) => s.predictions.length === 0 && sound(s));
/** Those that predict something. A price on a market is only ever context. */
const unplaced = (r: Records): Signal[] =>
  loose(r).filter(
    (s) => predicts(s.type, "expects") && !s.origin_id.startsWith("market-"),
  );

/** What the skill review-predictions has to do. A file in scans/ with the name of the job says it's done. */
export function reviews(
  r: Records,
  at: { today: string; week: string; scans: string[]; open: string[] },
): { id: string; what: string }[] {
  const month = at.today.slice(0, 7);
  const found = unplaced(r);
  // Predictions and trends wait until most of what they rest on has been checked.
  const settled = live(r).filter(sound).length * 2 >= live(r).length;
  const all = [
    ...r.predictions
      .filter((c) => due(c, at.today))
      .map((c) => ({
        id: `due-${c.id}`,
        what: `Its time is over. Find out if it happened: "${c.test.en}"`,
      })),
    // One source is enough, and a person decides.
    ...(found.length > 0
      ? [
          {
            id: `new-prediction-${at.week}`,
            what: `Make a new prediction from one of these quotes, which fit nowhere: ${found
              .slice(0, SHOWN)
              .map((s) => s.id)
              .join(
                ", ",
              )}${found.length > SHOWN ? `, and ${String(found.length - SHOWN)} more` : ""}`,
          },
        ]
      : []),
    ...(settled
      ? [
          {
            id: `tidy-${month}`,
            what: "Merge, link, reword or withdraw predictions, one change",
          },
          {
            id: `trends-${month}`,
            what: "Propose, split or withdraw a trend, one change",
          },
        ]
      : []),
  ].filter((j) => !at.scans.includes(j.id));
  const waiting = at.open.filter((j) => KIND.test(j)).length;
  return all.slice(0, Math.max(0, ROOM - waiting));
}

/** What stops a new prediction or trend, whatever a person says. */
export function unfit(
  job: string,
  before: Records,
  after: Records,
): { id: string; status: string }[] {
  const out: { id: string; status: string }[] = [];
  const old = new Set(
    [...before.predictions, ...before.trends].map((x) => x.id),
  );
  const now = new Set([...after.predictions, ...after.trends].map((x) => x.id));
  for (const id of old)
    if (!now.has(id))
      out.push({ id, status: "deleted. Set its status to withdrawn instead" });
  const predictions = after.predictions.filter((c) => !old.has(c.id));
  // Everything else that a prediction needs is checked in src/records.ts.
  const early = new Set(
    before.predictions.filter((c) => c.ours?.before_rule).map((c) => c.id),
  );
  for (const c of after.predictions)
    if (c.ours?.before_rule && !early.has(c.id))
      out.push({
        id: c.id,
        status: "only old records may use before_rule. It needs a fact",
      });
  const trends = after.trends.filter((t) => !old.has(t.id));
  for (const t of trends)
    if (t.predictions.length < ENOUGH)
      out.push({
        id: t.id,
        status: `a new trend needs ${String(ENOUGH)} predictions`,
      });
  if (KIND.test(job) && predictions.length + trends.length > 1)
    out.push({ id: job, status: "one new prediction or trend at a time" });
  return out;
}

/** The rules that the format can't express. */
export function reviewProblems(r: Records): string[] {
  const bad: string[] = [];
  const signals = new Map(live(r).map((s) => [s.id, s]));
  for (const { id, by, outcome } of r.predictions) {
    if (!outcome) continue;
    if (outcome.on <= `${String(by)}-12-31`)
      bad.push(`${id}: its time isn't over yet`);
    if (outcome.answer !== "nobody can tell" && outcome.signals.length === 0)
      bad.push(`${id}: say which signals show what happened`);
    for (const s of outcome.signals) {
      const found = signals.get(s);
      if (!found || !isFact(found.type))
        bad.push(`${id}: ${s} isn't a fact that we have`);
    }
  }
  // People bet on many things, and a price is not a fact about the world.
  for (const s of checkable(r))
    if (
      s.origin_id.startsWith("market-") &&
      (s.type !== "forecast" ||
        s.predictions.some((c) => c.effect !== "context"))
    )
      bad.push(
        `${s.id}: a market is a forecast, and only context for a prediction`,
      );
  return bad;
}

/** Words that nearly every prediction has. */
const COMMON = new Set(
  "with than that their from have most more least people countries country half other when into without many three five year years".split(
    " ",
  ),
);
const wordsOf = (c: Prediction): Set<string> =>
  new Set(
    (c.test.en.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter(
      (w) => !COMMON.has(w),
    ),
  );

/** Lists that help to see what doesn't fit, so nobody has to read them all. */
export function hints(r: Records): [string, string[]][] {
  const predictions = r.predictions.filter(
    (c) => c.status !== "withdrawn" && !c.outcome,
  );
  const linked = new Set(
    predictions.flatMap((c) =>
      c.relations.flatMap((l) => [
        `${c.id} ${l.prediction}`,
        `${l.prediction} ${c.id}`,
      ]),
    ),
  );
  // A rare word that two predictions share says more than a common one.
  const often = new Map<string, number>();
  for (const w of predictions.flatMap((c) => [...wordsOf(c)]))
    often.set(w, (often.get(w) ?? 0) + 1);
  const weigh = (words: string[]): number =>
    words.reduce(
      (sum, w) => sum + Math.log(predictions.length / (often.get(w) ?? 1)),
      0,
    );
  const alike = predictions
    .flatMap((a, i) =>
      predictions.slice(i + 1).map((b) => {
        const [x, y] = [wordsOf(a), wordsOf(b)];
        const both = weigh([...x].filter((w) => y.has(w)));
        return {
          ...{ a, b },
          share: both / (weigh([...x]) + weigh([...y]) - both || 1),
        };
      }),
    )
    .filter((p) => p.share > 0 && !linked.has(`${p.a.id} ${p.b.id}`))
    .sort((p, q) => q.share - p.share)
    .slice(0, 10)
    .map((p) => `${p.a.id} and ${p.b.id}`);
  const facts = new Set(
    live(r)
      .filter((s) => isFact(s.type))
      .flatMap((s) =>
        s.predictions.filter((c) => c.effect !== "context").map((c) => c.id),
      ),
  );
  const searched = (c: Prediction, side: string): boolean =>
    c.search_log.some((l) => l.looked_for === side && l.searched !== false);
  const used = new Set(
    r.trends
      .filter((t) => t.status !== "withdrawn")
      .flatMap((t) => t.predictions.map((c) => c.id)),
  );
  const line = (c: Prediction): string => `${c.id}: ${c.statement.en}`;
  return [
    [
      "Checked quotes that predict something we don't have",
      unplaced(r).map((s) => `${s.id}, ${s.type}: ${s.title}`),
    ],
    [
      "Checked signals and quotes that fit no prediction",
      loose(r).map((s) => `${s.id}, ${s.type}: ${s.title}`),
    ],
    ["Predictions with similar words and no link", alike],
    [
      "Predictions with no link at all",
      predictions
        .filter((c) => ![...linked].some((l) => l.startsWith(`${c.id} `)))
        .map(line),
    ],
    [
      "Searched on both sides, and still without one fact that counts",
      predictions
        .filter(
          (c) =>
            searched(c, "for") && searched(c, "against") && !facts.has(c.id),
        )
        .map(line),
    ],
    [
      "Facts that count, but in no trend",
      predictions.filter((c) => facts.has(c.id) && !used.has(c.id)).map(line),
    ],
  ];
}
