import { existsSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LENSES, WORDS } from "./lenses";
import { WORLDS } from "./worlds";

/** From here, so it works from any folder. */
const from = (path: string): URL => new URL(path, import.meta.url);
const LANGS = ["en", "pt-BR"] as const;

describe("the index", () => {
  it("opens every lens that is built", () => {
    for (const id of readdirSync(from("../../lenses"))) {
      const lens = LENSES.find((l) => l.id === id);
      expect(lens?.href, `${id} has no way in`).toBe(`./${id}/`);
      expect(existsSync(from(`../${id}/index.html`))).toBe(true);
    }
  });

  it("says that the others are ideas, and never links to a page that isn't there", () => {
    for (const l of LENSES)
      if (l.href?.startsWith("./"))
        expect(existsSync(from(`../${l.href}index.html`)), l.id).toBe(true);
      else if (!l.href) expect(l.state, l.id).toBeUndefined();
  });

  it("has a world for each one, and each only once", () => {
    expect(LENSES.map((l) => l.id).sort()).toEqual(Object.keys(WORLDS).sort());
  });

  it("asks one question each, in sentences of at most 18 words", () => {
    for (const lang of LANGS) {
      const questions = LENSES.map((l) => l.question[lang]);
      expect(new Set(questions).size).toBe(LENSES.length);
      const texts = [
        ...LENSES.flatMap((l) => [l.question[lang], l.line[lang]]),
        ...Object.values(WORDS[lang]).filter((x) => typeof x === "string"),
      ];
      for (const s of texts.flatMap((x) => x.split(/(?<=[.?!])\s+/)))
        expect(s.split(/\s+/).length, s).toBeLessThanOrEqual(18);
    }
  });
});
