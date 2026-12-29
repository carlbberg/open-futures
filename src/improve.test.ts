import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  guard,
  helps,
  type Improvement,
  improvementProblems,
  lessons,
  type Note,
  ripe,
} from "./improve.js";
import { skillPassages } from "./week.js";

const note = (n: number, more: Partial<Note> = {}): Note => ({
  ...{ id: `note-20270101-aaa${String(n)}`, on: "2027-01-01" },
  ...{ skill: "search-signals", kind: "rule", about: `case-${String(n)}` },
  ...{ what: "x", ai: "Codex", company: "openai", solved: null },
  ...more,
});
type Trial = NonNullable<Improvement["trial"]>;
const trial = (results: Trial["cases"][number]["result"][]): Trial => ({
  by: "openai",
  on: "2027-01-27",
  cases: results.map((result, i) => ({
    ...{ about: `t-${String(i)}`, was: i < 3 ? "problem" : "fine" },
    ...{ result, why: "x" },
  })),
});
const good = trial(["better", "better", "same", "same", "same", "same"]);
const change = (more: Partial<Improvement> = {}): Improvement => ({
  ...{ id: "2027-01-29", on: "2027-01-27", by: "anthropic" },
  ...{ skill: "search-signals", problem: "x", change: "x" },
  evidence: [1, 2, 3].map((n) => note(n).id),
  ...{ better: "x", worse: "x", look_back_on: "2027-02-26" },
  ...{ status: "active", trial: good, result: null },
  ...more,
});
const notes = [note(1), note(2), note(3)];

describe("learning from mistakes", () => {
  it("needs three different cases that nobody solved or used", () => {
    const skills = (n: Note[], done: Improvement[] = []): string[] => [
      ...ripe(lessons(n, [], []), done).keys(),
    ];
    expect(skills(notes)).toEqual(["search-signals"]);
    expect(skills(notes.slice(1))).toEqual([]);
    expect(skills([note(1), note(2), note(3, { about: "case-1" })])).toEqual(
      [],
    );
    expect(skills([note(1), note(2), note(3, { solved: "#1" })])).toEqual([]);
    expect(skills(notes, [change({ status: "refused" })])).toEqual([]);
  });

  it("changes a skill again only after measuring the last change", () => {
    const more = [4, 5, 6].map((n) => note(n));
    const all = lessons([...notes, ...more], [], []);
    expect(ripe(all, [change()]).size).toBe(0);
    const result = {
      ...{ by: "openai", on: "2027-02-26", why: "x" },
      verdict: "helped" as const,
    };
    expect(ripe(all, [change({ result })]).size).toBe(1);
  });

  it("counts what a person or an exam caught", () => {
    const wrong = [1, 2].map((n) => ({
      ...{ on: "2027-01-01", signal: `sig-${String(n)}`, why: "x" },
    }));
    const exam = {
      ...{ id: "2027-01", on: "2027-01-05", company: "openai" },
      ...{ planted: 20, caught: 19, harmless: 10, false_alarms: 0 },
      missed: [{ signal: "sig-3", was: "a", became: "b" }],
    };
    expect([...ripe(lessons([], wrong, [exam]), []).keys()]).toEqual([
      "check-signals",
    ]);
  });
});

describe("one change to a skill", () => {
  it("must help half of the bad cases and spoil no good one", () => {
    expect(helps(good)).toBe(true);
    expect(
      helps(trial(["better", "same", "same", "same", "same", "same"])),
    ).toBe(false);
    expect(
      helps(trial(["better", "better", "better", "worse", "same", "same"])),
    ).toBe(false);
  });

  it("stays out until another company tried it", () => {
    expect(guard("improve-2027-01-29", [change()], [])).toEqual([]);
    expect(guard("improve-2027-01-29", [change({ trial: null })], [])).toEqual([
      { id: "improvement 2027-01-29", status: "nobody has tried it" },
    ]);
    expect(
      improvementProblems(notes, [
        change({ trial: { ...good, by: "anthropic" } }),
      ]),
    ).toEqual(["2027-01-29: another company has to try it"]);
    expect(improvementProblems(notes, [change()])).toEqual([]);
    expect(improvementProblems([], [change()])).toHaveLength(3);
  });

  it.each([
    "loop.json",
    "src/exam.ts",
    "docs/levels.md",
    "checks/exams.json",
    "skills/test-checker/SKILL.md",
    "skills/weekly-hour/SKILL.md",
    "skills/improve-skills/SKILL.md",
    "signals/2026/sig-x.json",
  ])("can't touch %s", (file) => {
    const files = ["skills/search-signals/SKILL.md", file];
    expect(guard("improve-2027-01-29", [change()], files)).toEqual([
      { id: file, status: "this loop may not change it" },
    ]);
  });

  it("shows the rule that changed", () => {
    expect(
      skillPassages(
        "s",
        "# A\n\n- One\n  thing.\n- Two.",
        "# A\n\n- One\n  thing.\n- Three.",
      ),
    ).toEqual([{ trend: "s", before: "- Two.", after: "- Three." }]);
  });
});

it.each(readdirSync("skills"))("keeps %s short", (skill) => {
  const text = readFileSync(join("skills", skill, "SKILL.md"), "utf8");
  expect(text.trim().split(/\s+/).length).toBeLessThanOrEqual(1200);
});
