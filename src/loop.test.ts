import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { hard, lost, mark, standing } from "./checks.js";
import { jobs, monday, type OpenWork } from "./jobs.js";
import { explain, judge, type Verdict } from "./lane.js";
import {
  checkable,
  cited,
  futures,
  load,
  PARTS,
  type Records,
  type Signal,
} from "./records.js";
import { release } from "./release.js";
import { closed, type Exam, mark as markExam } from "./exam.js";
import { finish, free, take } from "./take.js";
import {
  passages,
  prepare,
  unargued,
  unwritten,
  type Week,
  weekPage,
} from "./week.js";

let real: Records;
beforeAll(() => {
  real = load(".");
  // The tests must not depend on what the loop did since they were written.
  real.weeks = [];
  real.notes = [];
  real.improvements = [];
  for (const c of futures(real))
    c.search_log = c.search_log.filter((l) => l.on < "2026-12-29");
  for (const s of checkable(real)) {
    delete s.ai_checks;
    s.checked_by = s.checked_on = null;
  }
});
const copy = (): Records => structuredClone(real);
const must = <T>(x: T | undefined): T => {
  if (x === undefined) throw new Error("nothing to test with");
  return x;
};
function say(s: Signal, company: string, agrees: boolean): void {
  const check = {
    id: `${s.id}-${company}`,
    signal: s.id,
    ai: company,
    company,
    on: "2026-12-29",
    of: mark(s),
  };
  s.ai_checks = [
    ...(s.ai_checks ?? []),
    { ...check, shows: "x", predictions: [], agrees, why: "x" },
  ];
}

describe("a summary", () => {
  it("has at most three sentences of at most 18 words", () => {
    expect(
      hard(
        "It has 2,080 hospitals. Use rose from 4.5 to 6.1 points. 'Yes.' It works.",
      ),
    ).toHaveLength(1);
    expect(hard("One. Two. Three.")).toEqual([]);
    expect(hard(`${"word ".repeat(19)}end.`)).toHaveLength(1);
    expect(hard(`${"word ".repeat(17)}end.`)).toEqual([]);
  });
});

describe("an answer", () => {
  it("is refused when the terminal ate a dollar amount", () => {
    expect(lost("It raised over 00 million, and closed.")).toBe(true);
    expect(lost("It leaves out the  billion valuation.")).toBe(true);
    expect(lost("It raised .5 billion.")).toBe(true);
    expect(
      lost(
        "It raised 600 million dollars. Use rose from 0.5 to 10.4%, for 1,526 adults.",
      ),
    ).toBe(false);
  });
});

describe("who stands behind a signal", () => {
  it.each<[string, [string, boolean][], string]>([
    ["nobody yet", [], "nobody"],
    ["one AI", [["a", true]], "one AI"],
    [
      "the same company twice",
      [
        ["a", true],
        ["a", true],
      ],
      "one AI",
    ],
    [
      "two companies",
      [
        ["a", true],
        ["b", true],
      ],
      "two AIs",
    ],
    [
      "one yes and one no",
      [
        ["a", true],
        ["b", false],
      ],
      "disputed",
    ],
    [
      "a third says yes",
      [
        ["a", true],
        ["b", false],
        ["c", true],
      ],
      "two AIs",
    ],
    [
      "a third says no",
      [
        ["a", true],
        ["b", false],
        ["c", false],
      ],
      "rejected",
    ],
    [
      "a change of mind",
      [
        ["a", false],
        ["b", true],
        ["a", true],
      ],
      "two AIs",
    ],
  ])("%s", (_, said, result) => {
    const s = must(copy().signals[0]);
    for (const [company, agrees] of said) say(s, company, agrees);
    expect(standing(s)).toBe(result);
  });

  it("never counts a company about its own page", () => {
    const branch = copy();
    const s = must(branch.signals[0]);
    s.source = "openai-research";
    say(s, "google", true);
    say(s, "openai", true);
    expect(standing(s)).toBe("one AI");
    const open = (company: string): string[] =>
      jobs(branch, {
        ...{ today: "2026-12-29", company, links: {}, scans: [], open: [] },
        ...{ stale: [], exams: ["2026-12"], lessons: [] },
      }).flatMap((j) => j.signals ?? []);
    expect(open("openai")).not.toContain(s.id);
    say(s, "anthropic", true);
    expect(standing(s)).toBe("two AIs");
  });

  it("ends when the signal changes", () => {
    const s = must(copy().signals[0]);
    say(s, "a", true);
    say(s, "b", true);
    s.summary = "Something else.";
    expect(standing(s)).toBe("nobody");
  });
});

