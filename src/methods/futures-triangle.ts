import { bold, level, link, text } from "./words.js";
import {
  span,
  within,
  type About,
  type Edition,
  type Kept,
  type Lens,
  type Method,
  type Prediction,
  type Range,
  type Records,
  type Words,
} from "./kit.js";

/** The push of the present, the pull of the future, and the weight of the past. */
export const FORCES = ["push", "pull", "weight"] as const;
export type Force = (typeof FORCES)[number];

/** One of three: a record, a prediction, or a sentence that we imagined. */
export interface Strand {
  id: string;
  signal?: string;
  /** The prediction that the record is linked to. */
  of?: string;
  prediction?: string;
  says?: Words;
  short: Words;
  because: Words;
}
interface Rope {
  strands: Strand[];
  wins: Words;
}
export interface Question extends Record<Force, Rope> {
  id: string;
  prediction: string;
  name: Words;
  question: Words;
}
export interface TriangleEdition extends Edition {
  questions: Question[];
}
export interface TriangleLens extends Lens {
  limits: {
    questions: Range;
    strands: Range;
    /** A rope with fewer strands to read than this needs another one. */
    least: number;
    name: number;
    question: number;
    short: number;
    says: number;
    because: number;
    wins: number;
    /** How many records the build looks through for a strand. All of them. */
    facts: number;
    /** How many of them stand under a prediction. */
    shown: number;
  };
}
export type Triangle = Kept<TriangleEdition, TriangleLens>;

type Shown = About["evidence"]["shown"][number];
interface Drawn {
  id: string;
  short: Words;
  because: Words;
  /** The sentence of a prediction, or ours. Null for a record, which has its own title. */
  says: Words | null;
  prediction: About | null;
  /** A checked record. `here` is true when it is linked to the prediction of this question. */
  record: (Shown & { here: boolean }) | null;
}
interface DrawnRope {
  wins: Words;
  strands: Drawn[];
  /** Records that nobody has fully checked yet. */
  waiting: number;
  /** Strands that were left out because their record is gone, or now says something else. */
  lost: string[];
}
interface Drawing {
  questions: (Record<Force, DrawnRope> & {
    id: string;
    name: Words;
    question: Words;
    says: Words;
    prediction: About;
  })[];
}

const strandsOf = (q: Question): Strand[] =>
  FORCES.flatMap((f) => q[f].strands);

/**
 * What the records may say for a record to stand on a rope. The loop can change it at any time, and then the strand
 * leaves the drawing. A fact against the change can't push it, and only somebody's view is a picture of the future.
 */
const FITS: Record<Force, (s: Shown) => boolean> = {
  push: (s) => s.kind === "fact" && s.effect !== "weakens",
  pull: (s) => s.kind === "quote" && s.effect !== "weakens",
  weight: (s) => s.effect === "weakens" || s.effect === "context",
};

/** The first few records, and never without the only one that points the other way. */
function short(p: About, most: number): About {
  const all = [...p.evidence.shown];
  const against = all.findIndex((s) => s.effect === "weakens");
  if (against >= most) all.splice(most - 1, 0, ...all.splice(against, 1));
  return { ...p, evidence: { ...p.evidence, shown: all.slice(0, most) } };
}

function rope(
  f: Force,
  q: Question,
  { about, live }: Records,
  most: number,
): DrawnRope {
  const out: DrawnRope = {
    wins: q[f].wins,
    strands: [],
    waiting: 0,
    lost: [],
  };
  for (const s of q[f].strands) {
    const own = { id: s.id, short: s.short, because: s.because };
    if (s.signal) {
      const p: Prediction | undefined = live(s.of);
      const seen = about(s.of)?.evidence.shown.find((x) => x.id === s.signal);
      if (seen && FITS[f](seen))
        out.strands.push({
          ...own,
          says: null,
          prediction: null,
          record: { ...seen, here: s.of === q.prediction },
        });
      else if (!seen && p && [...p.signals, ...p.quotes].includes(s.signal))
        out.waiting++;
      else out.lost.push(s.id);
    } else if (s.prediction) {
      const p = about(s.prediction);
      const says = live(s.prediction)?.statement;
      if (p && says)
        out.strands.push({
          ...own,
          says,
          prediction: short(p, most),
          record: null,
        });
      else out.lost.push(s.id);
    } else if (s.says)
      out.strands.push({
        ...own,
        says: s.says,
        prediction: null,
        record: null,
      });
  }
  return out;
}

