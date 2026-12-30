import { beforeAll, describe, expect, it } from "vitest";
import { mark } from "./checks.js";
import { judge } from "./lane.js";
import {
  checkable,
  futures,
  load,
  type Prediction,
  type Records,
  type Signal,
} from "./records.js";
import { release } from "./release.js";
import { due, hints, reviewProblems, reviews, unfit } from "./review.js";
import { predictionPassages } from "./week.js";

let real: Records;
beforeAll(() => {
  real = load(".");
  // The tests must not depend on what the loop did since they were written.
  for (const s of checkable(real)) {
    delete s.ai_checks;
    s.checked_by = s.checked_on = null;
  }
  for (const kind of ["signals", "quotes"] as const)
    real[kind] = real[kind].filter((s) => s.predictions.length > 0);
  for (const c of futures(real)) delete c.outcome;
});
const copy = (): Records => structuredClone(real);
const must = <T>(x: T | undefined): T => {
  if (x === undefined) throw new Error("nothing to test with");
  return x;
};
function check(s: Signal): void {
  s.ai_checks = ["google", "openai"].map((company) => ({
    ...{ id: `${s.id}-${company}`, signal: s.id, ai: company, company },
    ...{ on: "2026-12-29", of: mark(s), shows: "x", predictions: [] },
    ...{ agrees: true, why: "x" },
  }));
}
/** Checked facts that fit nowhere. */
function loose(r: Records, n: number): Signal[] {
  const base = must(r.signals.find((s) => s.type === "event"));
  const added = Array.from({ length: n }, (_, i) => ({
    ...structuredClone(base),
    ...{ id: `sig-20270101-aaa${"bcdefg".charAt(i)}`, predictions: [] },
    ...{ origin_id: `new-${String(i)}`, opened_on: "2027-01-05" },
    status: "proposed" as const,
  }));
  for (const s of added) check(s);
  r.signals.push(...added);
  return added;
}
/** Somebody predicts something that we don't have yet. */
function looseQuote(
  r: Records,
  type: "forecast" | "plan" = "forecast",
): Signal {
  const [q] = loose(r, 1);
  r.signals.pop();
  Object.assign(must(q), { id: "sig-20270101-qqqq", type, origin_id: "said" });
  check(must(q));
  r.quotes.push(must(q));
  return must(q);
}
const at = {
  today: "2027-01-06",
  week: "2027-01-04",
  scans: [] as string[],
  open: [] as string[],
};
const ids = (r: Records, more: Partial<typeof at> = {}): string[] =>
  reviews(r, { ...at, ...more }).map((j) => j.id);
const newPrediction = (r: Records): Prediction => {
  const c = { ...structuredClone(must(r.predictions[0])), id: "brand-new" };
  c.relations = [];
  r.predictions.push(c);
  return c;
};

describe("what predictions and trends need", () => {
  it("asks for a new prediction only when three checked signals fit nowhere", () => {
    const few = copy();
    loose(few, 1);
    looseQuote(few);
    expect(ids(few)).toEqual([]);
    const enough = copy();
    const added = loose(enough, 3);
    // Three facts say what happens now. Somebody has to predict something too.
    expect(ids(enough)).toEqual([]);
    const plan = looseQuote(enough, "plan");
    expect(ids(enough)).toEqual([]);
    plan.type = "forecast";
    check(plan);
    expect(ids(enough)).toEqual(["new-prediction-2027-01-04"]);
    // The same signals aren't read again every week.
    const later = { today: "2027-01-13", week: "2027-01-11" };
    const scans = ["new-prediction-2027-01-11"];
    expect(ids(enough, { ...later, scans })).toEqual([]);
    must(added[0]).origin_id = must(added[1]).origin_id;
    must(added[2]).origin_id = must(added[1]).origin_id;
    for (const s of added) check(s);
    expect(ids(enough)).toEqual([]);
  });

  it("waits with the monthly jobs until half of the signals are checked", () => {
    const r = copy();
    expect(ids(r)).toEqual([]);
    for (const s of checkable(r)) check(s);
    expect(ids(r)).toEqual(["tidy-2027-01", "trends-2027-01"]);
    expect(ids(r, { scans: ["tidy-2027-01"] })).toEqual(["trends-2027-01"]);
  });

  it("asks what happened when the year is over, with room for three cards", () => {
    const r = copy();
    for (const c of futures(r)) c.by = 2030;
    expect(due(must(r.predictions[0]), "2030-12-31")).toBe(false);
    expect(due(must(r.predictions[0]), "2031-01-01")).toBe(true);
    const today = "2031-01-01";
    expect(ids(r, { today })).toHaveLength(3);
    expect(ids(r, { today, open: ["due-x", "tidy-2030-12"] })).toHaveLength(1);
    // The rereading of one trend is another job.
    expect(ids(r, { today, open: ["trend-x"] })).toHaveLength(3);
  });

  it("lists what doesn't fit", () => {
    const r = copy();
    const c = newPrediction(r);
    const lists = new Map(hints(r));
    expect(
      lists.get("Predictions and ideas with similar words and no link")?.[0],
    ).toContain(c.id);
    expect(
      lists.get("Predictions and ideas with no link at all")?.join(),
    ).toContain(c.id);
  });
});

