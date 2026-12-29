import { beforeAll, describe, expect, it } from "vitest";
import { mark } from "./checks.js";
import { judge } from "./lane.js";
import { type Claim, load, type Records, type Signal } from "./records.js";
import { release } from "./release.js";
import { due, hints, reviewProblems, reviews, unfit } from "./review.js";
import { claimPassages } from "./week.js";

let real: Records;
beforeAll(() => {
  real = load(".");
  // The tests must not depend on what the loop did since they were written.
  for (const s of real.signals) {
    delete s.ai_checks;
    s.checked_by = s.checked_on = null;
  }
  real.signals = real.signals.filter((s) => s.claims.length > 0);
  for (const c of real.claims) delete c.outcome;
});
const copy = (): Records => structuredClone(real);
const must = <T>(x: T | undefined): T => {
  if (x === undefined) throw new Error("nothing to test with");
  return x;
};
function check(s: Signal): void {
  s.ai_checks = ["google", "openai"].map((company) => ({
    ...{ id: `${s.id}-${company}`, signal: s.id, ai: company, company },
    ...{ on: "2026-12-29", of: mark(s), shows: "x", claims: [] },
    ...{ agrees: true, why: "x" },
  }));
}
/** Checked signals that fit nowhere. */
function loose(r: Records, n: number): Signal[] {
  const base = must(r.signals.find((s) => s.type === "event"));
  const added = Array.from({ length: n }, (_, i) => ({
    ...structuredClone(base),
    ...{ id: `sig-20270101-aaa${"bcdefg".charAt(i)}`, claims: [] },
    ...{ origin_id: `new-${String(i)}`, opened_on: "2027-01-05" },
    status: "proposed" as const,
  }));
  for (const s of added) check(s);
  r.signals.push(...added);
  return added;
}
const at = {
  today: "2027-01-06",
  week: "2027-01-04",
  scans: [] as string[],
  open: [] as string[],
};
const ids = (r: Records, more: Partial<typeof at> = {}): string[] =>
  reviews(r, { ...at, ...more }).map((j) => j.id);
const newClaim = (r: Records): Claim => {
  const c = { ...structuredClone(must(r.claims[0])), id: "brand-new" };
  c.relations = [];
  r.claims.push(c);
  return c;
};

describe("what claims and trends need", () => {
  it("asks for a new claim only when three checked signals fit nowhere", () => {
    const few = copy();
    loose(few, 2);
    expect(ids(few)).toEqual([]);
    const enough = copy();
    const added = loose(enough, 3);
    expect(ids(enough)).toEqual(["new-claim-2027-01-04"]);
    // The same signals aren't read again every week.
    const later = { today: "2027-01-13", week: "2027-01-11" };
    const scans = ["new-claim-2027-01-11"];
    expect(ids(enough, { ...later, scans })).toEqual([]);
    must(added[0]).origin_id = must(added[1]).origin_id;
    for (const s of added) check(s);
    expect(ids(enough)).toEqual([]);
  });

  it("waits with the monthly jobs until half of the signals are checked", () => {
    const r = copy();
    expect(ids(r)).toEqual([]);
    for (const s of r.signals) check(s);
    expect(ids(r)).toEqual(["tidy-2027-01", "trends-2027-01"]);
    expect(ids(r, { scans: ["tidy-2027-01"] })).toEqual(["trends-2027-01"]);
  });

  it("asks what happened when the year is over, with room for three cards", () => {
    const r = copy();
    for (const c of r.claims) c.by = 2030;
    expect(due(must(r.claims[0]), "2030-12-31")).toBe(false);
    expect(due(must(r.claims[0]), "2031-01-01")).toBe(true);
    const today = "2031-01-01";
    expect(ids(r, { today })).toHaveLength(3);
    expect(ids(r, { today, open: ["due-x", "tidy-2030-12"] })).toHaveLength(1);
    // The rereading of one trend is another job.
    expect(ids(r, { today, open: ["trend-x"] })).toHaveLength(3);
  });

  it("lists what doesn't fit", () => {
    const r = copy();
    const c = newClaim(r);
    const lists = new Map(hints(r));
    expect(lists.get("Claims with similar words and no link")?.[0]).toContain(
      c.id,
    );
    expect(lists.get("Claims with no link at all")?.join()).toContain(c.id);
  });
});

describe("what never goes in", () => {
  it("is a new claim without three origins and a fact", () => {
    const r = copy();
    const added = loose(r, 3);
    const c = newClaim(r);
    const link = { id: c.id, effect: "supports" as const, why: "x" };
    must(added[0]).claims = [link];
    must(added[1]).claims = [link];
    expect(unfit("new-claim-x", real, r)).toHaveLength(1);
    must(added[2]).claims = [link];
    expect(unfit("new-claim-x", real, r)).toEqual([]);
    for (const s of added) s.type = "opinion";
    expect(unfit("new-claim-x", real, r)).toHaveLength(1);
  });

  it("is a deleted claim, a small trend, or two at once", () => {
    const gone = copy();
    gone.claims.pop();
    expect(unfit("tidy-x", real, gone)[0]?.status).toContain("withdrawn");
    const r = copy();
    const t = { ...structuredClone(must(r.trends[0])), id: "new-trend" };
    r.trends.push(t);
    expect(unfit("trends-x", real, r)).toEqual([]);
    r.trends.push({ ...t, id: "other-trend" });
    expect(unfit("trends-x", real, r)[0]?.status).toContain("one new");
    t.claims = t.claims.slice(0, 2);
    expect(unfit("trends-x", real, r)[0]?.status).toContain("3 claims");
  });

  it("is an outcome too early, or without a fact", () => {
    const r = copy();
    const c = must(r.claims[0]);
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

  it("is a market that counts for a claim", () => {
    const r = copy();
    const s = must(r.signals.find((x) => x.type === "forecast"));
    s.origin_id = "market-x";
    const link = must(s.claims[0]);
    link.effect = "expects";
    expect(reviewProblems(r)).toHaveLength(1);
    s.claims = [{ ...link, effect: "context" }];
    expect(reviewProblems(r)).toEqual([]);
  });
});

it("shows a person the words of a new claim, and waits for a yes", () => {
  const r = copy();
  const c = newClaim(r);
  expect(claimPassages(real.claims, r.claims).map((p) => p.after)).toEqual([
    c.statement.en,
    `It's wrong if: ${c.wrong_if}`,
  ]);
  const now = copy();
  must(now.claims[0]).outcome = {
    ...{ answer: "it happened", on: "2041-01-02", why: "x", signals: [] },
  };
  expect(judge(release(real), release(now), []).lane).toBe(
    "waits for a yes or no",
  );
});
