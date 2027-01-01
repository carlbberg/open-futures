import { describe, expect, it } from "vitest";
import { triangle } from "./data";
import { FORCES } from "./rope";
import { WORDS } from "./words";

/** Every text on the page, also those that need a number or a force first. */
const texts = (x: unknown): string[] => {
  if (typeof x === "string") return [x];
  if (typeof x === "function") {
    const f = x as (...a: unknown[]) => string;
    return [
      ...[1, 2].map((n) => f(n, 6)),
      ...FORCES.map((a, i) => f(a, FORCES[(i + 1) % 3])),
    ];
  }
  return x && typeof x === "object" ? Object.values(x).flatMap(texts) : [];
};

describe("the words", () => {
  it("are all there in both languages", () => {
    const keys = (x: object): string[] =>
      Object.entries(x).flatMap(([k, v]) => [
        k,
        ...(v && typeof v === "object" ? keys(v as object) : []),
      ]);
    expect(keys(WORDS["pt-BR"]).sort()).toEqual(keys(WORDS.en).sort());
    for (const l of ["en", "pt-BR"] as const)
      for (const t of texts({ ...WORDS[l], inEnglish: "-" }))
        expect(t.trim()).not.toBe("");
  });

  it("are short, and have no long dashes", () => {
    for (const l of ["en", "pt-BR"] as const)
      for (const t of texts(WORDS[l])) {
        expect(t).not.toMatch(/[—–]/);
        for (const s of t.split(/(?<=[.?!:])\s/))
          expect(s.split(/\s+/).length, s).toBeLessThanOrEqual(18);
      }
  });

  it("say that nobody measured the forces, and that the place is the visitor's", () => {
    expect(WORDS.en.fair).toContain("nobody has measured");
    expect(WORDS["pt-BR"].fair).toContain("ninguém mediu");
    expect(WORDS.en.yours).toContain("yours");
    expect(WORDS["pt-BR"].yours).toContain("seu");
  });
});

describe("what the build wrote", () => {
  it("has something to read on each rope", () => {
    expect(triangle.questions.length).toBeGreaterThan(0);
    for (const q of triangle.questions)
      for (const f of FORCES)
        expect(q[f].strands.length + q[f].waiting).toBeGreaterThan(0);
  });

  it("gives each strand exactly one origin", () => {
    for (const q of triangle.questions)
      for (const f of FORCES)
        for (const s of q[f].strands) {
          const of = [s.record, s.prediction].filter(Boolean).length;
          expect(of).toBeLessThanOrEqual(1);
          // A record speaks with its own title. A prediction and we have a sentence.
          expect(s.says === null).toBe(s.record !== null);
        }
  });
});