describe("the lane of a change", () => {
  const after = (
    change: (r: Records) => void,
    files: string[] = [],
  ): Verdict => {
    const r = copy();
    change(r);
    return judge(release(real), release(r), files);
  };
  const add = (
    r: Records,
    prediction: string,
    effect: "supports" | "weakens",
  ): Signal => {
    const s = structuredClone(must(r.signals.find((x) => x.type === "study")));
    Object.assign(s, {
      id: "sig-new",
      origin_id: "new",
      predictions: [{ id: prediction, effect, why: "x" }],
    });
    r.signals.push(s);
    return s;
  };
  const predictionAt = (level: string, contested = false): string =>
    must(
      release(real).predictions.find(
        (c) =>
          c.level === level &&
          c.contested === contested &&
          c.missing.length === 1 &&
          c.missing[0]?.startsWith("1 more"),
      ),
    ).id;

  it("is the lightest when nothing changes", () => {
    expect(after(() => undefined)).toEqual({
      lane: "goes in by itself",
      changes: [],
      blocked: [],
    });
  });

  it("stops a new signal until two AIs from different companies agree", () => {
    const quiet = must(
      release(real).predictions.find((c) => c.missing[0]?.startsWith("3 more")),
    ).id;
    expect(after((r) => add(r, quiet, "supports")).blocked).toHaveLength(1);
    const v = after((r) => {
      const s = add(r, quiet, "supports");
      say(s, "a", true);
      say(s, "b", true);
    });
    expect([v.lane, v.blocked]).toEqual(["goes in by itself", []]);
  });

  it("asks from plausible on, and only tells below that or when it goes down", () => {
    const early = after((r) => add(r, predictionAt("speculative"), "supports"));
    expect(early.lane).toBe("goes in by itself");
    expect(early.changes.filter((c) => c.tell).map((c) => c.what)).toEqual([
      expect.stringContaining("to early signs"),
    ]);
    const up = after((r) => {
      const id = predictionAt("early signs");
      must(r.predictions.find((c) => c.id === id)).search_log.push({
        ...{ on: "2026-12-29", looked_for: "against", where: "x", found: "x" },
      });
      for (const place of ["AA", "BB"])
        Object.assign(add(r, id, "supports"), {
          ...{ id: place, origin_id: place, places: [place] },
        });
    });
    expect(up.changes.map((c) => c.what).join()).toContain("to plausible");
    expect(up.lane).toBe("waits for a yes or no");
    const down = after((r) => add(r, predictionAt("early signs"), "weakens"));
    expect(down.lane).toBe("goes in by itself");
    expect(down.changes.filter((c) => c.tell).map((c) => c.what)).toEqual([
      expect.stringContaining("from early signs to speculative"),
      expect.stringContaining("now contested"),
    ]);
  });

  it("asks when evidence against a prediction disappears", () => {
    const v = after((r) => {
      for (const s of r.signals)
        s.predictions = s.predictions.filter((c) => c.effect !== "weakens");
    });
    expect(v.lane).toBe("waits for a yes or no");
  });

  it.each<[string, (r: Records) => void, string[]]>([
    [
      "the text of a trend",
      (r) => {
        must(r.trends[0]).text.summary = ["Something else."];
      },
      [],
    ],
    [
      "a check signed by a person",
      (r) => {
        Object.assign(must(r.signals[0]), {
          checked_by: "x",
          checked_on: "2026-12-29",
        });
      },
      [],
    ],
    [
      "an approval",
      (r) => {
        Object.assign(must(r.predictions[0]), {
          approved_by: "x",
          approved_on: "2026-12-29",
        });
      },
      [],
    ],
    ["a script", () => undefined, ["src/level.ts"]],
    ["a workflow", () => undefined, [".github/workflows/check.yml"]],
    ["the instructions of an AI", () => undefined, ["skills/checker.md"]],
  ])("needs a person to read %s", (_, change, files) => {
    const v = after(change, files);
    expect(v.lane).toBe("a person reads it");
    expect(explain(v)).toContain("### A person reads");
  });

  it("asks when an idea finds somebody who predicts it, or a prediction loses its last quote", () => {
    const lost = after((r) => {
      const c = must(r.predictions.pop());
      r.ideas.push(c);
      r.quotes = r.quotes.filter(
        (q) => !q.predictions.some((l) => l.id === c.id),
      );
    });
    expect(lost.lane).toBe("waits for a yes or no");
    expect(lost.changes.map((c) => c.what).join()).toContain(
      "now only an idea",
    );
    const found = after((r) => {
      const c = must(r.ideas.shift());
      r.predictions.push(c);
      const q = structuredClone(must(r.quotes[0]));
      Object.assign(q, {
        ...{ id: "sig-new", type: "forecast" },
        predictions: [{ id: c.id, effect: "expects", why: "x" }],
      });
      say(q, "a", true);
      say(q, "b", true);
      r.quotes.push(q);
    });
    expect([found.lane, found.blocked]).toEqual(["waits for a yes or no", []]);
    expect(found.changes.map((c) => c.what).join()).toContain(
      "now a prediction",
    );
  });

  it("ignores records and written pages as files, because their effect counts", () => {
    const files = [
      "quotes/a.json",
      "ideas/a.json",
      "signals/2026/a.json",
      "pages/predictions/a.md",
      "scans/a.md",
    ];
    expect(after(() => undefined, files).lane).toBe("goes in by itself");
  });
});

