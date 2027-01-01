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
  type Words,
} from "./kit.js";

/** One thing in a layer: a prediction from the records, or something that we say ourselves. */
export interface Thing {
  id: string;
  prediction?: string;
  short: Words;
  says?: Words;
  because?: Words;
}
/** The image at the bottom. Everything above rests on it. */
export interface Story {
  id: string;
  /** True for a saying or a tale that many people know. What we read into it is still ours. */
  known: boolean;
  image: Words;
  says: Words;
}
export interface Dive {
  id: string;
  short: Words;
  /** What people say: a prediction, and next to it a checked fact, if there is one. */
  surface: { prediction: string; fact?: string };
  systems: Thing[];
  ways: Thing[];
  story: Story;
  /** The same layers, read again from another story. */
  other: {
    story: Story;
    ways: Thing[];
    systems: Thing[];
    surface: { id: string; headline: Words; because: Words };
  };
}
export interface LayersEdition extends Edition {
  dives: Dive[];
}
export interface LayersLens extends Lens {
  limits: {
    dives: Range;
    systems: Range;
    ways: Range;
    other_systems: Range;
    other_ways: Range;
    short: number;
    image: number;
    headline: number;
    says: number;
    because: number;
    facts: number;
  };
}
export type Layers = Kept<LayersEdition, LayersLens>;

type Fact = About["evidence"]["shown"][number];
interface Drawn {
  id: string;
  short: Words;
  says: Words;
  because: Words | null;
  prediction: About | null;
  /** True for a prediction that no source makes: we predict it ourselves. */
  ours: boolean;
}
interface DrawnDive {
  id: string;
  short: Words;
  surface: {
    says: Words;
    prediction: About;
    ours: boolean;
    /** Null when it isn't checked any more, and not there when the edition never had one. */
    fact?: Fact | null;
    /** The thing below the surface that the fact belongs to. Null when it is the headline itself. */
    under: Words | null;
  };
  systems: Drawn[];
  ways: Drawn[];
  story: Story;
  other: Omit<Dive["other"], "ways" | "systems"> & {
    ways: Drawn[];
    systems: Drawn[];
  };
}
interface Drawing {
  dives: DrawnDive[];
}

const usedBy = (d: Dive): string[] => [
  d.surface.prediction,
  ...[...d.systems, ...d.other.systems].flatMap((t) => t.prediction ?? []),
];
/** How a fact relates to its prediction, in the words of the site. */
const EFFECTS: Record<string, string> = {
  supports: "points to it",
  weakens: "points against it",
  context: "background only",
};
/** Everything in a dive that we say ourselves. */
const oursIn = (d: Dive): (Words | undefined)[] => [
  ...[...d.systems, ...d.ways, ...d.other.systems, ...d.other.ways].flatMap(
    (t) => [t.short, t.says, t.because],
  ),
  ...[d.story, d.other.story].flatMap((s) => [s.image, s.says]),
  d.other.surface.headline,
  d.other.surface.because,
];

