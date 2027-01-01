import { describe, expect, it } from "vitest";
import { valley } from "./data";
import { PLACES, spots } from "./place";
import {
  follow,
  haze,
  HORIZONS,
  horizonAt,
  LAST,
  PICTURES,
  push,
  share,
  STOP,
  veil,
  weights,
} from "./time";

const times = Array.from({ length: 71 }, (_, i) => i / 10);

describe("time in the valley", () => {
  it("adds two pictures at most, and always up to one", () => {
    for (const t of times) {
      const w = weights(t);
      expect(w).toHaveLength(PICTURES.length);
      expect(w.filter((x) => x > 0).length).toBeLessThanOrEqual(2);
      expect(w.reduce((a, b) => a + b)).toBeCloseTo(1);
    }
    expect(weights(3)[3]).toBe(1);
    expect(weights(-4)[0]).toBe(1);
    expect(weights(99).at(-1)).toBe(1);
  });

  it("shows one picture alone at rest, without mist in front of it", () => {
    for (let t = 0; t <= LAST; t++) {
      expect(weights(t)[PICTURES.findIndex((p) => p === t)]).toBe(1);
      expect(veil(t)).toBe(0);
      expect(haze(t)).toBe(0);
    }
  });

  it("never shows two sizes of a tree without mist", () => {
    for (let t = 3; t <= LAST; t += 0.01) {
      const two = weights(t).filter((x) => x > 0.02).length === 2;
      if (two && t < 4) expect(veil(t), String(t)).toBe(1);
      if (two && t > 5) expect(haze(t), String(t)).toBeGreaterThan(0.3);
    }
  });

  it("has all three horizons at every moment, only in different sizes", () => {
    for (const t of times)
      for (const h of HORIZONS) {
        expect(share[h](t)).toBeGreaterThan(0.05);
        expect(share[h](t)).toBeLessThanOrEqual(1);
      }
    expect(share.first(0)).toBeGreaterThan(share.third(0));
    expect(share.third(LAST)).toBeGreaterThan(share.first(LAST));
    for (const h of HORIZONS) expect(horizonAt(STOP[h])).toBe(h);
  });

  it("is heavy, arrives, and never swings back", () => {
    let m = { at: 0, speed: 0 };
    let steps = 0;
    while (m.at !== LAST && steps < 2000) {
      const next = push(m, LAST, 1 / 60);
      expect(next.at).toBeGreaterThanOrEqual(m.at);
      expect(next.at - m.at).toBeLessThan(0.03);
      m = next;
      steps++;
    }
    expect(m).toEqual({ at: LAST, speed: 0 });
    expect(steps / 60).toBeGreaterThan(4);
    expect(steps / 60).toBeLessThan(12);
  });

  it("stays under the hand that holds it", () => {
    let m = { at: 1, speed: 0 };
    for (let i = 0; i < 9; i++) m = follow(m, 6, 1 / 60);
    expect(m.at).toBeGreaterThan(5.7);
    expect(Math.abs(m.speed)).toBeLessThan(1.2);
    expect(follow(m, 6, 0)).toEqual(m);
  });
});

describe("the points of light", () => {
  it("has a place for every item, at every moment, inside the picture and apart", () => {
    for (const p of valley.parts)
      for (const [name, place] of Object.entries(PLACES))
        for (const t of times) {
          const at = HORIZONS.flatMap((h) =>
            p[h].map((_, i) => spots(place, h, i, t)),
          );
          for (const [x, y] of at) {
            expect(x, name).toBeGreaterThan(0.03);
            expect(x, name).toBeLessThan(0.97);
            expect(y, name).toBeGreaterThan(0.1);
            expect(y, name).toBeLessThan(0.9);
          }
        }
  });
});
