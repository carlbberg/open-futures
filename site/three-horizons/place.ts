import { between, MOMENTS, type Horizon } from "./time";

/** One value for each moment. */
type Track = readonly number[];
type Spot = readonly [x: Track, y: Track];
export interface Pictures {
  name: "wide" | "tall";
  /** Width by height. */
  aspect: number;
  /** What the brightest value of each picture stands for. site/art/three-horizons.py prints it. */
  white: readonly number[];
  /** How far down the valley lies, from 0 to 1. The mist goes there. */
  valley: number;
  /** Where the lights hang, from 0 to 1 in the picture, for the first, the second and the third of them. */
  spots: Record<Horizon, readonly Spot[]>;
}

const all = (x: number): Track => Array.from({ length: MOMENTS }, () => x);
/** For the old tree: until the night it stands, and then it lies. */
const falls = (stands: number, lies: number): Track =>
  Array.from({ length: MOMENTS }, (_, i) => (i < 4 ? stands : lies));
/** For the new one: from the grass up into the crown. */
const grows = (from: number, to: number): Track =>
  [0, 0.02, 0.05, 0.1, 0.2, 0.35, 0.6, 1].map((k) => from + (to - from) * k);

export const PLACES: Record<Pictures["name"], Pictures> = {
  wide: {
    name: "wide",
    aspect: 16 / 9,
    white: all(1),
    valley: 0.62,
    spots: {
      first: [
        [falls(0.16, 0.2), falls(0.2, 0.66)],
        [falls(0.34, 0.4), falls(0.33, 0.62)],
        [falls(0.2, 0.3), falls(0.6, 0.72)],
      ],
      second: [
        [all(0.44), all(0.78)],
        [all(0.57), all(0.6)],
        [all(0.33), all(0.86)],
      ],
      third: [
        [grows(0.8, 0.84), grows(0.76, 0.28)],
        [grows(0.7, 0.71), grows(0.74, 0.44)],
        [grows(0.9, 0.93), grows(0.74, 0.5)],
      ],
    },
  },
  tall: {
    name: "tall",
    aspect: 0.42,
    white: all(1),
    valley: 0.5,
    spots: {
      first: [
        [falls(0.3, 0.3), falls(0.36, 0.5)],
        [falls(0.36, 0.38), falls(0.41, 0.55)],
        [falls(0.26, 0.26), falls(0.46, 0.6)],
      ],
      second: [
        [all(0.32), all(0.46)],
        [all(0.38), all(0.52)],
        [all(0.26), all(0.58)],
      ],
      third: [
        [grows(0.68, 0.66), grows(0.52, 0.36)],
        [grows(0.78, 0.78), grows(0.53, 0.42)],
        [grows(0.88, 0.7), grows(0.525, 0.48)],
      ],
    },
  },
};

const pictures = import.meta.glob<string>("./place/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
/** The files of one view, from the first moment to the last: small ones for a quick start, or the real ones. */
export const files = (name: Pictures["name"], small: boolean): string[] =>
  Array.from({ length: MOMENTS }, (_, i) => {
    const url = pictures[`./place/${name}${small ? "-small" : ""}-${i}.webp`];
    if (!url) throw new Error(`no picture ${name} ${i}`);
    return url;
  });

/** Where a light hangs. */
export function spots(
  p: Pictures,
  h: Horizon,
  i: number,
  t: number,
): [number, number] {
  const s = p.spots[h][i];
  if (!s) throw new Error(`no place for light ${i + 1} in ${h}`);
  return [between(s[0], t), between(s[1], t)];
}

/** The colour of the air at each moment, in the light of the pictures. */
export const AIR: readonly (readonly number[])[] = Array.from(
  { length: MOMENTS },
  () => [0.3, 0.32, 0.38],
);
