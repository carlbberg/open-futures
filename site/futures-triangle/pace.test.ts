import { describe, expect, it } from "vitest";
import { Pace } from "./pace";

/** Draws for a while, on a phone that takes this long for the whole picture, and never less than `least`. */
const draw = (cost: (l: Pace["level"]) => number, least = 0): Pace => {
  const p = new Pace();
  for (let i = 0; i < 200; i++) p.feed(Math.max(least, cost(p.level)));
  return p;
};

describe("the pace", () => {
  it("draws everything where that is fast enough", () => {
    expect(draw(() => 1 / 60).level).toEqual({ hair: 1, sharp: 1 });
  });
  it("leaves out fibres before it gets coarse", () => {
    const p = draw((l) => 0.01 + 0.02 * l.hair);
    expect(p.level.hair).toBeLessThan(1);
    expect(p.level.sharp).toBe(1);
  });
  it("gets coarser only where that helps", () => {
    expect(draw((l) => 0.05 * l.sharp ** 2).level.sharp).toBeLessThan(1);
  });
  it("gives everything back on a phone that saves power", () => {
    expect(draw(() => 0.01, 1 / 30).level).toEqual({ hair: 1, sharp: 1 });
  });
  it("doesn't count the time that a page was away", () => {
    const p = new Pace();
    for (let i = 0; i < 100; i++) p.feed(i % 5 ? 1 / 60 : 3);
    expect(p.level.hair).toBe(1);
  });
});