/** What lies underneath? */
export const causalLayers: Method<LayersEdition, LayersLens, Drawing> = {
  used: (e) => e.dives.flatMap(usedBy),

  problems(e, { limits: max }, r) {
    const bad: string[] = [];
    const say = (what: string): number => bad.push(what);
    if (!within(e.dives.length, max.dives))
      say(`the drawing takes ${span(max.dives)} dives`);
    for (const d of e.dives) {
      const lists: [string, Thing[], Range][] = [
        ["systems", d.systems, max.systems],
        ["ways of seeing", d.ways, max.ways],
        ["other systems", d.other.systems, max.other_systems],
        ["other ways of seeing", d.other.ways, max.other_ways],
      ];
      for (const [name, list, range] of lists)
        if (!within(list.length, range))
          say(`${d.id}: the drawing takes ${span(range)} ${name}`);
      // When every prediction in a layer is withdrawn, something has to be left to look at.
      for (const [name, list] of lists)
        if (list.every((t) => t.prediction))
          say(`${d.id}: ${name} need something that isn't a prediction`);
      for (const t of [...d.systems, ...d.ways])
        if (!t.because) say(`${t.id} doesn't say why`);
      for (const words of oursIn(d))
        for (const l of LANGS)
          if (words && /\d/.test(words[l]))
            say(`"${words[l]}" has a number, and no source said it`);
      const { fact } = d.surface;
      if (fact === undefined) continue;
      const record = r.signals.find((s) => s.id === fact);
      if (!record) say(`${d.id}: ${fact} is no signal`);
      else if (!record.predictions.some((p) => usedBy(d).includes(p.id)))
        say(`${d.id}: ${fact} belongs to no prediction in this dive`);
    }
    return bad;
  },

  draw(e, { about, live }) {
    // A prediction that was withdrawn leaves its layer. At the surface, the whole dive goes with it.
    const draw = (t: Thing): Drawn[] => {
      const p = t.prediction ? live(t.prediction) : null;
      const says = t.prediction ? p?.statement : t.says;
      return says
        ? [
            {
              id: t.id,
              short: t.short,
              says,
              because: t.because ?? null,
              prediction: about(t.prediction),
              ours: Boolean(p?.ours),
            },
          ]
        : [];
    };
    return {
      dives: e.dives.flatMap((d): DrawnDive[] => {
        const p = live(d.surface.prediction);
        const known = about(d.surface.prediction);
        if (!p || !known) return [];
        // What about() shows is checked. So a fact that isn't, or that lost its prediction, can't get in.
        const shows = (id: string): Fact | undefined =>
          about(id)?.evidence.shown.find(
            (s) => s.id === d.surface.fact && s.kind === "fact",
          );
        const from = usedBy(d).find(shows);
        const under = [...d.systems, ...d.other.systems].find(
          (t) => t.prediction === from,
        );
        return [
          {
            id: d.id,
            short: d.short,
            surface: {
              says: p.statement,
              prediction: known,
              ours: Boolean(p.ours),
              ...(d.surface.fact !== undefined && {
                fact: (from ? shows(from) : null) ?? null,
              }),
              under:
                from && from !== d.surface.prediction
                  ? (under?.short ?? null)
                  : null,
            },
            systems: d.systems.flatMap(draw),
            ways: d.ways.flatMap(draw),
            story: d.story,
            other: {
              ...d.other,
              ways: d.other.ways.flatMap(draw),
              systems: d.other.systems.flatMap(draw),
            },
          },
        ];
      }),
    };
  },

  thin(d, { limits: max }) {
    const out: string[] = [];
    if (d.dives.length < max.dives[0])
      out.push(
        `only ${String(d.dives.length)} dives are left, and the drawing was made for ${span(max.dives)}`,
      );
    for (const x of d.dives) {
      if (x.systems.length < max.systems[0])
        out.push(
          `${x.id}: only ${String(x.systems.length)} of its systems is left, because predictions were withdrawn`,
        );
      if (x.surface.fact === null)
        out.push(`${x.id}: no checked fact shows next to its headline`);
    }
    return out;
  },

  note: "It asks what a headline rests on: systems, ways of seeing, and an old story at the bottom. Then it changes the story and comes up again.",

  page(d) {
    const self = (ours: boolean): string =>
      ours ? " _We predict this ourselves._" : "";
    const line = (t: Drawn, label: string): string =>
      `- ${bold(t.short.en)} ${text(t.says.en)}${t.because ? ` ${label}${text(t.because.en)}` : ""}${self(t.ours)}${level(t.prediction)}`;
    const list = (items: Drawn[], label = ""): string =>
      items.map((t) => line(t, label)).join("\n");
    const fact = ({ fact: f, under }: DrawnDive["surface"]): string =>
      f
        ? `\n\n${under ? `A checked signal about something below, “${text(under.en)}”` : `A checked signal, ${EFFECTS[f.effect] ?? "background only"}`}: ${link(f.title.en, f.url)}, ${text(f.publisher)}.`
        : "";
    const story = (s: Story): string =>
      `${bold(s.image.en)} ${text(s.says.en)}${s.known ? " _Many people know this saying or tale. What we read into it is ours._" : ""}`;
    return d.dives.flatMap((x) => [
      `## ${text(x.short.en)}`,
      `### What floats on top\n\n**${text(x.surface.says.en)}**${self(x.surface.ours)}${level(x.surface.prediction)}${fact(x.surface)}`,
      `### The systems\n\n${list(x.systems, "_How it holds the headline up:_ ")}`,
      `### Ways of seeing\n\n${list(x.ways)}`,
      `### The story at the bottom\n\n${story(x.story)}`,
      `### With another story\n\n${story(x.other.story)}`,
      list([...x.other.ways, ...x.other.systems]),
      `An imagined headline, not news: ${bold(`Imagine: ${x.other.surface.headline.en}`)} ${text(x.other.surface.because.en)}`,
    ]);
  },
};
