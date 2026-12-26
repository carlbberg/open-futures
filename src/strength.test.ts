import { describe, expect, it } from "vitest";
import type { Evidence } from "./strength.js";
import { verdict } from "./strength.js";

const today = "2026-12-26";
const claim = { world: true, lastChecked: today };
const e = (over: Partial<Evidence> = {}): Evidence => ({
  type: "study",
  effect: "supports",
  directness: "direct",
  origin: "a",
  whole: false,
  regions: ["World"],
  incomeGroups: ["all"],
  dataUntil: "2026-06-30",
  updateMonths: 12,
  ...over,
});
const say = (items: Evidence[], c = claim) => {
  const v = verdict(items, c, today);
  return `${v.direction}, ${v.strength}${v.contested ? ", contested" : ""}${v.stale ? ", stale" : ""}`;
};

describe("the evidence rule", () => {
  it.each<[string, Evidence[], string]>([
    ["nothing at all", [], "not enough evidence, none"],
    ["one study", [e()], "supported, weak"],
    [
      "ten articles on one study",
      Array.from({ length: 10 }, () => e()),
      "supported, weak",
    ],
    [
      "events only",
      [e({ type: "event" }), e({ type: "event", origin: "b" })],
      "not enough evidence, none",
    ],
    [
      "forecasts and opinions only",
      [e({ type: "forecast" }), e({ type: "opinion", origin: "b" })],
      "not enough evidence, none",
    ],
    [
      "indirect studies only",
      [e({ directness: "indirect" })],
      "not enough evidence, none",
    ],
    ["context only", [e({ effect: "context" })], "not enough evidence, none"],
    ["two studies", [e(), e({ origin: "b" })], "supported, medium"],
    [
      "one official series for the whole claim",
      [e({ type: "official_series", whole: true })],
      "supported, medium",
    ],
    [
      "one official series for a part",
      [e({ type: "official_series" })],
      "supported, weak",
    ],
    [
      "an official series and a study",
      [e({ type: "official_series", whole: true }), e({ origin: "b" })],
      "supported, strong",
    ],
    [
      "three studies with one method",
      [e(), e({ origin: "b" }), e({ origin: "c" })],
      "supported, medium",
    ],
    [
      "three originals with two methods",
      [e(), e({ origin: "b" }), e({ origin: "c", type: "survey" })],
      "supported, strong",
    ],
    ["evidence against", [e({ effect: "weakens" })], "against, weak"],
    [
      "both sides",
      [e(), e({ origin: "b", effect: "weakens" })],
      "mixed, weak, contested",
    ],
    [
      "both sides, one stronger",
      [
        e(),
        e({ origin: "b" }),
        e({ origin: "c", effect: "weakens", type: "survey" }),
      ],
      "mixed, medium, contested",
    ],
  ])("%s", (_, items, want) => {
    expect(say(items)).toBe(want);
  });

  it("needs two regions and two income groups to be strong about the world", () => {
    const one = { regions: ["Europe"], incomeGroups: ["high"] };
    const items = [
      e({ type: "official_series", whole: true, ...one }),
      e({ origin: "b", ...one }),
    ];
    expect(say(items)).toBe("supported, medium");
    expect(say(items, { ...claim, world: false })).toBe("supported, strong");
    const two = [
      ...items,
      e({ origin: "c", regions: ["Africa"], incomeGroups: ["low"] }),
    ];
    expect(say(two)).toBe("supported, strong");
  });

  it("goes stale with old data, or after six months without a look", () => {
    expect(say([e({ dataUntil: "2024-12-01" })])).toBe(
      "supported, weak, stale",
    );
    expect(say([e()], { ...claim, lastChecked: "2026-06-01" })).toBe(
      "supported, weak, stale",
    );
  });
});
