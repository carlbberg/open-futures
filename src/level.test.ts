import { describe, expect, it } from "vitest";
import type { ClaimEvidence, Sign } from "./level.js";
import { isFact, rate } from "./level.js";

const sign = (n: number, more: Partial<Sign> = {}): Sign => ({
  type: "event",
  effect: "supports",
  origin: `study-${String(n)}`,
  places: ["BR"],
  ...more,
});
const claim = (more: Partial<ClaimEvidence> = {}): ClaimEvidence => ({
  signals: [],
  lookedAgainst: false,
  forecasts: [],
  approved: false,
  ...more,
});
const three = [
  sign(1, { type: "survey" }),
  sign(2, { places: ["DE"] }),
  sign(3),
];
const series = (years: number): Sign =>
  sign(1, { type: "official_series", years });
const likely = claim({
  signals: [series(5), ...three.slice(1)],
  lookedAgainst: true,
  forecasts: ["a", "b"],
  approved: true,
});

describe("how far a claim has moved from speculation", () => {
  it.each<[string, ClaimEvidence, string]>([
    ["nothing", claim(), "speculative"],
    ["one signal", claim({ signals: [sign(1)] }), "speculative"],
    [
      "ten articles about one study",
      claim({ signals: Array.from({ length: 10 }, () => sign(1)) }),
      "speculative",
    ],
    [
      "many forecasts and no signal",
      claim({ forecasts: ["a", "b", "c", "d"], approved: true }),
      "speculative",
    ],
    [
      "views, whatever they say about the claim",
      claim({
        signals: (
          ["forecast", "plan", "opinion", "proposal", "scenario"] as const
        ).map((type, i) => sign(i, { type })),
        lookedAgainst: true,
        approved: true,
      }),
      "speculative",
    ],
    ["two signals", claim({ signals: [sign(1), sign(2)] }), "early signs"],
    [
      "three signals, one of them measured, in two places",
      claim({ signals: three, lookedAgainst: true }),
      "plausible",
    ],
    [
      "three signals, but nobody looked against it",
      claim({ signals: three }),
      "early signs",
    ],
    [
      "three signals from one place",
      claim({
        signals: three.map((s) => ({ ...s, places: ["BR"] })),
        lookedAgainst: true,
      }),
      "early signs",
    ],
    [
      "three events and nothing measured",
      claim({
        signals: three.map((s) => ({ ...s, type: "event" as const })),
        lookedAgainst: true,
      }),
      "early signs",
    ],
    ["everything", likely, "likely"],
    ["everything but a person", { ...likely, approved: false }, "plausible"],
    [
      "two articles about one forecast",
      { ...likely, forecasts: ["a", "a"] },
      "plausible",
    ],
    [
      "official figures over four years",
      { ...likely, signals: [series(4), ...three.slice(1)] },
      "plausible",
    ],
    [
      "official figures for one moment",
      { ...likely, signals: [series(0), ...three.slice(1)] },
      "plausible",
    ],
  ])("%s", (_, evidence, level) => {
    expect(rate(evidence).level).toBe(level);
  });

  it("tells facts from views", () => {
    expect(isFact("event")).toBe(true);
    expect(isFact("forecast")).toBe(false);
  });

  it("goes down when a signal points the other way, and says so", () => {
    const r = rate(
      claim({
        signals: [...three, sign(4, { effect: "weakens" })],
        lookedAgainst: true,
      }),
    );
    expect(r).toMatchObject({ level: "early signs", contested: true });
    expect(r.missing).toEqual(["1 more independent signal"]);
  });

  it("does not count context", () => {
    expect(
      rate(claim({ signals: [sign(1), sign(2, { effect: "context" })] })),
    ).toMatchObject({ level: "speculative", signals_for: 1 });
  });
});
