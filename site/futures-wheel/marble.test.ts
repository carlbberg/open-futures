import { describe, expect, it } from "vitest";
import { push, rosette, type Bands } from "./marble";

const bands: Bands = [
  [0.3, 1],
  [0.7, 0],
  [1, 2],
];
describe("ink on water", () => {
  it("leaves bands of the size we asked for", () => {
    const drops = rosette({ x: 0, y: 0 }, 2, bands, 0, 1);
    // The edge of the first drop, after the others pushed it out.
    const [first, ...rest] = drops;
    if (!first) throw new Error("no drop");
    const edge = rest.reduce((p, d) => push(p, d), { x: first.r, y: 0 });
    expect(edge.x).toBeCloseTo(2);
    expect(first.ink).toBe(2);
    // The ink of the middle band, and the clear water around it, came in one drop.
    expect(rest).toHaveLength(1);
    expect(rest[0]?.full).toBeCloseTo(0.3 ** 2 / 0.7 ** 2);
  });
  it("keeps the area of older ink", () => {
    const r = (x: number) =>
      push({ x, y: 0 }, { x: 0, y: 0, r: 1, ink: 1, full: 1, at: 0, lasts: 0 })
        .x;
    expect(r(3) ** 2 - r(2) ** 2).toBeCloseTo(5);
  });
  it("moves nothing before it happens", () => {
    const p = { x: 1, y: 1 };
    expect(
      push(p, { x: 0, y: 0, r: 1, ink: 1, full: 1, at: 5, lasts: 1 }, 2),
    ).toBe(p);
    expect(
      push(p, { x: 0, y: 0, dx: 1, dy: 0, r: 1, at: 5, lasts: 1 }, 2),
    ).toBe(p);
  });
});
