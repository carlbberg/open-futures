import type { Future, Zone } from "./data";

/** What the picture was made with. site/art/futures-cone.py writes it next to the pictures. */
export interface Slot {
  /** Where it shows in the picture, from 0 to 1: its middle, its highest point and its waterline. */
  x: number;
  top: number;
  foot: number;
  /** Where it stands on the water, in metres. We are at 0, 0 and look along y. */
  at: number[];
}
export interface Scene {
  aspect: number;
  half: number;
  horizon: number;
  eye: number;
  lamp: number[];
  light: Record<string, Slot>;
  edge: Record<string, Slot>;
  dark: Record<string, Slot>;
}
export interface Put {
  future: Future;
  slot: Slot;
}
/** Where the beam meets the water, as seen from the lamp: which way in radians, and how far in metres. */
export type Aim = readonly [way: number, far: number];

/** The things that a future takes first, so that a few of them spread over the whole sea. */
const FIRST: Record<Exclude<Zone, "dark">, string[]> = {
  light: ["pinnace", "buoy", "barrels", "bell", "stack", "pier"],
  edge: ["ship", "chest", "mark", "wreck", "ring", "teeth"],
};
/** The light never gets past here. Farther right lies the dark. */
export const LIMIT = 0.665;

const [lx, ly] = [0, 1];
export const aimAt = (s: Scene, at: readonly number[]): Aim => {
  const [x, y] = [
    (at[lx] ?? 0) - (s.lamp[lx] ?? 0),
    (at[ly] ?? 0) - (s.lamp[ly] ?? 0),
  ];
  return [Math.atan2(y, x), Math.hypot(x, y)];
};

/** Gives every future a thing to stand at. The data says which part of the sea, so a new level moves it. */
export function put(futures: Future[], s: Scene): Put[] {
  const zone = (z: "light" | "edge"): Put[] => {
    const all = futures.filter((f) => f.zone === z);
    const free = FIRST[z].flatMap((n) => s[z][n] ?? []);
    const used = free.slice(0, all.length);
    // Futures come with the highest level first, and that one gets the place nearest to the lamp.
    used.sort((a, b) => aimAt(s, a.at)[1] - aimAt(s, b.at)[1]);
    return all.flatMap((future, i) => {
      const slot = used[i % used.length];
      return slot ? [{ future, slot }] : [];
    });
  };
  const dark = futures.flatMap((future) => {
    const slot =
      future.zone === "dark" ? s.dark[future.thing ?? ""] : undefined;
    return slot ? [{ future, slot }] : [];
  });
  return [...zone("light"), ...zone("edge"), ...dark];
}

/** The place on the water behind a point of the picture. Near the horizon it stops, because light does too. */
export function water(s: Scene, x: number, y: number): [number, number] {
  const down = ((y - s.horizon) * 2 * s.half) / s.aspect;
  const d = Math.min(175, Math.max(22, s.eye / Math.max(1e-4, down)));
  return [(Math.min(LIMIT, Math.max(0.16, x)) - 0.5) * 2 * s.half * d, d];
}

/** How wide the beam is to each side, in radians. The drawing uses the same number. */
export const WIDE = 0.15;
/** How much of the beam reaches a place, from 0 to 1. The same sum stands in place.ts, in the shader. */
export function reach([way, far]: Aim, at: Aim): number {
  const side = Math.abs(at[0] - way) / WIDE;
  const long = Math.abs(at[1] - far) / (7 + 0.22 * far);
  return Math.exp(-(side ** 2.6)) * Math.exp(-(long ** 4));
}

/**
 * Where the beam goes for a finger at x, y. Close to a thing it goes to that thing, because the finger is often on
 * a mast or a sail, and the water behind it is far away.
 */
export function aim(s: Scene, x: number, y: number, slots: Slot[]): Aim {
  const free = aimAt(s, water(s, x, y));
  let best: Slot | null = null;
  let pull = 0;
  for (const slot of slots) {
    const dx = Math.abs(slot.x - x) / 0.034;
    const dy = Math.max(0, slot.top - 0.05 - y, y - slot.foot - 0.05) / 0.06;
    const p = 1 - Math.hypot(dx, dy);
    if (p > pull) [best, pull] = [slot, p];
  }
  if (!best) return free;
  const t = Math.min(1, pull * 2.2);
  const to = aimAt(s, best.at);
  return [free[0] + (to[0] - free[0]) * t, free[1] + (to[1] - free[1]) * t];
}
