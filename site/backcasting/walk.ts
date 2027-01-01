/**
 * The walk, without any drawing: where somebody stands, what they look at, and how bright each lamp is. `s` is the
 * place on the way. 0 is the far end, in the future. Then comes one stop for each sign, one for the sign that would say
 * no, and the last one is today. The camera always looks ahead, so the walk goes backwards.
 */
import type { Light, Way } from "./data";

export type Station = "E" | "A" | "B" | "C";
/** From the far end to today. */
export const STATIONS: Station[] = ["E", "A", "B", "C"];
/** The road was built with this many lamps. Lamp 1 is the last one before today. */
export const LAMPS = 6;

export type Stop =
  | { at: "end" }
  | { at: "sign"; i: number; lamp: number }
  | { at: "against" }
  | { at: "today" };

/** With fewer signs than lamps, the farthest lamps stay dark and have no name. */
export function stopsOf(way: Way): Stop[] {
  const signs = way.signs.slice(0, LAMPS);
  return [
    { at: "end" },
    ...signs.map((_, i): Stop => ({
      at: "sign",
      i,
      lamp: signs.length - i,
    })),
    { at: "against" },
    { at: "today" },
  ];
}

export type Aim = "home" | "no" | "all" | `lamp${number}`;
export interface Shot {
  station: Station;
  aim: Aim;
  zoom: number;
}
export function shotOf(stop: Stop): Shot {
  if (stop.at === "end") return { station: "E", aim: "home", zoom: 1.1 };
  if (stop.at === "against") return { station: "C", aim: "no", zoom: 1.5 };
  if (stop.at === "today") return { station: "C", aim: "all", zoom: 1 };
  return {
    station: stop.lamp > 4 ? "A" : stop.lamp > 2 ? "B" : "C",
    aim: `lamp${stop.lamp}`,
    zoom: stop.lamp % 2 ? 1.04 : 1.3,
  };
}

type Two = [x: number, y: number];
/** What the walk has to know about the pictures and the page. */
export interface World {
  places: Record<
    Station,
    {
      aspect: number;
      /** How large a metre is at the front door, as a part of the width of the picture. */
      metre: number;
      spots: Record<string, [x: number, y: number, n: number]>;
    }
  >;
  /** Width by height of the page. */
  page: number;
  /** Where on the page the subject should be, from 0 to 1. */
  goal: Two;
  /** The part of a picture that is kept at its edges, so that the eye can move. */
  room: number;
}
export interface Layer {
  station: Station;
  opacity: number;
  zoom: number;
  /** The middle of what is seen. */
  at: Two;
}

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const both = (a: Two, b: Two, t: number): Two => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
];

/** How much of a picture is seen: the same sum as in site/shared/plate.ts. */
export function seen(w: World, s: Station, zoom: number): Two {
  const { aspect } = w.places[s];
  const part = (1 - w.room) / zoom;
  return [
    Math.min(1, w.page / aspect) * part,
    Math.min(1, aspect / w.page) * part,
  ];
}
/** The page never goes past the edge of a picture. */
function inside(at: Two, size: Two, room: number): Two {
  const keep = (c: number, s: number): number =>
    Math.min(1 - s / 2 - room / 2, Math.max(s / 2 + room / 2, c));
  return [keep(at[0], size[0]), keep(at[1], size[1])];
}
/** Puts a thing of the picture at a place on the page, as well as the edges allow. */
export function over(
  w: World,
  s: Station,
  zoom: number,
  aim: Aim,
  to: Two = w.goal,
): Two {
  const p = aim === "all" ? undefined : w.places[s].spots[aim];
  const size = seen(w, s, zoom);
  return inside(
    p
      ? [p[0] - (to[0] - 0.5) * size[0], p[1] - (to[1] - 0.5) * size[1]]
      : [0.5, 0.5],
    size,
    w.room,
  );
}
/** Where a thing is on the page. */
export function onPage(w: World, l: Omit<Layer, "opacity">, aim: Aim): Two {
  const p = w.places[l.station].spots[aim] ?? [0.5, 0.5, 0];
  const size = seen(w, l.station, l.zoom);
  return [(p[0] - l.at[0]) / size[0] + 0.5, (p[1] - l.at[1]) / size[1] + 0.5];
}
/** How much nearer the house is at one place than at another. */
const nearer = (w: World, far: Station, near: Station): number =>
  w.places[far].metre / w.places[near].metre;
/** How large the house is, on a scale where each step of the walk adds as much. */
const sizeOf = (w: World, s: Station, zoom: number): number =>
  Math.log(nearer(w, s, "C") * zoom);

/** A view that a longer walk starts from or ends at. */
export interface Pose {
  /** How near the house looks. */
  size: number;
  /** How much each picture covers the ones behind it. */
  opacity: Partial<Record<Station, number>>;
  at: Partial<Record<Station, Two>>;
}
export function poseFrom(w: World, layers: Layer[]): Pose {
  const back = layers[0] as Layer;
  const far = STATIONS.indexOf(back.station);
  return {
    size: sizeOf(w, back.station, back.zoom),
    opacity: Object.fromEntries(
      STATIONS.map((s, i) => [
        s,
        i <= far ? 1 : (layers.find((l) => l.station === s)?.opacity ?? 0),
      ]),
    ),
    at: Object.fromEntries(layers.map((l) => [l.station, l.at])),
  };
}
export function poseOf(w: World, stop: Stop): Pose {
  const { station, aim, zoom } = shotOf(stop);
  return poseFrom(w, [
    { station, zoom, opacity: 1, at: over(w, station, zoom, aim) },
  ]);
}

