import { describe, expect, it } from "vitest";
import { content } from "./structure.js";

describe("a change that goes straight into main", () => {
  it("may change how things look and work", () => {
    expect(
      content([
        "site/shared/options.ts",
        "docs/lenses.md",
        "src/tools.ts",
        "schema/cards.json",
        "skills/add-link/SKILL.md",
        ".github/workflows/check.yml",
        "AGENTS.md",
        "package.json",
        "pages/lenses/futures-wheel.md",
      ]),
    ).toEqual([]);
  });

  it("brings no content", () => {
    const files = [
      "signals/2026/sig-20261117-et79.json",
      "quotes/a.json",
      "predictions/a.json",
      "trends/a.json",
      "sources/nvidia.json",
      "answers/a.json",
      "lenses/futures-wheel/2026-12.json",
      "lenses/cards.json",
      "docs/source-check.md",
      "checks/exams.json",
      "improvements/a.json",
      "notes/a.json",
      "scans/a.md",
      "loop.json",
    ];
    expect(content(["site/home/main.ts", ...files])).toEqual(files);
  });

  it("takes a folder that it doesn't know for content", () => {
    expect(content(["stories/a.json"])).toEqual(["stories/a.json"]);
  });
});
