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

export interface Consequence {
  id: string;
  prediction?: string;
  short: Words;
  says?: Words;
  because: Words;
  next?: Consequence[];
}
export interface Stone {
  id: string;
  prediction: string;
  /** What stands in its drop. It shows what the text talks about. */
  thing: string;
  short: Words;
  question: Words;
  next: Consequence[];
}
export interface Meeting {
  stones: string[];
  short: Words;
  says: Words;
  because: Words;
}
export interface WheelEdition extends Edition {
  stones: Stone[];
  together: Meeting[];
}
export interface WheelLens extends Lens {
  /** What the pool has a picture of. Each one stands in at most one drop. */
  things: string[];
  limits: {
    stones: Range;
    next_first: Range;
    next_later: Range;
    deepest: number;
    question: number;
    short: number;
    says: number;
    because: number;
    facts: number;
  };
}
export type Wheel = Kept<WheelEdition, WheelLens>;

interface Drawn {
  id: string;
  short: Words;
  says: Words;
  because: Words | null;
  prediction: About | null;
  next: Drawn[];
}
interface Drawing {
  stones: (Drawn & { question: Words; thing: string })[];
  together: Meeting[];
}

type Placed = Consequence & { depth: number };
/** Every consequence under a stone or another consequence, with its step. */
const below = (items: Consequence[], depth = 1): Placed[] =>
  items.flatMap((c) => [{ ...c, depth }, ...below(c.next ?? [], depth + 1)]);
const allOf = (e: WheelEdition): Placed[] =>
  e.stones.flatMap((s) => below(s.next));

/** If this happens, what comes next? */
export const futuresWheel: Method<WheelEdition, WheelLens, Drawing> = {
  used: (e) => [
    ...e.stones.map((s) => s.prediction),
    ...allOf(e).flatMap((c) => c.prediction ?? []),
  ],

  problems(e, { limits: max, things }) {
    const bad: string[] = [];
    const say = (what: string): number => bad.push(what);
    if (!within(e.stones.length, max.stones))
      say(`the drawing takes ${span(max.stones)} stones`);
    for (const s of e.stones)
      if (!within(s.next.length, max.next_first))
        say(`${s.id}: the drawing takes ${span(max.next_first)} next to it`);
    e.stones.forEach((s, i) => {
      if (!things.includes(s.thing))
        say(`${s.id}: the picture has no ${s.thing}`);
      if (e.stones.findIndex((o) => o.thing === s.thing) < i)
        say(`two stones with one ${s.thing}`);
    });
    for (const c of allOf(e)) {
      if (c.depth > max.deepest)
        say(`${c.id}: deeper than ${String(max.deepest)} steps`);
      if (c.next && !within(c.next.length, max.next_later))
        say(`${c.id}: the drawing takes ${span(max.next_later)} next to it`);
    }
    const pair = (a: string, b: string): string => [a, b].sort().join(" + ");
    const met = e.together.map((t) =>
      pair(t.stones[0] ?? "", t.stones[1] ?? ""),
    );
    const wanted = e.stones.flatMap((a, i) =>
      e.stones.slice(i + 1).map((b) => pair(a.id, b.id)),
    );
    for (const p of wanted)
      if (met.filter((m) => m === p).length !== 1)
        say(`${p} needs exactly one text for where they meet`);
    for (const p of met) if (!wanted.includes(p)) say(`${p} is no pair`);
    return bad;
  },

  draw(e, { about, live }) {
    // A prediction that was withdrawn leaves the drawing, with everything that followed from it.
    const draw = (items: Consequence[]): Drawn[] =>
      items.flatMap((c) => {
        const says = c.prediction
          ? live(c.prediction)?.statement
          : (c.says ?? undefined);
        return says
          ? [
              {
                id: c.id,
                short: c.short,
                says,
                because: c.because,
                prediction: about(c.prediction),
                next: draw(c.next ?? []),
              },
            ]
          : [];
      });
    const stones = e.stones.flatMap((s) => {
      const p = live(s.prediction);
      return p
        ? [
            {
              id: s.id,
              thing: s.thing,
              short: s.short,
              question: s.question,
              says: p.statement as Words,
              because: null,
              prediction: about(p.id),
              next: draw(s.next),
            },
          ]
        : [];
    });
    const there = new Set(stones.map((s) => s.id));
    return {
      stones,
      together: e.together.filter((t) => t.stones.every((s) => there.has(s))),
    };
  },

  thin(d, { limits: max }) {
    const out: string[] = [];
    if (d.stones.length < max.stones[0])
      out.push(
        `only ${String(d.stones.length)} stones are left, and the drawing was made for ${span(max.stones)}`,
      );
    for (const s of d.stones)
      if (s.next.length < max.next_first[0])
        out.push(
          `${s.id}: only ${String(s.next.length)} next to it, because predictions were withdrawn`,
        );
    return out;
  },

  note: "It says what could follow if a prediction came true. Each line follows from the one it stands under.",

  page(d) {
    const line = (c: Drawn, depth: number): string[] => [
      `${"  ".repeat(depth)}- ${bold(c.short.en)} ${text(c.says.en)} _Why:_ ${text(c.because?.en ?? "")}${level(c.prediction)}`,
      ...c.next.flatMap((x) => line(x, depth + 1)),
    ];
    const name = (id: string | undefined): string =>
      d.stones.find((s) => s.id === id)?.short.en ?? "";
    return [
      ...d.stones.flatMap((s) => [
        `## ${text(s.question.en)}`,
        `**${text(s.says.en)}**${level(s.prediction)}`,
        s.next.flatMap((c) => line(c, 0)).join("\n"),
      ]),
      "## Where two of them meet",
      d.together
        .map(
          (t) =>
            `- **${text(name(t.stones[0]))} + ${text(name(t.stones[1]))}:** ${bold(t.short.en)} ${text(t.says.en)} _Why:_ ${text(t.because.en)}`,
        )
        .join("\n"),
    ];
  },
};
