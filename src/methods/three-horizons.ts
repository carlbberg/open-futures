import { bold, level, link, text } from "./words.js";
import {
  LANGS,
  span,
  within,
  type About,
  type Edition,
  type Kept,
  type Lens,
  type Method,
  type Range,
  type Records,
  type Words,
} from "./kit.js";

/** One thing in a horizon. It is one of our predictions, or it has its own sentence in `says`. */
interface Item {
  id: string;
  prediction?: string;
  short: Words;
  says?: Words;
  because: Words;
}
export interface First extends Item {
  /** What people could miss about it. */
  miss: Words;
}
export interface Second extends Item {
  leads: "old" | "new" | "both";
}
/** Where the new already starts: a prediction, and one of its facts if we have a checked one. */
export interface Seed {
  prediction: string;
  signal?: string;
}
export interface Third extends Item {
  seeds: Seed[];
}
export interface Part {
  id: string;
  name: Words;
  question: Words;
  first: First[];
  second: Second[];
  third: Third[];
}
export interface HorizonsEdition extends Edition {
  parts: Part[];
}
export interface HorizonsLens extends Lens {
  limits: {
    parts: Range;
    each: Range;
    name: number;
    short: number;
    says: number;
    because: number;
    miss: number;
    question: number;
    facts: number;
  };
}
export type Horizons = Kept<HorizonsEdition, HorizonsLens>;

interface Drawn {
  id: string;
  short: Words;
  says: Words;
  because: Words;
  prediction: About | null;
}
interface DrawnSeed {
  says: Words;
  prediction: About;
  /** The fact that shows it, once two AIs or a person have checked it. */
  fact: About["evidence"]["shown"][number] | null;
  /** True while the fact that we have in mind still waits for its check. */
  waiting: boolean;
}
interface Drawing {
  parts: {
    id: string;
    name: Words;
    question: Words;
    first: (Drawn & { miss: Words })[];
    second: (Drawn & { leads: Second["leads"] })[];
    third: (Drawn & { seeds: DrawnSeed[] })[];
  }[];
}

export const HORIZONS = ["first", "second", "third"] as const;
const itemsOf = (p: Part): Item[] => HORIZONS.flatMap((h) => p[h] as Item[]);

/** A sentence of our own says so by itself, also when somebody quotes it alone. */
const UNSURE: Record<(typeof LANGS)[number], RegExp> = {
  en: /\b(could|may|might|some)\b/i,
  "pt-BR":
    /(?<!\p{L})(pode|podem|poderia|poderiam|talvez|algum|alguma|alguns|algumas)(?!\p{L})/iu,
};

const seed = (s: Seed, { about, live }: Records): DrawnSeed[] => {
  const p = live(s.prediction);
  const known = about(s.prediction);
  if (!p || !known) return [];
  // `shown` holds only what two AIs or a person have checked. A quote is no fact, so it is no seed.
  const fact =
    known.evidence.shown.find((x) => x.id === s.signal && x.kind === "fact") ??
    null;
  return [
    {
      says: p.statement as Words,
      prediction: known,
      fact,
      waiting: s.signal !== undefined && fact === null,
    },
  ];
};

