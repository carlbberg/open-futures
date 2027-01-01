import { num } from "./num";
import type { Point } from "./rope";

/**
 * The camera of site/art/futures-triangle.py. The table is a rendered picture and the ropes are not, so both must be
 * seen from the same place. If one changes, the other one has to change too.
 */
export const SHOT = {
  at: [0, -0.8, 1.36],
  look: [0, 0.02, 0],
  /** Millimetres, on a sensor of 36. */
  lens: 46,
  shift: -0.12,
  stop: 1,
  aspect: 2048 / 1180,
} as const;
/** The way to the sun, and what it sheds, as in the script. */
export const SUN = unit([-0.66, 0.78, 0.7]);
export const SUNLIGHT = [14, 14 * 0.79, 14 * 0.54] as const;
/** The part of the table that table-where.webp shows: left, right, near, far. */
export const WHERE = [-1, 0.8, -0.8, 0.9] as const;

export type V3 = [number, number, number];
export function unit([x, y, z]: readonly [number, number, number]): V3 {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
}
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a: readonly number[], b: readonly number[]): number =>
  num(a, 0) * num(b, 0) + num(a, 1) * num(b, 1) + num(a, 2) * num(b, 2);

export const AHEAD = unit([
  SHOT.look[0] - SHOT.at[0],
  SHOT.look[1] - SHOT.at[1],
  SHOT.look[2] - SHOT.at[2],
]);
export const RIGHT = unit(cross(AHEAD, [0, 0, 1]));
export const UP = cross(RIGHT, AHEAD);
const ZOOM = (2 * SHOT.lens) / 36;
const FOCUS = Math.hypot(SHOT.at[0] - 0, SHOT.at[1] - 0, SHOT.at[2] - 0.04);

/** The part of the picture on the page: its middle and its size, from 0 to 1, from the top left. */
export interface Frame {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** Puts the middle of the table at a place on the page, as far as the picture reaches. */
export function frameFor(page: number, at: Point): Frame {
  const w = Math.min(1, page / SHOT.aspect);
  const h = Math.min(1, SHOT.aspect / page);
  const mid = onPlate([0, 0, 0.03]);
  const keep = (c: number, s: number): number =>
    Math.min(1 - s / 2, Math.max(s / 2, c));
  return {
    x: keep(mid.x - (at.x - 0.5) * w, w),
    y: keep(mid.y - (at.y - 0.5) * h, h),
    w,
    h,
  };
}

/** Where something is in the picture, from 0 to 1, from the top left. */
export function onPlate(p: V3): Point {
  const d: V3 = [p[0] - SHOT.at[0], p[1] - SHOT.at[1], p[2] - SHOT.at[2]];
  const far = dot(d, AHEAD);
  return {
    x: 0.5 + ((ZOOM * dot(d, RIGHT)) / far - 2 * SHOT.shift) / 2,
    y: 0.5 - (ZOOM * SHOT.aspect * dot(d, UP)) / far / 2,
  };
}
/** The same on the page, also from 0 to 1. */
export function onPage(p: V3, f: Frame): Point {
  const q = onPlate(p);
  return { x: (q.x - f.x) / f.w + 0.5, y: (q.y - f.y) / f.h + 0.5 };
}
/** The way that the eye looks through a place on the page. Not of length one: it is 1 deep. */
export function rayAt(x: number, y: number, f: Frame): V3 {
  const px = f.x + (x - 0.5) * f.w;
  const py = f.y + (y - 0.5) * f.h;
  const a = ((px - 0.5) * 2 + 2 * SHOT.shift) / ZOOM;
  const b = ((0.5 - py) * 2) / (ZOOM * SHOT.aspect);
  return [0, 1, 2].map(
    (i) => num(AHEAD, i) + num(RIGHT, i) * a + num(UP, i) * b,
  ) as V3;
}
/** What lies under a finger, at a height over the table. */
export function onTable(x: number, y: number, f: Frame, height: number): Point {
  const r = rayAt(x, y, f);
  const k = (height - SHOT.at[2]) / r[2];
  return { x: SHOT.at[0] + r[0] * k, y: SHOT.at[1] + r[1] * k };
}
/** From the world to the page, for the graphics card, column by column. */
export function matrix(f: Frame): Float32Array {
  const [near, end] = [0.4, 4];
  const row = (v: readonly number[], w = 0): number[] => [
    num(v, 0),
    num(v, 1),
    num(v, 2),
    w - dot(v, SHOT.at),
  ];
  const [r, u, a] = [row(RIGHT), row(UP), row(AHEAD)];
  // On the plate: x = ZOOM r / a - 2 shift, y = ZOOM aspect u / a. Then the part of it that is on the page.
  const [sx, sy] = [1 / f.w, 1 / f.h];
  const [ox, oy] = [(1 - 2 * f.x) / f.w, (2 * f.y - 1) / f.h];
  const x = r.map(
    (v, i) => sx * (ZOOM * v - 2 * SHOT.shift * num(a, i)) + ox * num(a, i),
  );
  const y = u.map((v, i) => sy * ZOOM * SHOT.aspect * v + oy * num(a, i));
  const k = (end + near) / (end - near);
  const z = a.map(
    (v, i) => k * v - (i === 3 ? (2 * end * near) / (end - near) : 0),
  );
  return new Float32Array(
    [0, 1, 2, 3].flatMap((i) => [num(x, i), num(y, i), num(z, i), num(a, i)]),
  );
}
/** How wide a point gets that is not in focus, as a part of the page's height: k * |1 - s * (a + b * y)|, y from the top. */
export function blur(f: Frame): { k: number; s: number; a: number; b: number } {
  const lens = SHOT.lens / 1000;
  const wide = lens ** 2 / (SHOT.stop * (FOCUS - lens)) / 0.036;
  // One over the depth of the table is a straight line on the page.
  const one = (y: number): number => rayAt(0.5, y, f)[2] / (0.02 - SHOT.at[2]);
  return {
    k: (wide * SHOT.aspect) / f.h,
    s: FOCUS,
    a: one(0),
    b: one(1) - one(0),
  };
}