describe("what never goes in", () => {
  it("is a new prediction without three origins and a fact", () => {
    const r = copy();
    const added = loose(r, 3);
    const c = newPrediction(r);
    const link = { id: c.id, effect: "supports" as const, why: "x" };
    must(added[0]).predictions = [link];
    must(added[1]).predictions = [link];
    expect(unfit("new-prediction-x", real, r)).toHaveLength(1);
    must(added[2]).predictions = [link];
    expect(unfit("new-prediction-x", real, r)).toEqual([]);
    for (const s of added) s.type = "opinion";
    expect(unfit("new-prediction-x", real, r)).toHaveLength(1);
  });

  it("is a deleted prediction, a small trend, or two at once", () => {
    const gone = copy();
    gone.predictions.pop();
    expect(unfit("tidy-x", real, gone)[0]?.status).toContain("withdrawn");
    const r = copy();
    const t = { ...structuredClone(must(r.trends[0])), id: "new-trend" };
    r.trends.push(t);
    expect(unfit("trends-x", real, r)).toEqual([]);
    r.trends.push({ ...t, id: "other-trend" });
    expect(unfit("trends-x", real, r)[0]?.status).toContain("one new");
    t.predictions = t.predictions.slice(0, 2);
    expect(unfit("trends-x", real, r)[0]?.status).toContain("3 predictions");
  });

  it("is a new idea, because we don't predict anything ourselves", () => {
    const r = copy();
    r.ideas.push({ ...must(r.ideas[0]), id: "brand-new" });
    expect(unfit("tidy-x", real, r)[0]?.status).toContain("No source");
    // An idea that finds a source is not a new one.
    const moved = copy();
    moved.predictions.push(must(moved.ideas.shift()));
    expect(unfit("gap-x", real, moved)).toEqual([]);
  });

  it("is an outcome too early, or without a fact", () => {
    const r = copy();
    const c = must(r.predictions[0]);
    const fact = must(r.signals.find((s) => s.type === "event"));
    c.by = 2027;
    c.outcome = {
      ...{ answer: "it happened", on: "2028-01-02", why: "x" },
      signals: [fact.id],
    };
    expect(reviewProblems(r)).toEqual([]);
    c.outcome.on = "2027-12-31";
    expect(reviewProblems(r)).toHaveLength(1);
    c.outcome.on = "2028-01-02";
    c.outcome.signals = [];
    expect(reviewProblems(r)).toHaveLength(1);
  });

  it("is a market that counts for a prediction", () => {
    const r = copy();
    const s = must(r.quotes.find((x) => x.type === "forecast"));
    s.origin_id = "market-x";
    const link = must(s.predictions[0]);
    link.effect = "expects";
    expect(reviewProblems(r)).toHaveLength(1);
    s.predictions = [{ ...link, effect: "context" }];
    expect(reviewProblems(r)).toEqual([]);
  });
});

it("shows a person the words of a new prediction, and waits for a yes", () => {
  const r = copy();
  const c = newPrediction(r);
  expect(
    predictionPassages(real.predictions, r.predictions).map((p) => p.after),
  ).toEqual([c.statement.en, `It's wrong if: ${c.wrong_if}`]);
  const now = copy();
  must(now.predictions[0]).outcome = {
    ...{ answer: "it happened", on: "2041-01-02", why: "x", signals: [] },
  };
  expect(judge(release(real), release(now), []).lane).toBe(
    "waits for a yes or no",
  );
});