describe("the queue", () => {
  const at = {
    today: "2026-12-29",
    company: "openai",
    links: {},
    scans: [],
    open: [],
    stale: [],
    exams: ["2026-12"],
    lessons: [],
  };

  const search = (r: Records, more: Partial<OpenWork> = {}): OpenWork => ({
    job: "gap-x",
    signals: r.signals,
    unchecked: [],
    waits: false,
    alone: false,
    by: "google",
    changes: [],
    passages: [],
    week: null,
    improvement: null,
    ...more,
  });

  it("gives ten old signals a day under one name, first the facts that the trends use", () => {
    const used = new Set(
      real.trends.flatMap((t) =>
        PARTS.flatMap((p) => t.text[p]).flatMap(cited),
      ),
    );
    const [round] = jobs(real, at);
    expect(round?.id).toBe("check-2026-12-29-openai");
    expect(round?.signals).toHaveLength(10);
    expect(round?.signals?.every((id) => used.has(id))).toBe(true);
  });

  it("counts the answers that wait on another branch", () => {
    const branch = copy();
    const [id = ""] = jobs(real, at)[0]?.signals ?? [];
    say(must(branch.signals.find((s) => s.id === id)), "openai", false);
    const open = [search(branch)];
    expect(jobs(real, { ...at, open })[0]?.signals).not.toContain(id);
    // The dispute is now the first thing for another company.
    expect(
      jobs(real, { ...at, company: "google", open })[0]?.signals?.[0],
    ).toBe(id);
  });

  it("hands a new signal from the finder to a second company, and a dispute to a third", () => {
    const branch = copy();
    const s = { ...must(branch.signals[0]), id: "sig-20261201-aaaa" };
    branch.signals = [s];
    const first = (company: string): string | undefined =>
      jobs(real, {
        ...at,
        company,
        open: [search(branch, { unchecked: [s.id] })],
      }).find((j) => j.onto === "gap-x")?.id;
    say(s, "google", true);
    expect(first("google")).toBeUndefined();
    expect(first("openai")).toBe("check-gap-x-openai");
    say(s, "openai", false);
    expect(first("openai")).toBeUndefined();
    expect(first("anthropic")).toBe("check-gap-x-anthropic");
    say(s, "anthropic", true);
    expect(standing(s)).toBe("two AIs");
    expect(first("anthropic")).toBeUndefined();
  });

  it("puts new signals before another company's round of old ones", () => {
    const open = ["check-2026-12-29-anthropic", "drop-aaaaaaaa"].map((job) => {
      const branch = copy();
      const s = { ...must(branch.signals[0]), id: "sig-20261201-aaaa" };
      branch.signals = [s];
      return search(branch, { job, unchecked: [s.id] });
    });
    expect(
      jobs(real, { ...at, open })
        .slice(0, 2)
        .map((j) => j.onto),
    ).toEqual(["drop-aaaaaaaa", "check-2026-12-29-anthropic"]);
  });

  it.each([{ waits: true }, { alone: true }])(
    "stops searching when too much waits to go in: %o",
    (ready) => {
      const some = (n: number): string[] =>
        jobs(real, {
          ...at,
          open: Array(n).fill(search(copy(), { signals: [], ...ready })),
        }).map((j) => j.kind);
      expect(some(20)).toContain("search");
      expect(some(21)).not.toContain("search");
    },
  );

  it("looks for evidence against as often as for", () => {
    const search = jobs(real, at).filter((j) => j.kind === "search");
    expect(search.slice(0, 4).map((j) => j.id.split("-")[0])).toEqual([
      "open",
      "views",
      "against",
      "gap",
    ]);
  });

  it("looks for a source of an idea, because it has no level to raise", () => {
    const ideas = new Set(real.ideas.map((c) => `gap-${c.id}`));
    const gaps = jobs(real, at).filter((j) => ideas.has(j.id));
    expect(gaps.length).toBeGreaterThan(0);
    for (const j of gaps) expect(j.what).toContain("a source that predicts");
  });

  it("asks for a repair when a page breaks, first when nobody ever opened it", () => {
    const [a, b] = [must(real.signals[0]), must(real.signals[1])];
    const gone = { result: "did not open" as const };
    const list = jobs(real, {
      ...at,
      links: {
        [a.id]: { ...gone, url: a.url, last_fine: "2026-12-01" },
        [b.id]: { ...gone, url: b.url, last_fine: null },
      },
    }).filter((j) => j.kind === "repair");
    expect(list.map((j) => j.id)).toEqual([`repair-${b.id}`, `repair-${a.id}`]);
  });

  it("knows the Monday of a week", () => {
    expect(["2026-12-28", "2026-12-29", "2027-01-03"].map(monday)).toEqual(
      Array(3).fill("2026-12-28"),
    );
  });
});

