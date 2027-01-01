import meta from "./place/places.json";
import type { Three } from "./sea";

export interface Light {
  name: string;
  url: string;
  /** What the brightest value of the picture stands for. */
  white: number;
  tint: Three;
}
export interface Place {
  lights: Light[];
  /** How near everything is, and how clear the water in front of it is. */
  far: string;
  clear: string;
  /** The same distance with more steps, where a net of light lies on the ground. */
  exact: string | null;
  /** True where the only light is a lamp. */
  dark: boolean;
  aspect: number;
  haze: number;
  /** How far away the closest thing is, in metres. */
  first: number;
  /** The camera that took the pictures, in metres. The surface is at a height of 0 in the first place. */
  eye: {
    at: Three;
    right: Three;
    up: Three;
    ahead: Three;
    lens: [number, number];
  };
  /** The way that the light of the sun goes. */
  ray: Three;
  /** The middle of the view, for a page of another shape than the pictures. */
  at: [number, number];
  /** Where the beams come from, on the page. */
  beam: [number, number];
  /** How fine the net of light on the ground is. */
  net: number;
  /** Where the other story shines, in the pictures. */
  mouth: Three;
  /** How many fish, with the old story and with the other one. */
  fish: [number, number];
  /** The middle of the school on the page, where it starts, and how large a fish is. */
  school: [number, number, number, number];
  /** Fish swim behind everything that is clearer than this. */
  before: number;
  /** Where the names of up to three things stand: x, y in the pictures, and how near. */
  tags: [number, number, number][];
}

const urls = import.meta.glob<string>("./place/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
const url = (name: string): string => {
  const u = urls[`./place/${name}.webp`];
  if (!u) throw new Error(`no picture ${name}`);
  return u;
};

const minus = (a: Three, b: Three): Three => [
  a[0] - b[0],
  a[1] - b[1],
  a[2] - b[2],
];
const cross = (a: Three, b: Three): Three => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Three): Three => {
  const n = Math.hypot(...a);
  return [a[0] / n, a[1] / n, a[2] / n];
};

type Name = keyof typeof meta;
interface Made {
  white: Record<string, number>;
  haze: number;
  near: number;
  size: [number, number];
  at: Three;
  look: Three;
  lens: number;
  ray: Three;
}
type Own = Pick<
  Place,
  "at" | "beam" | "net" | "mouth" | "fish" | "school" | "before" | "tags"
>;

const TINTS: Record<string, Three> = {
  left: [1, 0.93, 0.8],
  middle: [1, 0.93, 0.8],
  right: [1, 0.93, 0.8],
  story: [1.35, 0.72, 0.27],
};
function place(name: Name, own: Own): Place {
  const m = meta[name] as unknown as Made;
  const ahead = unit(minus(m.look, m.at));
  const right = unit(cross(ahead, [0, 0, 1]));
  const [w, h] = m.size;
  const wide = 36 / m.lens / Math.max(w, h);
  return {
    ...own,
    // At the surface, two more pictures come along: what the water mirrors, and how much of it there is.
    lights: [
      ...Object.entries(m.white),
      ...("mirror" in m.white ? [["mirrored", 1] as const] : []),
    ].map(([k, white]) => ({
      name: k,
      url: url(`${name}-${k}`),
      white,
      tint: TINTS[k] ?? [1, 1, 1],
    })),
    dark: "story" in m.white,
    far: url(`${name}-depth`),
    clear: url(`${name}-clear`),
    exact: urls[`./place/${name}-exact.webp`] ?? null,
    aspect: w / h,
    haze: m.haze,
    first: m.near,
    eye: {
      at: m.at,
      right,
      up: cross(right, ahead),
      ahead,
      lens: [w * wide, h * wide],
    },
    ray: m.ray,
  };
}

/** The four places, one set for wide pages and one for phones. */
export const placesFor = (tall: boolean): Place[] => (tall ? TALL : WIDE);

const WIDE: Place[] = [
  place("1", {
    at: [0.5, 0.5],
    beam: [0.7, -0.35],
    net: 1.6,
    mouth: [0, 0, 0],
    fish: [0, 46],
    school: [0.62, 0.7, 0.2, 0.012],
    before: 0.25,
    tags: [],
  }),
  place("2", {
    at: [0.5, 0.5],
    beam: [0.62, -0.4],
    net: 1.5,
    mouth: [0, 0, 0],
    fish: [9, 60],
    school: [0.66, 0.42, 0.6, 0.013],
    before: 0.45,
    tags: [
      [0.5, 0.24, 0.3],
      [0.62, 0.36, 0.2],
      [0.78, 0.6, 0.4],
    ],
  }),
  place("3", {
    at: [0.5, 0.5],
    beam: [0.38, -0.4],
    net: 0.55,
    mouth: [0, 0, 0],
    fish: [14, 70],
    school: [0.55, 0.5, 1.2, 0.011],
    before: 0.55,
    tags: [
      [0.42, 0.25, 0.2],
      [0.8, 0.13, 0.4],
      [0.6, 0.6, 0.3],
    ],
  }),
  place("4", {
    at: [0.5, 0.5],
    beam: [0.5, -0.4],
    net: 1,
    mouth: [0.53, 0.56, 0.6],
    fish: [0, 16],
    school: [0.55, 0.32, 0.4, 0.009],
    before: 0.5,
    tags: [],
  }),
];
const TALL: Place[] = [
  place("1t", {
    at: [0.5, 0.5],
    beam: [0.6, -0.25],
    net: 1.6,
    mouth: [0, 0, 0],
    fish: [0, 40],
    school: [0.5, 0.42, 0.2, 0.011],
    before: 0.25,
    tags: [],
  }),
  place("2t", {
    at: [0.5, 0.5],
    beam: [0.55, -0.25],
    net: 1.5,
    mouth: [0, 0, 0],
    fish: [8, 46],
    school: [0.55, 0.24, 0.6, 0.011],
    before: 0.45,
    tags: [
      [0.3, 0.15, 0.3],
      [0.73, 0.23, 0.2],
      [0.28, 0.36, 0.4],
    ],
  }),
  place("3t", {
    at: [0.5, 0.5],
    beam: [0.4, -0.25],
    net: 0.55,
    mouth: [0, 0, 0],
    fish: [12, 56],
    school: [0.45, 0.25, 1.2, 0.008],
    before: 0.55,
    tags: [
      [0.27, 0.45, 0.2],
      [0.62, 0.15, 0.4],
      [0.5, 0.42, 0.3],
    ],
  }),
  place("4t", {
    at: [0.5, 0.5],
    beam: [0.5, -0.3],
    net: 1,
    mouth: [0.5, 0.26, 0.6],
    fish: [0, 12],
    school: [0.5, 0.2, 0.4, 0.009],
    before: 0.5,
    tags: [],
  }),
];