/** What is ending, and what is being born? */
export const threeHorizons: Method<HorizonsEdition, HorizonsLens, Drawing> = {
  used: (e) =>
    e.parts.flatMap((p) => [
      ...itemsOf(p).flatMap((x) => x.prediction ?? []),
      ...p.third.flatMap((x) => x.seeds.map((s) => s.prediction)),
    ]),

  problems(e, { limits: max }, r) {
    const bad: string[] = [];
    const say = (what: string): number => bad.push(what);
    if (!within(e.parts.length, max.parts))
      say(`the drawing takes ${span(max.parts)} parts of life`);
    for (const p of e.parts) {
      for (const h of HORIZONS)
        if (!within(p[h].length, max.each))
          say(
            `${p.id}: the drawing takes ${span(max.each)} in the ${h} horizon`,
          );
      for (const l of LANGS) {
        if (!p.question[l].trim().endsWith("?"))
          say(`${p.id}: "${p.question[l]}" is no question`);
        for (const x of itemsOf(p)) {
          if (x.says && !UNSURE[l].test(x.says[l]))
            say(
              `${x.id}: "${x.says[l]}" is imagined, but it sounds like a fact`,
            );
          for (const w of [x.short, x.says, x.because])
            if (w && /\d/.test(w[l]))
              say(
                `${x.id}: "${w[l]}" has a number, and this method has no dates`,
              );
        }
      }
      for (const s of p.third.flatMap((x) => x.seeds)) {
        if (s.signal === undefined) continue;
        const known = r.signals.find((x) => x.id === s.signal);
        if (!known) say(`${p.id}: ${s.signal} is no signal in the records`);
        else if (!known.predictions.some((l) => l.id === s.prediction))
          say(`${p.id}: ${s.signal} isn't linked to ${s.prediction}`);
      }
    }
    return bad;
  },

  draw(e, records) {
    // A prediction that was withdrawn leaves the drawing. Nothing else in a horizon rests on it.
    const draw = <T extends Item, X extends object>(
      items: T[],
      more: (x: T) => X,
    ): (Drawn & X)[] =>
      items.flatMap((x) => {
        const says = x.prediction
          ? (records.live(x.prediction)?.statement as Words | undefined)
          : x.says;
        return says
          ? [
              {
                id: x.id,
                short: x.short,
                says,
                because: x.because,
                prediction: records.about(x.prediction),
                ...more(x),
              },
            ]
          : [];
      });
    return {
      parts: e.parts
        .map((p) => ({
          id: p.id,
          name: p.name,
          question: p.question,
          first: draw(p.first, (x) => ({ miss: x.miss })),
          second: draw(p.second, (x) => ({ leads: x.leads })),
          third: draw(p.third, (x) => ({
            seeds: x.seeds.flatMap((s) => seed(s, records)),
          })),
        }))
        // Without one of the three, it is no Three Horizons any more.
        .filter((p) => HORIZONS.every((h) => p[h].length > 0)),
    };
  },

  thin(d, { limits: max }) {
    const out: string[] = [];
    if (d.parts.length < max.parts[0])
      out.push(
        `only ${String(d.parts.length)} parts of life are left, and the drawing was made for ${span(max.parts)}`,
      );
    for (const p of d.parts)
      for (const h of HORIZONS)
        if (p[h].length < max.each[0])
          out.push(
            `${p.id}: only ${String(p[h].length)} in the ${h} horizon, because predictions were withdrawn`,
          );
    return out;
  },

  note: "It asks what may be losing its fit, what people try, and what could be born. All three are here today, only in different sizes.",

  page(d) {
    const line = (x: Drawn, more: string): string =>
      `- ${bold(x.short.en)} ${x.prediction ? "_The prediction:_" : "_Our own words:_"} ${text(x.says.en)} _Why:_ ${text(x.because.en)}${level(x.prediction)}${more}`;
    const leads = {
      old: "Our reading: it could keep the old way alive.",
      new: "Our reading: it could open a way to the new.",
      both: "Our reading: it could do either, keep the old way alive or open a way to the new.",
    };
    const seeds = (list: DrawnSeed[]): string =>
      list.length === 0
        ? " _Seed:_ none in the records yet."
        : list
            .map((s) =>
              s.fact
                ? ` _Seed:_ a signal, ${link(s.fact.title.en, s.fact.url)}.`
                : s.waiting
                  ? " _Seed:_ a sign that still waits for its check."
                  : ` _Seed:_ a prediction, ${text(s.says.en)}${level(s.prediction)}`,
            )
            .join("");
    return d.parts.flatMap((p) => [
      `## ${text(p.name.en)}`,
      "### The way we do it now, and why it may be losing its fit",
      p.first
        .map((x) => line(x, ` _What people could miss:_ ${text(x.miss.en)}`))
        .join("\n"),
      "### What people try now",
      p.second.map((x) => line(x, ` _${leads[x.leads]}_`)).join("\n"),
      "### What could be born",
      p.third
        // The facts behind a prediction are its seeds, and its own page has them.
        .map((x) =>
          line(
            x,
            x.prediction && x.prediction.signals_for > 0 && !x.seeds.length
              ? ""
              : seeds(x.seeds),
          ),
        )
        .join("\n"),
      `**${text(p.question.en)}**`,
    ]);
  },
};
