/**
 * The mathematics of ink on water. A new drop pushes everything around it outwards, and the area
 * of the older ink never changes. That is why rings stay rings, and why two patterns fold around
 * each other. The shader in water.ts runs the same steps backwards for each point of the picture.
 */
export interface Drop {
  x: number;
  y: number;
  r: number;
  /** An index in the palette. 0 is clear water. */
  ink: number;
  /** The part of its area that holds the ink. The rest, on the outside, is clear water. */
  full: number;
  /** When it starts to spread, and for how long, in seconds. */
  at: number;
  lasts: number;
  /** The spot it was dropped on. A spot isn't moved by its own ink. */
  of?: string;
}
/** A finger through the water. */
export interface Stir {
  x: number;
  y: number;
  dx: number;
  dy: number;
  /** How far the pull reaches. */
  r: number;
  at: number;
  lasts: number;
}
export type Op = Drop | Stir;
export interface Point {
  x: number;
  y: number;
}
export const isDrop = (o: Op): o is Drop => "ink" in o;

const spread = (t: number): number => 1 - (1 - t) ** 3;
/** The size of a drop at one moment. */
export const sizeAt = (d: Drop, now: number): number =>
  now >= d.at + d.lasts
    ? d.r
    : now <= d.at
      ? 0
      : d.r * spread((now - d.at) / d.lasts);

/** How much of a stroke has happened at one moment, from 0 to 1. */
export const strokeAt = (s: Stir, now: number): number =>
  now >= s.at + s.lasts ? 1 : now <= s.at ? 0 : spread((now - s.at) / s.lasts);

/** Where a point goes when one thing happens to the water. */
export function push(p: Point, o: Op, now = Infinity): Point {
  const x = p.x - o.x;
  const y = p.y - o.y;
  const far = x * x + y * y;
  if (!isDrop(o)) {
    const done = strokeAt(o, now);
    if (done === 0) return p;
    const pull = done * Math.exp(-far / (o.r * o.r));
    return { x: p.x + o.dx * pull, y: p.y + o.dy * pull };
  }
  const r = sizeAt(o, now);
  if (r === 0 || far === 0) return p;
  const k = Math.sqrt(1 + (r * r) / far);
  return { x: o.x + x * k, y: o.y + y * k };
}

/** The outer edge of each band, from the centre outwards, and its ink. */
export type Bands = [edge: number, ink: number][];

/**
 * The drops that leave these bands behind. The first drop ends up on the outside, and each later
 * one adds its own area in the middle. Clear water around a band comes in the same drop.
 */
export function rosette(
  at: Point,
  radius: number,
  bands: Bands,
  start: number,
  lasts: number,
): Drop[] {
  const drops: Drop[] = [];
  let inner = 0;
  for (let i = 0; i < bands.length; i++) {
    const [edge, ink] = bands[i] ?? [0, 0];
    const after = bands[i + 1];
    const clear = ink !== 0 && after?.[1] === 0;
    if (clear) i++;
    const outer = clear ? after[0] : edge;
    const area = outer * outer - inner * inner;
    drops.unshift({
      ...at,
      r: radius * Math.sqrt(area),
      ink,
      full: (edge * edge - inner * inner) / area,
      at: start,
      lasts,
    });
    inner = outer;
  }
  return drops.map((d, i) => ({ ...d, at: start + i * lasts * 0.2 }));
}