const NAMES: Record<Force, string> = {
  push: "What pushes: the present",
  pull: "What pulls: the future",
  weight: "What holds on: the past",
};
const EFFECT: Record<string, string> = {
  supports: "points to it",
  weakens: "points against it",
  expects: "expects it to happen",
  context: "background only",
};

/** What pushes, what pulls, what holds on? */
export const futuresTriangle: Method<TriangleEdition, TriangleLens, Drawing> = {
  used: (e) =>
    e.questions.flatMap((q) => [
      q.prediction,
      ...strandsOf(q).flatMap((s) => s.of ?? s.prediction ?? []),
    ]),

  problems(e, { limits: max }) {
    const bad: string[] = [];
    const say = (what: string): number => bad.push(what);
    if (!within(e.questions.length, max.questions))
      say(`the drawing takes ${span(max.questions)} questions`);
    for (const q of e.questions) {
      for (const f of FORCES) {
        const { strands } = q[f];
        if (!within(strands.length, max.strands))
          say(`${q.id}, ${f}: a rope takes ${span(max.strands)} strands`);
        if (strands.every((s) => s.signal))
          say(`${q.id}, ${f}: every strand waits for a check, so add another`);
      }
      const own = strandsOf(q).map((s) => s.signal ?? s.prediction);
      for (const id of new Set(own))
        if (id && own.filter((x) => x === id).length > 1)
          say(`${q.id}: ${id} is on it twice`);
      if (own.includes(q.prediction))
        say(`${q.id}: its own prediction can't pull on it`);
      for (const s of strandsOf(q))
        if (s.signal && !e.titles[s.signal])
          say(`${s.id}: ${s.signal} has no title in Portuguese`);
    }
    return bad;
  },

  draw: (e, records, { limits: max }) => ({
    // A question whose prediction was withdrawn leaves. A strand leaves alone.
    questions: e.questions.flatMap((q) => {
      const p = records.live(q.prediction);
      const known = records.about(q.prediction);
      if (!p || !known) return [];
      const on = (f: Force): DrawnRope => rope(f, q, records, max.shown);
      return [
        {
          id: q.id,
          name: q.name,
          question: q.question,
          says: p.statement as Words,
          prediction: short(known, max.shown),
          push: on("push"),
          pull: on("pull"),
          weight: on("weight"),
        },
      ];
    }),
  }),

  thin(d, { limits: max }) {
    const out: string[] = [];
    if (d.questions.length < max.questions[0])
      out.push(
        `only ${String(d.questions.length)} questions are left, and the drawing was made for ${span(max.questions)}`,
      );
    for (const q of d.questions)
      for (const f of FORCES) {
        if (q[f].strands.length < max.least)
          out.push(
            `${q.id}, ${f}: only ${String(q[f].strands.length)} to read, because the others wait or are gone`,
          );
        for (const id of q[f].lost)
          out.push(
            `${id}: left out, because its record is gone or no longer fits on this rope`,
          );
      }
    return out;
  },

  note: "It says what could push a prediction, what could pull it, and what could hold it back. Nobody measured which one is stronger.",

  page: (d) =>
    d.questions.flatMap((q) => [
      `## ${text(q.question.en)}`,
      `**${text(q.says.en)}**${level(q.prediction)}`,
      ...FORCES.flatMap((f) => [
        `### ${NAMES[f]}`,
        [
          ...q[f].strands.map((s) => {
            const what = s.record
              ? `${link(s.record.title.en, s.record.url)} (${s.record.kind === "fact" ? "a signal" : "someone's view"}, ${s.record.here ? (EFFECT[s.record.effect] ?? s.record.effect) : "from another prediction"})`
              : `${text(s.says?.en ?? "")}${level(s.prediction)}`;
            return `- ${bold(s.short.en)} ${what} _Why:_ ${text(s.because.en)}`;
          }),
          ...(q[f].waiting
            ? [
                `- ${String(q[f].waiting)} more ${q[f].waiting === 1 ? "record waits" : "records wait"} for a full check.`,
              ]
            : []),
        ].join("\n"),
        `_If this one won:_ ${text(q[f].wins.en)}`,
      ]),
    ]),
};
