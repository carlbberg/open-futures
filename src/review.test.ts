import { beforeAll, describe, expect, it } from "vitest";
import { mark } from "./checks.js";
import { judge } from "./lane.js";
import {
  checkable,
  load,
  problems,
  type Prediction,
  type Records,
  type Signal,
} from "./records.js";
import { ready } from "./ready.js";
import { release } from "./release.js";
import { due, hints, reviewProblems, reviews, unfit } from "./review.js";
import { predictionPassages } from "./week.js";

let real: Records;
beforeAll(() => {
  real = load(ready());
  // The tests must not depend on what the loop did since they were written.
  for (const s of checkable(real)) {
    delete s.ai_checks;
    s.checked_by = s.checked_on = null;
  }
  for (const kind of ["signals", "quotes"] as const)
    real[kind] = real[kind].filter((s) => s.predictions.length > 0);
  for (const c of real.predictions) delete c.outcome;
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
    ...{ url: `https://example.org/${String(i)}`, quote: `Words ${String(i)}` },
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
  Object.assign(must(q), {
    ...{ id: "sig-20270101-qqqq", type, origin_id: "said", quote: "It will" },
  });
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
  it("asks for a new prediction as soon as one checked quote predicts something else", () => {
    const r = copy();
    // Facts say what happens now. Somebody has to predict something too.
    loose(r, 3);
    expect(ids(r)).toEqual([]);
    const q = looseQuote(r, "plan");
    expect(ids(r)).toEqual([]);
    q.type = "forecast";
    expect(ids(r)).toEqual([]);
    check(q);
    expect(ids(r)).toEqual(["new-prediction-2027-01-04"]);
    expect(reviews(r, at)[0]?.what).toContain(q.id);
    expect(hints(r)[0]?.[1].join()).toContain(q.id);
    // Once a week, until no quote is left.
    const scans = ["new-prediction-2027-01-04"];
    expect(ids(r, { scans })).toEqual([]);
    const later = { today: "2027-01-13", week: "2027-01-11" };
    expect(ids(r, { ...later, scans })).toEqual(["new-prediction-2027-01-11"]);
    // A price on a market can't predict anything here.
    q.origin_id = "market-x";
    check(q);
    expect(ids(r)).toEqual([]);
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
    for (const c of r.predictions) c.by = 2030;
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
      lists.get("Predictions with similar words and no link")?.[0],
    ).toContain(c.id);
    expect(lists.get("Predictions with no link at all")?.join()).toContain(
      c.id,
    );
  });
});

describe("what never goes in", () => {
  it("isn't a new prediction with one source, which waits for a person's yes", () => {
    const r = copy();
    const c = newPrediction(r);
    delete c.ours;
    const q = looseQuote(r);
    q.predictions = [{ id: c.id, effect: "expects", why: "x" }];
    check(q);
    expect(problems(r)).toEqual([]);
    expect(unfit("new-prediction-x", real, r)).toEqual([]);
    const v = judge(release(real), release(r), []);
    expect([v.lane, v.blocked]).toEqual(["waits for a yes or no", []]);
    const made = release(r).predictions.find((x) => x.id === c.id);
    expect(made?.level).toBe("no signals yet");
  });

  it("isn't a new prediction of ours with one fact, but it is one that uses before_rule", () => {
    const r = copy();
    const c = newPrediction(r);
    c.ours = { why: "x", since: "2027-01-05" };
    const [fact] = loose(r, 1);
    must(fact).predictions = [{ id: c.id, effect: "supports", why: "x" }];
    check(must(fact));
    expect(problems(r)).toEqual([]);
    expect(unfit("new-prediction-x", real, r)).toEqual([]);
    expect(judge(release(real), release(r), []).lane).toBe(
      "waits for a yes or no",
    );
    c.ours.before_rule = true;
    expect(unfit("new-prediction-x", real, r)[0]?.status).toContain(
      "needs a fact",
    );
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
  ).toEqual([
    c.statement.en,
    ...(c.ours ? [`Predicted by Open Futures: ${c.ours.why}`] : []),
    `It came true if: ${c.test.en}`,
    `It's wrong if: ${c.wrong_if}`,
  ]);
  const now = copy();
  must(now.predictions[0]).outcome = {
    ...{ answer: "it happened", on: "2041-01-02", why: "x", signals: [] },
  };
  expect(judge(release(real), release(now), []).lane).toBe(
    "waits for a yes or no",
  );
});
