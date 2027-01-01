import { describe, expect, it } from "vitest";
import { layers } from "./data";
import {
  BOTTOM,
  Pace,
  Steps,
  Swim,
  layerOf,
  rest,
  thingsIn,
  waterAt,
} from "./dive";
import { placesFor } from "./places";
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

  /** What a trackpad sends: a hold, and then a long tail that gets weaker. */
  const swipe = (strong: number, hold: number, from = 0): [number, number][] =>
    Array.from({ length: 250 }, (_, i): [number, number] => [
      from + i * 16,
      Math.round(strong * Math.exp(-Math.max(0, i * 16 - hold) / 325)),
    ]).filter(([, d]) => d > 0);
  const count = (all: [number, number][]): number => {
    const steps = new Steps();
    return all.reduce((n, [t, d]) => n + steps.take(d, t), 0);
  };
  it("takes a swipe with a long tail as one step, and two flicks as two", () => {
    for (const strong of [15, 60, 160, 240])
      for (const hold of [100, 500])
        expect(
          count(swipe(strong, hold)),
          `${String(strong)} ${String(hold)}`,
        ).toBe(1);
    for (const gap of [700, 1000])
      expect(
        count([
          ...swipe(60, 80).filter(([t]) => t < gap),
          ...swipe(60, 80, gap),
        ]),
      ).toBe(2);
    // A wheel that somebody turns without a stop is one movement too.
    expect(
      count(
        Array.from({ length: 28 }, (_, i): [number, number] => [i * 90, 100]),
      ),
    ).toBe(1);
  });

  it("starts slowly, ends slowly, and never goes past", () => {
    const swim = new Swim();
    const way = [0];
    for (let i = 0; i < 300; i++) way.push(swim.on(way.at(-1) ?? 0, 1, 1 / 60));
    const at = (i: number): number => way[i] ?? 0;
    expect(at(1) - at(0)).toBeLessThan((at(25) - at(24)) / 3);
    expect(Math.max(...way)).toBeLessThanOrEqual(1);
    expect(way.at(-1)).toBe(1);
  });

  it("keeps softer pictures only when they help", () => {
    const run = (dt: (sharp: number) => number): number => {
      const pace = new Pace(1.5);
      for (let i = 0; i < 1000; i++) pace.take(dt(pace.sharp));
      return pace.sharp;
    };
    expect(run(() => 1 / 60)).toBe(1.5);
    expect(run(() => 1 / 30)).toBe(1.5);
    expect(run((s) => 0.02 * s * s)).toBeLessThan(1.3);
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

describe("the scenes", () => {
  it("has its own things for every dive, and a name next to each of them", () => {
    for (const d of layers.dives)
      for (const tall of [true, false]) {
        const [top, systems, ways, story, other] = placesFor(tall, d.id);
        expect(top?.open).toBe(false);
        for (const other of [true, false]) {
          expect(systems?.tags.length).toBeGreaterThanOrEqual(
            thingsIn(d, 1, other).length,
          );
          expect(ways?.tags.length).toBeGreaterThanOrEqual(
            thingsIn(d, 2, other).length,
          );
        }
        // There is only one sea floor, and it is at the bottom.
        expect([systems?.exact, ways?.exact]).toEqual([null, null]);
        expect(story?.exact).toBeTruthy();
        expect(other?.exact).toBeTruthy();
      }
  });

  it("shows only the surface for a topic that has no scenes yet", () => {
    expect(placesFor(true, "nobody-made-this")).toHaveLength(1);
    expect(placesFor(false, null)).toHaveLength(1);
  });
});
