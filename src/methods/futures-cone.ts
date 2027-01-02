import { bold, level, text } from "./words.js";
import {
  span,
  within,
  type About,
  type Edition,
  type Kept,
  type Lens,
  type Method,
  type Range,
  type Words,
} from "./kit.js";
import { LEVELS } from "../level.js";

/** One of our predictions. Where it stands isn't written here: its level says so, in the build. */
export interface Foreseen {
  id: string;
  prediction: string;
  /** What the light finds there. It shows what the text talks about. */
  thing: string;
  short: Words;
  because: Words;
}
/** A future that we made up, and the thing in the dark that carries it. */
export interface Imagined {
  id: string;
  thing: string;
  short: Words;
  says: Words;
  because: Words;
}
export interface ConeEdition extends Edition {
  predictions: Foreseen[];
  imagined: Imagined[];
}
export interface ConeLens extends Lens {
  /** What was painted in the dark. Each one carries at most one future. */
  things: string[];
  /** What was painted where the lamp shines. Each one carries at most one prediction. */
  lit: string[];
  limits: {
    predictions: Range;
    imagined: Range;
    /** How many things look good in the light, and at its edge. */
    places: number;
    short: number;
    says: number;
    because: number;
    facts: number;
  };
}
export type Cone = Kept<ConeEdition, ConeLens>;

/** The light is what we found facts for. It says nothing about what is likely. */
export type Zone = "light" | "edge" | "dark";
/** At least one fact for it: in the light. Somebody expects it, and there is no fact for it yet: at the edge. */
export const zoneOf = (p: Pick<About, "level">): Zone =>
  p.level === "no signals yet" ? "edge" : "light";

export interface Future {
  id: string;
  zone: Zone;
  /** What carries it in the picture. */
  thing: string;
  short: Words;
  says: Words;
  because: Words;
  prediction: About | null;
}
interface Drawing {
  /** From the lamp outwards: the highest level first, and what we imagined last. */
  futures: Future[];
}

/** Words that keep something open, in each language. What we imagined needs one of them. */
const OPEN = {
  en: /\b(could|may|might|some)\b/i,
  "pt-BR": /\b(poderiam?|podem?|talvez|algu(m|ns|mas?))\b/i,
};

const HEADS: [Zone, string, string][] = [
  [
    "light",
    "In the light",
    "Predictions with at least one signal for them, checked or not. The higher the level, the nearer to the lamp.",
  ],
  [
    "edge",
    "At the edge of the light",
    "Predictions that somebody expects, and that we have no signal for yet.",
  ],
  [
    "dark",
    "In the dark",
    "Futures that we imagined, and that sound absurd today. Something out here could happen too. The dark says something about us, and nothing about the future.",
  ],
];

/** What could happen at all? */
export const futuresCone: Method<ConeEdition, ConeLens, Drawing> = {
  used: (e) => e.predictions.map((p) => p.prediction),

  problems(e, { limits: max, things, lit }) {
    const bad: string[] = [];
    if (!within(e.predictions.length, max.predictions))
      bad.push(`the drawing takes ${span(max.predictions)} predictions`);
    if (!within(e.imagined.length, max.imagined))
      bad.push(`the drawing takes ${span(max.imagined)} imagined futures`);
    const twice = (all: string[]): string[] => [
      ...new Set(all.filter((x, i) => all.indexOf(x) !== i)),
    ];
    for (const id of twice(e.predictions.map((p) => p.prediction)))
      bad.push(`${id} stands in two places`);
    for (const p of e.predictions)
      if (!lit.includes(p.thing))
        bad.push(`${p.id}: the picture has no ${p.thing}`);
    for (const x of twice(
      [...e.imagined, ...e.predictions].map((i) => i.thing),
    ))
      bad.push(`two futures on one ${x}`);
    for (const i of e.imagined) {
      if (!things.includes(i.thing))
        bad.push(`${i.id}: the picture has no ${i.thing}`);
      for (const l of ["en", "pt-BR"] as const)
        if (!OPEN[l].test(i.says[l]))
          bad.push(
            `${i.id}: we imagined it, so "${i.says[l]}" needs a word like could or may`,
          );
    }
    for (const x of [...e.predictions, ...e.imagined])
      for (const words of [x.short, x.because, "says" in x ? x.says : null])
        for (const w of words ? [words.en, words["pt-BR"]] : [])
          if (/\d/.test(w))
            bad.push(`${x.id}: "${w}" has a number, and it has no source`);
    return bad;
  },

  draw(e, { about, live }) {
    const known = e.predictions.flatMap((p): Future[] => {
      const is = live(p.prediction);
      const prediction = about(p.prediction);
      return is && prediction
        ? [
            {
              id: p.id,
              zone: zoneOf(prediction),
              thing: p.thing,
              short: p.short,
              says: is.statement as Words,
              because: p.because,
              prediction,
            },
          ]
        : [];
    });
    const height = (f: Future): number =>
      LEVELS.indexOf(f.prediction?.level ?? "no signals yet");
    return {
      futures: [
        // sort() keeps the order of the edition where the levels are the same.
        ...known.sort((a, b) => height(b) - height(a)),
        ...e.imagined.map((i): Future => ({
          id: i.id,
          zone: "dark",
          thing: i.thing,
          short: i.short,
          says: i.says,
          because: i.because,
          prediction: null,
        })),
      ],
    };
  },

  thin({ futures }, { limits: max }) {
    const n = (z: Zone): number => futures.filter((f) => f.zone === z).length;
    const [light, edge] = [n("light"), n("edge")];
    return [
      ...(light + edge < max.predictions[0]
        ? [
            `only ${String(light + edge)} predictions are left, and the drawing was made for ${span(max.predictions)}`,
          ]
        : []),
      ...(light === 0 ? ["nothing stands in the light any more"] : []),
      ...(edge === 0 ? ["nothing stands at the edge any more"] : []),
      ...(Math.max(light, edge) > max.places
        ? [
            `more than ${String(max.places)} futures in one part of the light, so it gets crowded`,
          ]
        : []),
    ];
  },

  note: "It asks what could happen at all. The classic cone asks how possible or likely a future looks. We changed that: here the light is what we have found signals for, and it doesn't mean likely.",

  page: ({ futures }) =>
    HEADS.flatMap(([zone, title, says]) => [
      `## ${title}`,
      says,
      futures
        .filter((f) => f.zone === zone)
        .map(
          (f) =>
            `- ${bold(f.short.en)} ${text(f.says.en)} _${f.prediction ? "Why it could happen" : "What would have to change"}:_ ${text(f.because.en)}${level(f.prediction)}`,
        )
        .join("\n"),
    ]),
};