describe("taking a job", () => {
  const git = (cwd: string, ...args: string[]): string =>
    execFileSync("git", args, { cwd, encoding: "utf8", stdio: "pipe" });
  function assistants(): [string, string] {
    const root = mkdtempSync(join(tmpdir(), "take-"));
    git(root, "init", "-q", "--bare", "-b", "draft", "hub.git");
    const [a, b] = ["a", "b"].map((name) => {
      git(root, "clone", "-q", "hub.git", name);
      const dir = join(root, name);
      git(dir, "config", "user.name", name);
      git(dir, "config", "user.email", `${name}@example.org`);
      git(dir, "config", "commit.gpgsign", "false");
      return dir;
    });
    git(must(a), "commit", "-q", "--allow-empty", "-m", "Start");
    git(must(a), "push", "-q", "origin", "HEAD:draft");
    return [must(a), must(b)];
  }
  const LATER = Date.now() + 25 * 3_600_000;

  it("lets only one assistant have it, and frees it after a day without work", () => {
    const [a, b] = assistants();
    expect(take("gap-x", "google", a)).toContain("is yours");
    expect(() => take("gap-x", "openai", b)).toThrow("is taken");
    expect(free(["gap-x", "gap-y"], b)).toEqual(new Set(["gap-y"]));
    expect(free(["gap-x"], b, LATER)).toEqual(new Set(["gap-x"]));
    expect(take("gap-x", "openai", b, "", LATER)).toContain("is yours");
  });

  it("keeps a branch that has work on it", () => {
    const [a, b] = assistants();
    take("gap-x", "google", a);
    expect(() => finish(a)).toThrow("no work here");
    git(a, "commit", "-q", "--allow-empty", "-m", "Add a signal");
    finish(a);
    expect(() => take("gap-x", "openai", b, "", LATER)).toThrow("is taken");
  });

  it("sends a check back to the branch that it checks", () => {
    const [a, b] = assistants();
    take("gap-x", "google", a);
    git(a, "commit", "-q", "--allow-empty", "-m", "Add a signal");
    finish(a);
    take("check-gap-x-openai", "openai", b, "gap-x");
    git(b, "commit", "-q", "--allow-empty", "-m", "Check it");
    expect(finish(b)).toBe("Sent to job/gap-x.");
    git(a, "fetch", "-q", "--prune", "origin");
    expect(git(a, "log", "--format=%s", "origin/job/gap-x")).toMatch(
      /^Check it\n.*\nAdd a signal/,
    );
    expect(git(a, "branch", "-r")).not.toContain("check-gap-x");
  });

  it("refuses to hide unsaved changes", () => {
    const [a] = assistants();
    writeFileSync(join(a, "new.txt"), "x");
    expect(() => take("gap-x", "google", a)).toThrow("Commit or remove");
  });
});

