import { num } from "./num";
import { describe, expect, it } from "vitest";
import {
  SHOT,
  blur,
  frameFor,
  matrix,
  onPage,
  onPlate,
  onTable,
  type V3,
} from "./view";

const pages = [
  [1280, 760],
  [390, 440],
  [2560, 1000],
  [360, 300],
].map(([w = 1, h = 1]) => w / h);
const points: V3[] = [
  [0, 0, 0.05],
  [0.12, -0.1, 0.02],
  [-0.2, 0.16, 0],
];

describe("the camera", () => {
  it("finds under a finger what it shows there", () => {
    for (const page of pages) {
      const f = frameFor(page, { x: 0.6, y: 0.45 });
      for (const p of points) {
        const at = onPage(p, f);
        const q = onTable(at.x, at.y, f, p[2]);
        expect(q.x).toBeCloseTo(p[0], 6);
        expect(q.y).toBeCloseTo(p[1], 6);
      }
    }
  });

  it("draws the ropes where the picture of the table expects them", () => {
    for (const page of pages) {
      const f = frameFor(page, { x: 0.5, y: 0.5 });
      const m = matrix(f);
      for (const p of points) {
        const [x, y, , w] = [0, 1, 2, 3].map(
          (i) =>
            num(m, i) * p[0] +
            num(m, 4 + i) * p[1] +
            num(m, 8 + i) * p[2] +
            num(m, 12 + i),
        ) as [number, number, number, number];
        const at = onPage(p, f);
        expect((x / w + 1) / 2).toBeCloseTo(at.x, 4);
        expect((1 - y / w) / 2).toBeCloseTo(at.y, 4);
      }
    }
  });

  it("never shows more than the picture has, and never bends it", () => {
    for (const page of pages)
      for (const at of [
        { x: 0, y: 0 },
        { x: 0.5, y: 0.5 },
        { x: 1, y: 1 },
      ]) {
        const f = frameFor(page, at);
        expect(f.x - f.w / 2).toBeGreaterThanOrEqual(-1e-9);
        expect(f.x + f.w / 2).toBeLessThanOrEqual(1 + 1e-9);
        expect(f.y - f.h / 2).toBeGreaterThanOrEqual(-1e-9);
        expect(f.y + f.h / 2).toBeLessThanOrEqual(1 + 1e-9);
        expect((f.w * SHOT.aspect) / f.h).toBeCloseTo(page, 6);
      }
  });

  it("is in focus at the ring, and not at the edges", () => {
    const f = frameFor(SHOT.aspect, { x: 0.5, y: 0.5 });
    const b = blur(f);
    const soft = (y: number): number =>
      b.k * Math.abs(1 - b.s * (b.a + b.b * y));
    const ring = soft(onPlate([0, 0, 0.02]).y);
    expect(ring).toBeLessThan(soft(0));
    expect(ring).toBeLessThan(soft(1));
  });
});