/**
 * One step between two stops. Where two pictures meet, the house of the near one lies exactly on the house of the far one,
 * and only when the picture covers all does the look turn to the next lamp.
 */
export function look(w: World, stops: Stop[], s: number): Layer[] {
  const held = (l: Layer): Layer => ({
    ...l,
    at: inside(l.at, seen(w, l.station, l.zoom), w.room),
  });
  const last = stops.length - 1;
  const i = Math.min(last, Math.max(0, Math.floor(s)));
  const t = i === last ? 0 : Math.max(0, s - i);
  const a = shotOf(stops[i] as Stop);
  const from = over(w, a.station, a.zoom, a.aim);
  if (t < 0.001)
    return [{ station: a.station, opacity: 1, zoom: a.zoom, at: from }];
  const b = shotOf(stops[i + 1] as Stop);
  const to = over(w, b.station, b.zoom, b.aim);
  if (a.station === b.station)
    return [
      held({
        station: a.station,
        opacity: 1,
        zoom: mix(a.zoom, b.zoom, t),
        at: both(from, to, t),
      }),
    ];
  const zoom = mix(a.zoom, 1, smooth(0, JOINED, t));
  const back = held({
    station: a.station,
    opacity: 1,
    zoom,
    at: both(from, over(w, a.station, zoom, "home"), smooth(0, JOINED, t)),
  });
  const same = nearer(w, a.station, b.station) * zoom;
  const turn = smooth(JOINED, 1, t);
  const now = mix(same, b.zoom, turn);
  const pinned = over(w, b.station, now, "home", onPage(w, back, "home"));
  return [
    back,
    held({
      station: b.station,
      opacity: smooth(0.06, JOINED, t),
      zoom: now,
      at: both(pinned, to, turn),
    }),
  ];
}
/** The part of a step after which the next picture covers the last one. */
export const JOINED = 0.55;

/** How long a walk takes, in seconds. All the way from today to the far end takes the longest. */
export const seconds = (steps: number): number => 1.6 + 0.5 * Math.abs(steps);
/** Starts and stops softly, and keeps the same pace in between. */
export function pace(p: number): number {
  const soft = 0.22;
  const q = Math.min(1, Math.max(0, p));
  const half = (x: number): number =>
    x < soft ? (x * x) / (2 * soft) : x - soft / 2;
  return (q < 0.5 ? half(q) : 1 - soft - half(1 - q)) / (1 - soft);
}

/**
 * A walk past several stops. The eyes stay on the house, and it only ever grows or only ever shrinks. `p` goes from 0 to 1,
 * at the same pace.
 */
export function stroll(w: World, from: Pose, to: Pose, p: number): Layer[] {
  const size = mix(from.size, to.size, p);
  const zoomAt = (s: Station, z = size): number =>
    Math.exp(z - sizeOf(w, s, 1));
  const farther = (s: Station): Station | undefined =>
    STATIONS[STATIONS.indexOf(s) - 1];
  /** Where a picture looks: first at the last stop, then at the house, and at the end at the next stop. */
  const middle = (s: Station): Two => {
    const zoom = Math.max(1, zoomAt(s));
    let at = over(w, s, zoom, "home");
    const far = farther(s);
    if (far) {
      // Before the next place comes, the house goes to where that place will show it.
      const there = {
        station: far,
        zoom: Math.max(1, zoomAt(far)),
        at: middle(far),
      };
      const met = over(w, s, zoom, "home", onPage(w, there, "home"));
      at = both(at, met, smooth(1, nearer(w, far, s), zoom));
    }
    const [a, b] = [from.at[s], to.at[s]];
    if (a) at = both(a, at, smooth(0, 0.25, p));
    if (b) at = both(at, b, smooth(0.72, 1, p));
    return inside(at, seen(w, s, zoom), w.room);
  };
  /** How much a picture covers the one behind it. That one has to be large enough to fill the page first. */
  const covers = (s: Station): number => {
    const far = farther(s);
    if (!far || zoomAt(far) < 1) return 1;
    const full = Math.min(
      1.1,
      ...[from, to].map((x) => zoomAt(far, x.size)).filter((z) => z > 1.001),
    );
    return Math.max(
      1 - smooth(1, full, zoomAt(far)),
      (from.opacity[s] ?? 0) * (1 - smooth(0.15, 0.4, p)),
      (to.opacity[s] ?? 0) * smooth(0.6, 0.8, p),
    );
  };
  let layers: Layer[] = [];
  for (const station of STATIONS) {
    const opacity = covers(station);
    if (zoomAt(station) < 0.9999 || opacity < 0.002) continue;
    if (opacity > 0.998) layers = [];
    layers.push({
      station,
      opacity: layers.length ? opacity : 1,
      zoom: Math.max(1, zoomAt(station)),
      at: middle(station),
    });
  }
  return layers;
}

/** How bright a lamp is now. A steady flame breathes a little. One that waits for a check catches and fades. */
export function flame(light: Light, t: number, seed: number): number {
  if (light === "dark") return 0;
  const n = (f: number): number => Math.sin(t * f + seed * 7.3);
  if (light === "burns") return 1 + 0.03 * n(2.1) + 0.02 * n(5.3);
  const catches = Math.max(0, 0.45 * n(0.9) + 0.35 * n(2.3) + 0.2 * n(6.1));
  return 0.05 + 0.3 * catches ** 1.4;
}
/** The same for somebody who wants no motion. */
export const STILL: Record<Light, number> = { burns: 1, waits: 0.16, dark: 0 };