describe("the answers of AIs", () => {
  const withAnswer = (change: object): Records => {
    const root = mkdtempSync(join(tmpdir(), "answers-"));
    for (const d of [
      "schema",
      "sources",
      "signals",
      "quotes",
      "predictions",
      "ideas",
      "trends",
    ])
      cpSync(d, join(root, d), { recursive: true });
    const s = must(real.signals[0]);
    const answer = {
      id: `${s.id}-openai`,
      signal: s.id,
      ...{ ai: "x", company: "openai", on: "2026-12-29", of: mark(s) },
      ...{ shows: "x", predictions: [], agrees: true, why: "x", ...change },
    };
    mkdirSync(join(root, "answers"));
    writeFileSync(
      join(root, "answers", `${answer.id}.json`),
      JSON.stringify(answer),
    );
    return load(root);
  };

  it("are read from their own files", () => {
    expect(standing(must(withAnswer({}).signals[0]))).toBe("one AI");
  });

  it("must name a real signal, and the right company", () => {
    expect(() => withAnswer({ signal: "sig-20200101-aaaa" })).toThrow(
      "unknown",
    );
    expect(() => withAnswer({ company: "google" })).toThrow("the id isn't");
  });
});

describe("the monthly exam", () => {
  const exam = (caught: number, planted = 20): Exam => ({
    ...{ id: "2027-01", on: "2027-01-05", company: "openai", planted, caught },
    ...{ harmless: 10, false_alarms: 0, missed: [] },
  });
  const on = { merge_by_itself: true };

  it("lets things in only after a pass, and closes again after a mistake", () => {
    expect(closed({ merge_by_itself: false }, [exam(20)], [])).toContain(
      "loop.json",
    );
    expect(closed(on, [], [])).toContain("no AI");
    expect(closed(on, [exam(5, 5)], [])).toContain("too short");
    expect(closed(on, [exam(17)], [])).toContain("17 of 20");
    expect(closed(on, [exam(18)], [])).toBeNull();
    const wrong = { on: "2027-01-08", signal: "sig-x", why: "x" };
    expect(closed(on, [exam(18)], [wrong])).toContain("sig-x");
    const next = { ...exam(20), on: "2027-02-02" };
    expect(closed(on, [exam(18), next], [wrong])).toBeNull();
  });

  it("counts planted mistakes, and false alarms on harmless changes", () => {
    const signals = copy().signals.slice(0, 4);
    const [a, b, c] = signals;
    must(a).summary = "Wrong.";
    must(b).published = "2001-01-01";
    must(c).title = "Another title";
    say(must(a), "openai", false);
    say(must(b), "openai", true);
    say(must(c), "openai", false);
    const result = markExam(
      "2027-01",
      "2027-01-05",
      real.signals,
      signals,
      signals,
      "anthropic",
    );
    expect(result).toMatchObject({
      ...{ company: "openai", planted: 2, caught: 1 },
      ...{ harmless: 1, false_alarms: 1 },
    });
    expect(result.missed.map((m) => m.signal)).toEqual([must(b).id]);
  });

  it("counts a correction or a deleted signal as caught", () => {
    const planted = copy().signals.slice(0, 4);
    const [a, b, c] = planted;
    must(a).summary = "Wrong.";
    must(b).summary = "Wrong too.";
    must(c).summary = "Wrong as well.";
    const after = structuredClone(planted).slice(1);
    must(after[0]).summary = "Right again.";
    for (const s of after) say(s, "openai", true);
    const result = markExam(
      ...(["2027-01", "2027-01-05", real.signals] as const),
      ...([planted, after, "anthropic"] as const),
    );
    expect(result).toMatchObject({ planted: 3, caught: 2, company: "openai" });
    expect(result.missed.map((m) => m.signal)).toEqual([must(c).id]);
  });

  it("is never answered by the company that wrote it, or by two companies", () => {
    const branch = copy();
    const s = must(branch.signals[0]);
    s.summary = "Wrong.";
    const unchecked = [s.id];
    const first = (company: string): string | undefined =>
      jobs(real, {
        ...{
          today: "2027-01-04",
          company,
          links: {},
          scans: [],
          stale: [],
          exams: [],
          lessons: [],
        },
        open: [
          {
            ...{
              job: "update-2027-01",
              by: "anthropic",
              signals: branch.signals,
            },
            ...{ unchecked, waits: false, alone: false },
            ...{ changes: [], passages: [], improvement: null, week: null },
          },
        ],
      }).find((j) => j.id.includes("2027-01") && !j.id.includes("-04"))?.id;
    expect(first("anthropic")).toBeUndefined();
    expect(first("openai")).toBe("check-update-2027-01-openai");
    say(s, "openai", false);
    expect(first("google")).toBe("score-2027-01");
    // When it is half done, only the company that began may go on.
    const other = must(branch.signals[1]);
    other.summary = "Wrong too.";
    unchecked.push(other.id);
    expect(first("google")).toBeUndefined();
    expect(first("openai")).toBe("check-update-2027-01-openai");
  });
});

