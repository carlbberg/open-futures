import { describe, expect, it } from "vitest";
import { layers } from "./data";
import { BOTTOM, Steps, layerOf, rest, thingsIn, waterAt } from "./dive";
import { WORDS } from "./words";

describe("going down and up", () => {
  it("never leaves the sea", () => {
    expect([layerOf(-2), layerOf(1.4), layerOf(9)]).toEqual([0, 1, BOTTOM]);
  });

  it("stops at every layer, however hard somebody pulls", () => {
    expect(rest(1.1, 0, 1)).toBe(1);
    expect(rest(1.3, 0, 1)).toBe(2);
    expect(rest(0.7, 0, 1)).toBe(0);
    expect(rest(1.2, 1, 1)).toBe(2);
    expect(rest(0.8, -1, 1)).toBe(0);
    expect(rest(2.9, 6, 1)).toBe(2);
    expect(rest(3.1, 1, 3)).toBe(BOTTOM);
  });

  it("takes one long swipe on a trackpad as one step", () => {
    const steps = new Steps();
    let sum = 0;
    for (let t = 0; t < 1200; t += 16) sum += steps.take(30, t);
    expect(sum).toBe(1);
    expect(steps.take(-60, 2000)).toBe(-1);
  });

  it("takes a wheel that clicks slowly as one step for each click", () => {
    const steps = new Steps();
    expect([0, 900, 1800].map((t) => steps.take(100, t))).toEqual([1, 1, 1]);
  });
});

describe("the sea", () => {
  it("gets darker on the way down, and is clearer with the other story", () => {
    const light = (deep: number, other: number): number =>
      waterAt(deep, other).mid.reduce((a, b) => a + b, 0);
    for (let i = 0; i < BOTTOM; i++) {
      expect(light(i + 1, 0)).toBeLessThan(light(i, 0));
      expect(light(i, 1)).toBeGreaterThan(light(i, 0));
      expect(waterAt(i, 1).thick).toBeLessThan(waterAt(i, 0).thick);
    }
    const half = waterAt(0.5, 0).up[2];
    expect(half).toBeCloseTo(
      (waterAt(0, 0).up[2] + waterAt(1, 0).up[2]) / 2,
      6,
    );
  });
});

describe("the words", () => {
  it("has something to show in every layer, for both stories", () => {
    for (const d of layers.dives)
      for (const layer of [1, 2])
        for (const other of [false, true]) {
          const things = thingsIn(d, layer, other);
          expect(things.length).toBeGreaterThan(0);
          expect(things.length).toBeLessThanOrEqual(3);
        }
  });

  it("keeps the buttons and hints in both languages, in short sentences", () => {
    const all = (x: unknown): string[] =>
      typeof x === "string"
        ? [x]
        : typeof x === "function"
          ? []
          : Object.values(x as object).flatMap(all);
    const [en, pt] = [WORDS.en, WORDS["pt-BR"]];
    expect(all(pt.layers)).toHaveLength(all(en.layers).length);
    expect(pt.layers).toHaveLength(BOTTOM + 1);
    for (const w of [en, pt])
      for (const s of all(w).flatMap((t) => t.split(/(?<=[.?!])\s+/))) {
        expect(s.split(/\s+/).length, s).toBeLessThanOrEqual(18);
        expect(s).not.toContain("—");
      }
  });
});
