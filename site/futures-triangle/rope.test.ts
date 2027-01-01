import { describe, expect, it } from "vitest";
import {
  FORCES,
  REACH,
  RING,
  Ropes,
  corner,
  placeOf,
  way,
  within,
  type Point,
} from "./rope";

const far = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
/** Lets time pass until nothing moves. Says how many seconds that took. */
const rest = (r: Ropes, most = 20): number => {
  let t = 0;
  while (!r.asleep && t < most) {
    r.go(1 / 60);
    t += 1 / 60;
  }
  return t;
};
const held = (p: Point): Ropes => {
  const r = new Ropes();
  r.hold(p);
  rest(r);
  return r;
};

describe("the ropes", () => {
  it("start in the middle, at rest, and with no force ahead", () => {
    const r = new Ropes();
    expect(far(r.ring, { x: 0, y: 0 })).toBeLessThan(1e-6);
    expect(r.asleep).toBe(true);
    const tight = FORCES.map((f) => r.of(f).tight);
    expect(Math.max(...tight) - Math.min(...tight)).toBeLessThan(0.1);
  });

  it("follow the hand to each corner, and fall asleep there", () => {
    for (const f of FORCES) {
      const r = new Ropes();
      r.hold(corner(f));
      expect(rest(r)).toBeLessThan(8);
      expect(placeOf(r.ring)).toEqual({ at: "corner", force: f });
      // The ring stays where somebody lets go of it.
      const there = { ...r.ring };
      r.hold(null);
      rest(r);
      expect(placeOf(r.ring, { at: "corner", force: f })).toEqual({
        at: "corner",
        force: f,
      });
      expect(far(r.ring, there)).toBeLessThan(0.03);
    }
  });

  it("go slack on the side that wins, and tight on the others", () => {
    for (const f of FORCES) {
      const r = held(corner(f));
      const own = r.of(f);
      for (const x of r.ropes)
        if (x !== own) expect(x.tight).toBeGreaterThan(own.tight);
    }
  });

  it("never let the ring out of reach, however wild the hand is", () => {
    const r = new Ropes();
    for (let i = 0; i < 400; i++) {
      r.hold({ x: Math.sin(i * 7) * 9, y: Math.cos(i * 11) * 9 });
      r.go(i % 9 === 0 ? 3 : 1 / 60);
      expect(Math.hypot(r.ring.x, r.ring.y)).toBeLessThan(REACH * 1.3);
      for (const x of r.ropes)
        for (const n of x.at) expect(Number.isFinite(n)).toBe(true);
    }
    r.hold(null);
    expect(rest(r)).toBeLessThan(20);
  });

  it("move the same on a slow screen and on a fast one", () => {
    const at = (fps: number): Point => {
      const r = new Ropes();
      r.hold(corner("weight"));
      for (let i = 0; i < fps; i++) r.go(1 / fps);
      return r.ring;
    };
    expect(far(at(30), at(120))).toBeLessThan(0.004);
  });

  it("can jump to where they would come to rest", () => {
    const r = new Ropes();
    r.hold(corner("pull"));
    r.settle();
    expect(far(r.ring, held(corner("pull")).ring)).toBeLessThan(0.02);
  });
});

describe("the place of the ring", () => {
  it("has three corners, a middle, and what lies between", () => {
    expect(placeOf({ x: 0, y: 0 })).toEqual({ at: "middle" });
    for (const f of FORCES)
      expect(placeOf(corner(f))).toEqual({ at: "corner", force: f });
    const [a, b] = [way("push"), way("pull")];
    const p = { x: (a.x + b.x) * REACH * 0.8, y: (a.y + b.y) * REACH * 0.8 };
    const between = placeOf(within(p));
    expect(between.at).toBe("between");
    if (between.at === "between")
      expect([...between.forces].sort()).toEqual(["pull", "push"]);
  });

  it("doesn't flicker at an edge", () => {
    // From the middle outwards, a place that was reached holds on for a little.
    const w = way("pull");
    const on = (d: number): Point => ({ x: w.x * d, y: w.y * d });
    let edge = 0;
    while (placeOf(on(edge)).at !== "corner" && edge < REACH) edge += 0.0005;
    expect(edge).toBeLessThan(REACH);
    const there = placeOf(on(edge));
    expect(placeOf(on(edge - 0.002), there)).toEqual(there);
  });

  it("keeps a hand within reach", () => {
    const p = within({ x: 3, y: 4 });
    expect(Math.hypot(p.x, p.y)).toBeCloseTo(REACH);
    expect(within({ x: 0.01, y: 0 })).toEqual({ x: 0.01, y: 0 });
    expect(RING).toBeLessThan(REACH);
  });
});