describe("the weekly hour", () => {
  const week = (
    now: Records,
    open: Parameters<typeof prepare>[0]["open"] = [],
    weeks: Week[] = [],
  ): Week =>
    prepare({
      ...{ id: "2027-01-01", since: "a".repeat(40), until: "b".repeat(40) },
      ...{ writtenBy: "anthropic", before: real, now, open, weeks },
    });

  it("has cards for what waits, and only a list of what went in by itself", () => {
    const now = copy();
    const early = must(
      release(real).predictions.find((c) => c.level === "early signs"),
    );
    now.signals = now.signals.filter((s) => !early.signals.includes(s.id));
    const w = week(now, [
      {
        ...{ job: "gap-x", waits: true, passages: [] },
        changes: [
          {
            what: "x: from speculative to early signs",
            lane: "waits for a yes or no",
          },
        ],
      },
      { job: "gap-y", waits: false, changes: [], passages: [] },
    ]);
    expect(w.cards[0]).toMatchObject({ id: 1, job: "gap-x", kind: "decide" });
    expect(w.cards.some((c) => c.job === "gap-y")).toBe(false);
    expect(w.told.join()).toContain(`${early.id}: from early signs`);
    expect(w.told.join()).toContain(early.statement.en);
    expect(weekPage(w, now)).toContain("Already in");
    expect(unwritten(w)).toContain("the summary");
    expect(unargued(w)).toContain("card 1");
    expect(weekPage(w, now)).toContain("x: from speculative to early signs");
  });

  it("has at most five cards and three signals, and never the same signal twice", () => {
    const now = copy();
    for (const s of now.signals) {
      say(s, "a", true);
      say(s, "b", true);
    }
    const open = Array.from({ length: 12 }, (_, i) => ({
      ...{ job: `gap-${String(i)}`, waits: true, passages: [] },
      changes: [
        {
          what: `c${String(i)}: new prediction`,
          lane: "waits for a yes or no" as const,
        },
      ],
    }));
    const first = week(now, open);
    expect(first.cards).toHaveLength(5);
    expect(first.also).toHaveLength(7);
    expect(first.sample).toHaveLength(3);
    const seen = first.sample.map((s) => s.signal);
    expect(
      week(now, open, [first]).sample.some((s) => seen.includes(s.signal)),
    ).toBe(false);
  });

  it("shows only the paragraphs that changed", () => {
    const now = copy();
    const t = must(now.trends[0]);
    const old = must(t.text.now[0]);
    t.text.now[0] = "New words.";
    expect(passages(real.trends, now.trends)).toEqual([
      { trend: t.id, before: old, after: "New words." },
    ]);
  });

  it("goes from the writer to another company, and then to the person", () => {
    const page = { ...week(copy()), written_by: "anthropic" };
    page.cards = [
      {
        ...{ id: 1, job: null, kind: "decide", changes: ["x"], passages: [] },
        ...{ reason: "x", against: "", answer: null, note: "" },
      },
    ];
    const next = (
      company: string,
      w: Week | null,
      today = "2026-12-31",
    ): string[] =>
      jobs(real, {
        ...{
          today,
          company,
          links: {},
          scans: [],
          stale: [],
          exams: ["2026-12"],
          lessons: [],
        },
        open: w
          ? [
              {
                ...{
                  job: `week-${w.id}`,
                  by: "anthropic",
                  signals: [],
                  unchecked: [],
                },
                ...{
                  waits: true,
                  alone: false,
                  changes: [],
                  passages: [],
                  week: w,
                  improvement: null,
                },
              },
            ]
          : [],
      })
        .filter((j) => ["write", "argue", "hour"].includes(j.kind))
        .map((j) => j.id);
    expect(next("anthropic", null, "2026-12-30")).toEqual([]);
    expect(next("anthropic", null)).toEqual(["week-2027-01-01"]);
    expect(next("anthropic", page)).toEqual([]);
    expect(next("openai", page)).toEqual(["argue-2027-01-01"]);
    expect(next("openai", { ...page, argued_by: "openai" })).toEqual([
      "hour-2027-01-01",
    ]);
  });
});
