/** Time in the valley. It has no dates: 0 is the late evening, and the last moment is a clear morning. */
export const MOMENTS = 8;
export const LAST = MOMENTS - 1;
export const HORIZONS = ["first", "second", "third"] as const;
export type Horizon = (typeof HORIZONS)[number];

const clamp = (x: number, a: number, b: number): number =>
  Math.min(b, Math.max(a, x));
/** Goes softly from 0 to 1 between a and b. */
export const smooth = (a: number, b: number, x: number): number => {
  const k = clamp((x - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};

/** When each picture is seen alone. Two more stand between the last moments, so that the new tree grows in small steps. */
export const PICTURES = [0, 1, 2, 3, 4, 5, 5.5, 6, 6.5, 7] as const;
/** The night: here the standing tree and the fallen one change places, and nobody sees it. */
const NIGHT = 3;
/** From here on, something that is there for all to see changes its size. */
const DAWN = 5;

/** How much of each picture is seen. Never more than two, and together they are always 1. */
export function weights(t: number): number[] {
  const at = clamp(t, 0, LAST);
  const from = Math.max(
    0,
    PICTURES.findLastIndex((p, i) => p <= at && i < PICTURES.length - 1),
  );
  const [a, b] = [PICTURES[from] ?? 0, PICTURES[from + 1] ?? LAST];
  // The mist is thick for a short time only, so that is when one picture becomes the next.
  const [x, y] = a === NIGHT ? [0.36, 0.64] : a >= DAWN ? [0.25, 0.75] : [0, 1];
  const k = smooth(x, y, (at - a) / (b - a));
  return PICTURES.map((_, i) => (i === from ? 1 - k : i === from + 1 ? k : 0));
}

/** How thick the mist of the night is. At 1 it hides everything, and that is when the old tree falls. */
export const veil = (t: number): number =>
  smooth(NIGHT + 0.02, NIGHT + 0.32, t) *
  (1 - smooth(NIGHT + 0.68, NIGHT + 0.98, t));
/** How thick the mist of the morning is, around the new tree while it grows. At rest it is gone. */
export const haze = (t: number): number =>
  t <= DAWN || t >= LAST
    ? 0
    : smooth(0.04, 0.26, t % 1) * (1 - smooth(0.74, 0.96, t % 1));

/** The three curves of the method. None of them is ever zero: all three are here today. */
export const share: Record<Horizon, (t: number) => number> = {
  first: (t) => 0.1 + 0.82 * (1 - smooth(0.4, 5.6, t)),
  second: (t) => 0.24 + 0.38 * smooth(0, 3.6, t) * (1 - smooth(4.2, 7.6, t)),
  third: (t) => 0.07 + 0.85 * smooth(2.4, 7, t),
};

/** The horizon that the visitor is in. */
export const horizonAt = (t: number): Horizon =>
  t < 2.5 ? "first" : t < 5.5 ? "second" : "third";
/** Where each horizon is best seen. */
export const STOP: Record<Horizon, number> = { first: 0, second: 4, third: 7 };

export interface Motion {
  at: number;
  speed: number;
}
/** Moves time towards a moment like something heavy: slow to start, never too fast, and it doesn't swing back. */
export function push(m: Motion, to: number, seconds: number): Motion {
  const dt = Math.min(0.05, Math.max(0, seconds));
  const FAST = 1.15;
  const HEAVY = 4.4;
  const want = clamp((to - m.at) * 1.05, -FAST, FAST);
  const speed = m.speed + (want - m.speed) * (1 - Math.exp(-HEAVY * dt));
  const at = clamp(m.at + speed * dt, 0, LAST);
  if (Math.abs(to - at) < 0.004 && Math.abs(speed) < 0.02)
    return { at: to, speed: 0 };
  return { at, speed };
}

/** Time under a hand. It stays so close that the hand feels it, and keeps its speed for when it is let go. */
export function follow(m: Motion, to: number, seconds: number): Motion {
  const dt = Math.min(0.1, Math.max(0, seconds));
  if (dt === 0) return m;
  const at = clamp(to + (m.at - to) * Math.exp(-dt / 0.05), 0, LAST);
  return { at, speed: clamp((at - m.at) / dt, -1.15, 1.15) };
}

/** A value for each moment, read between two of them. */
export function between(values: readonly number[], t: number): number {
  const at = clamp(t, 0, values.length - 1);
  const i = Math.min(values.length - 2, Math.floor(at));
  const [a, b] = [values[i] ?? 0, values[i + 1] ?? values[i] ?? 0];
  return a + (b - a) * smooth(0, 1, at - i);
}
