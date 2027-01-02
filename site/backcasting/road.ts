import { Plate } from "../shared/plate";
import notes from "./place/road.json";
import type { Light } from "./data";
import {
  flame,
  STATIONS,
  STILL,
  type Layer,
  type Station,
  type World,
} from "./walk";

interface Note {
  lights: string[];
  aspect: number;
  white: number;
  metre: number;
  /** Where each lamp is in the picture: x, y, and its value in the depth picture. */
  spots: Record<string, [number, number, number]>;
}
const NOTES = notes as unknown as Record<string, Note>;
const files = import.meta.glob<string>("./place/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
const file = (name: string): string => files[`./place/${name}.webp`] ?? "";

/**
 * The mist drifts, and carries a little of the light that is there. In daylight, a lamp that burns is easy to miss. So its
 * glass shines brighter than a picture can hold, and so does the air around it.
 */
const glow = (n: Note, far: string): string => {
  const house = n.spots.home?.[2] ?? 1;
  const each = Object.entries(n.spots).map(([name, [x, y, near]]) => {
    const i = n.lights.indexOf(name);
    if (i < 0 || near <= 0 || name === "home") return "";
    // One metre, as it shows where this lamp stands.
    const metre = (n.metre * near) / house;
    const colour = name === "no" ? "vec3(1.,.10,.03)" : "vec3(1.,.60,.20)";
    return `{ float d = length((uv-vec2(${x.toFixed(4)},${y.toFixed(4)}))*vec2(1.,${(1 / n.aspect).toFixed(4)}))/${metre.toFixed(6)};
    c += ${colour}*weight[${String(i)}]*(2.6*exp(-d*d*20.)+.60*exp(-d*3.)+.09*exp(-d*.8)); }`;
  });
  return `vec3 more(vec3 c, vec2 uv, float near){
  float far = ${far}, low = smoothstep(.12,.5,uv.y);
  float m = fbm(vec2(uv.x*5.+T*.035, uv.y*13.-T*.012)+near*3.)-.5;
  c *= 1.+m*.16*far*low;
  // Clear morning air: a little more colour, and deeper shade.
  float grey = dot(c,vec3(.2126,.7152,.0722)); c = max(mix(vec3(grey),c,1.22),0.); c *= mix(.80,1.06,smoothstep(.0,.55,grey));
  ${each.join("\n  ")}
  return c; }`;
};
/** A phone has no mouse that moves the eye, so its pictures come without depth. The mist then follows the height. */
const FAR = {
  wide: "1.-smoothstep(.02,.45,near)",
  tall: "1.-smoothstep(.3,.55,uv.y)",
};
/** How far things move with the mouse, as a part of the picture. */
const DEPTH = 0.014;
/** Which rooms upstairs have a light on. Each future has a morning of its own. */
const ROOMS: Record<"left" | "right" | "attic", number>[] = [
  { left: 1, right: 1, attic: 1 },
  { left: 0, right: 1, attic: 0 },
  { left: 1, right: 0, attic: 0 },
  { left: 0, right: 0, attic: 1 },
];

/** Daylight is strong, so a lamp has to be stronger than at night. Else a burning one looks as if it were off. */
const DAY = 1.7;

/** What the page tells the road each time it is drawn. */
export interface Scene {
  /** What to draw, from the back to the front. */
  layers: Layer[];
  /** Which future it is. */
  way: number;
  /** For lamp 1 to 6, from today to the future. */
  lamps: Light[];
  no: Light;
  /** Where the pointer is, from -1 to 1. */
  eye: [number, number];
  /** The colour of this morning. */
  dawn: [number, number, number];
  time: number;
  still: boolean;
}

/** The road, seen from four places. Each one is a picture for each light. */
export class Road {
  private plates = new Map<Station, Plate>();
  private canvases = new Map<Station, HTMLCanvasElement>();
  private power = new Map<string, number>();
  private kind: "wide" | "tall";
  private at: Station = "C";
  private then = 0;

  /** `lost` is called when the device takes the drawing away, as phones do when they need the memory. */
  constructor(
    private home: HTMLElement,
    lost: () => void,
  ) {
    this.kind = innerWidth / innerHeight < 0.85 ? "tall" : "wide";
    for (const s of [...STATIONS].reverse()) {
      const c = document.createElement("canvas");
      c.hidden = s !== "C";
      c.addEventListener("webglcontextlost", lost, { once: true });
      this.canvases.set(s, c);
    }
    // Today lies on top, because it covers the others when somebody comes back.
    home.append(
      ...STATIONS.map((s) => this.canvases.get(s) as HTMLCanvasElement),
    );
  }
  private name(s: Station): string {
    return this.kind === "tall" ? `tall-${s.toLowerCase()}` : s;
  }
  private note(s: Station): Note {
    return NOTES[this.name(s)] as Note;
  }
  /** A phone that is turned gets the other pictures. */
  turned(): boolean {
    return (innerWidth / innerHeight < 0.85 ? "tall" : "wide") !== this.kind;
  }
  async open(s: Station): Promise<void> {
    const n = this.note(s);
    const name = this.name(s);
    this.plates.set(
      s,
      await Plate.open(this.canvases.get(s) as HTMLCanvasElement, {
        lights: n.lights.map((l) => file(`${name}-${l}`)),
        ...(this.kind === "wide" ? { depth: file(`${name}-depth`) } : {}),
        aspect: n.aspect,
        white: n.white,
        glsl: glow(n, FAR[this.kind]),
      }),
    );
  }
  has(s: Station): boolean {
    return this.plates.has(s);
  }

  /** What the walk has to know about the pictures. */
  world(goal: [number, number]): World {
    return {
      places: Object.fromEntries(
        STATIONS.map((s) => [s, this.note(s)]),
      ) as unknown as World["places"],
      page: innerWidth / innerHeight,
      goal,
      room: this.kind === "wide" ? 2 * DEPTH : 0,
    };
  }

  draw(v: Scene): void {
    const dt = Math.min(0.1, Math.max(0, v.time - this.then));
    this.then = v.time;
    // Every light goes to its brightness by itself, so another future changes the morning slowly.
    const want: Record<string, number> = { sky: 1.1, home: 1.35 };
    for (const [k, on] of Object.entries(ROOMS[v.way % ROOMS.length] ?? {}))
      want[k] = on * 1.35;
    v.lamps.forEach(
      (l, i) =>
        (want[`lamp${i + 1}`] =
          (v.still ? STILL[l] : flame(l, v.time, i + 1)) * DAY),
    );
    want.no = (v.still ? STILL[v.no] : flame(v.no, v.time, 9)) * 1.1;
    for (const [k, w] of Object.entries(want)) {
      const p = this.power.get(k) ?? 0;
      this.power.set(k, v.still ? w : p + (w - p) * (1 - Math.exp(-dt * 3.2)));
    }

    const layers = v.layers.filter((l) => this.has(l.station));
    if (layers.length === 0 && this.has(this.at))
      layers.push({ station: this.at, zoom: 1, opacity: 1, at: [0.5, 0.5] });
    // Nothing may shine through before the picture behind it is there.
    if (layers[0]) layers[0].opacity = 1;
    for (const [s, c] of this.canvases) {
      const layer = layers.find((l) => l.station === s);
      const plate = this.plates.get(s);
      c.hidden = !layer || !plate || layer.opacity < 0.004;
      if (!layer || !plate || c.hidden) continue;
      this.at = s;
      c.style.opacity = layer.opacity.toFixed(3);
      const n = this.note(s);
      plate.draw(
        {
          weights: n.lights.map((l) => this.power.get(l) ?? 0),
          tints: n.lights.flatMap((l) => (l === "sky" ? v.dawn : [1, 1, 1])),
          at: layer.at,
          zoom: layer.zoom,
          eye: v.eye,
          depth: this.kind === "wide" ? DEPTH : 0,
          exposure: 1.5,
          time: v.time % 600,
        },
        Math.min(1.5, devicePixelRatio),
      );
    }
  }
  /** Where a lamp is on the page now, or null if it isn't in the picture. */
  where(what: string): { x: number; y: number; near: number } | null {
    const p = this.plates.get(this.at);
    const spot = this.note(this.at).spots[what];
    if (!p || !spot) return null;
    const q = p.where(...spot);
    return q.x < -20 || q.x > innerWidth + 20 || q.y < 0 || q.y > innerHeight
      ? null
      : { ...q, near: spot[2] };
  }
  close(): void {
    this.home.replaceChildren();
  }
}
