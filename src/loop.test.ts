import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { mark, standing } from "./checks.js";
import { jobs, monday } from "./jobs.js";
import { explain, judge, type Verdict } from "./lane.js";
import { cited, load, PARTS, type Records, type Signal } from "./records.js";
import { release } from "./release.js";
import { free, take } from "./take.js";

let real: Records;
beforeAll(() => {
  real = load(".");
  for (const s of real.signals) {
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
  const check = { ai: company, company, on: "2026-12-29", of: mark(s) };
  s.ai_checks = [
    ...(s.ai_checks ?? []),
    { ...check, shows: "x", claims: [], agrees, why: "x" },
  ];
}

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
    claim: string,
    effect: "supports" | "weakens",
  ): Signal => {
    const s = structuredClone(must(r.signals.find((x) => x.type === "study")));
    Object.assign(s, {
      id: "sig-new",
      origin_id: "new",
      claims: [{ id: claim, effect, why: "x" }],
    });
    r.signals.push(s);
    return s;
  };
  const claimAt = (level: string, contested = false): string =>
    must(
      release(real).claims.find(
        (c) =>
          c.level === level &&
          c.contested === contested &&
          c.missing.length === 1,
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
      release(real).claims.find((c) => c.missing[0]?.startsWith("3 more")),
    ).id;
    expect(after((r) => add(r, quiet, "supports")).blocked).toHaveLength(1);
    const v = after((r) => {
      const s = add(r, quiet, "supports");
      say(s, "a", true);
      say(s, "b", true);
    });
    expect([v.lane, v.blocked]).toEqual(["goes in by itself", []]);
  });

  it("asks when a claim goes up, and only tells when it goes down", () => {
    const up = after((r) => add(r, claimAt("speculative"), "supports"));
    expect(up.lane).toBe("waits for a yes or no");
    const down = after((r) => add(r, claimAt("early signs"), "weakens"));
    expect(down.lane).toBe("goes in by itself");
    expect(down.changes.filter((c) => c.tell).map((c) => c.what)).toEqual([
      expect.stringContaining("from early signs to speculative"),
      expect.stringContaining("now contested"),
    ]);
  });

  it("asks when evidence against a claim disappears", () => {
    const v = after((r) => {
      for (const s of r.signals)
        s.claims = s.claims.filter((c) => c.effect !== "weakens");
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
        Object.assign(must(r.claims[0]), {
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

  it("ignores records and written pages as files, because their effect counts", () => {
    const files = ["signals/2026/a.json", "pages/claims/a.md", "scans/a.md"];
    expect(after(() => undefined, files).lane).toBe("goes in by itself");
  });
});

describe("the queue", () => {
  const at = { today: "2026-12-29", company: "openai", links: {}, scans: [] };

  it("starts with the facts that the trends use", () => {
    const used = new Set(
      real.trends.flatMap((t) =>
        PARTS.flatMap((p) => t.text[p]).flatMap(cited),
      ),
    );
    const first = jobs(real, at).slice(0, used.size);
    expect(first.every((j) => used.has(j.id.slice(6, -7)))).toBe(true);
  });

  it("never gives a company its own check again, and puts a dispute first", () => {
    const r = copy();
    const s = must(r.signals.at(-1));
    say(s, "openai", false);
    expect(jobs(r, at).some((j) => j.id.includes(`check-${s.id}`))).toBe(false);
    expect(jobs(r, { ...at, company: "google" })[0]?.id).toBe(
      `check-${s.id}-google`,
    );
  });

  it("looks for evidence against as often as for", () => {
    const search = jobs(real, at).filter((j) => j.kind === "search");
    expect(search.slice(0, 3).map((j) => j.id.split("-")[0])).toEqual([
      "open",
      "against",
      "gap",
    ]);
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
    expect(take("gap-x", "openai", b, LATER)).toContain("is yours");
  });

  it("keeps a branch that has work on it", () => {
    const [a, b] = assistants();
    take("gap-x", "google", a);
    git(a, "commit", "-q", "--allow-empty", "-m", "Add a signal");
    git(a, "push", "-q", "origin", "HEAD:job/gap-x");
    expect(() => take("gap-x", "openai", b, LATER)).toThrow("is taken");
  });

  it("refuses to hide unsaved changes", () => {
    const [a] = assistants();
    writeFileSync(join(a, "new.txt"), "x");
    expect(() => take("gap-x", "google", a)).toThrow("Commit or remove");
  });
});
