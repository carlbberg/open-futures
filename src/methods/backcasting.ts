import { bold, level, link, text } from "./words.js";
import {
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

/** A fact that shows a sign, and the title that it had when somebody read it for this sign. */
export interface Fact {
  signal: string;
  read_as: string;
}
export interface Sign {
  id: string;
  prediction?: string;
  short: Words;
  says?: Words;
  /** Why the next step towards the future needs this one first. */
  because: Words;
  facts?: Fact[];
  /** What those facts don't show. */
  but?: Words;
}
export interface Road {
  id: string;
  prediction: string;
  short: Words;
  scene: Words;
  /** From the future back to today. */
  signs: Sign[];
  against: Sign & { says: Words };
  today: Words;
}
export interface RoadEdition extends Edition {
  roads: Road[];
}
export interface RoadLens extends Lens {
  /** What else somebody opened to use the method, and what for. */
  read: { name: string; by: string; year: number; url: string; for: Words }[];
  limits: {
    roads: Range;
    signs: Range;
    scene: number;
    short: number;
    says: number;
    because: number;
    but: number;
    today: number;
    facts: number;
  };
}
export type Roads = Kept<RoadEdition, RoadLens>;

/** Burns, glimmers or stands dark. A lamp only burns for a checked fact. */
export type Light = "burns" | "waits" | "dark";
interface Shown {
  title: { en: string; "pt-BR": string | null };
  publisher: string;
  url: string;
  published: string;
}
interface DrawnSign {
  id: string;
  short: Words;
  says: Words;
  because: Words;
  /** Set if the sign is itself one of our predictions. */
  prediction: About | null;
  light: Light;
  /** The checked facts that light it. */
  facts: Shown[];
  /** How many more records may show it, and wait for a check or for somebody to read them again. */
  waiting: number;
  /** Facts that have another title now, or that no longer belong to this prediction. */
  reread: string[];
  but: Words | null;
}
interface DrawnRoad {
  id: string;
  short: Words;
  says: Words;
  scene: Words;
  prediction: About | null;
  signs: DrawnSign[];
  against: DrawnSign;
  today: Words;
}
interface Drawing {
  read: RoadLens["read"];
  roads: DrawnRoad[];
}

/** Words that say that nobody knows. Every sign that we imagined needs one of them. */
const OPEN = {
  en: /\b(could|may|might|some)\b/i,
  "pt-BR": /\b(poderia|poderiam|pode|podem|talvez|algum|alguns|algumas)\b/i,
};
const all = (r: Road): Sign[] => [...r.signs, r.against];

function lit(
  s: Sign,
  p: About | null,
  linked: string[],
): Pick<DrawnSign, "light" | "facts" | "waiting" | "reread" | "but"> {
  const checked = (p?.evidence.shown ?? []).filter((x) => x.kind === "fact");
  const mine = (s.facts ?? []).map((f) => ({
    id: f.signal,
    now: checked.find((x) => x.id === f.signal),
    as: f.read_as,
  }));
  const good = mine.flatMap(({ now, as }) =>
    now && now.title.en === as ? [now] : [],
  );
  // A fact that left the records, or this prediction, doesn't count as waiting.
  const waiting = mine.filter((m) => linked.includes(m.id)).length;
  return {
    light:
      good.length > 0 ? "burns" : waiting - good.length > 0 ? "waits" : "dark",
    facts: good.map(({ title, publisher, url, published }) => {
      return { title, publisher, url, published };
    }),
    waiting: waiting - good.length,
    reread: mine
      .filter((m) => !linked.includes(m.id) || (m.now && !good.includes(m.now)))
      .map((m) => m.id),
    but: good.length > 0 ? (s.but ?? null) : null,
  };
}

const SAYS: Record<Light, string> = {
  burns: "Seen",
  waits: "Maybe seen, waits for a check",
  dark: "We have no signal for it yet",
};

/** How would we know that it is coming? */
export const backcasting: Method<RoadEdition, RoadLens, Drawing> = {
  used: (e) =>
    e.roads.flatMap((r) => [
      r.prediction,
      ...r.signs.flatMap((s) => s.prediction ?? []),
    ]),

  problems(e, { limits: max }) {
    const bad: string[] = [];
    const say = (what: string): number => bad.push(what);
    if (!within(e.roads.length, max.roads))
      say(`the drawing takes ${span(max.roads)} roads`);
    for (const r of e.roads) {
      if (!within(r.signs.length, max.signs))
        say(`${r.id}: the drawing takes ${span(max.signs)} signs`);
      const used = all(r).flatMap((s) => (s.facts ?? []).map((f) => f.signal));
      for (const id of new Set(used.filter((x, i) => used.indexOf(x) !== i)))
        say(`${r.id}: ${id} can light only one lamp`);
      for (const s of all(r))
        for (const l of ["en", "pt-BR"] as const)
          if (s.says && !OPEN[l].test(s.says[l]))
            say(`${s.id}: "${s.says[l]}" sounds as if it were sure`);
    }
    return bad;
  },

  draw(e, { about, live }: Records, { read }) {
    const roads = e.roads.flatMap((r) => {
      const p = live(r.prediction);
      if (!p) return [];
      const here = about(p.id);
      const draw = (s: Sign, says: Words): DrawnSign => ({
        id: s.id,
        short: s.short,
        says,
        because: s.because,
        prediction: about(s.prediction),
        ...lit(s, here, p.signals),
      });
      return [
        {
          id: r.id,
          short: r.short,
          says: p.statement as Words,
          scene: r.scene,
          prediction: here,
          // A sign that was a prediction leaves with it. Its lamp stays dark and has no name.
          signs: r.signs.flatMap((s) => {
            const says = s.prediction
              ? (live(s.prediction)?.statement as Words | undefined)
              : s.says;
            return says ? [draw(s, says)] : [];
          }),
          against: draw(r.against, r.against.says),
          today: r.today,
        },
      ];
    });
    return { read, roads };
  },

  thin(d, { limits: max }) {
    const out: string[] = [];
    if (d.roads.length < max.roads[0])
      out.push(
        `only ${String(d.roads.length)} roads are left, and the drawing was made for ${span(max.roads)}`,
      );
    for (const r of d.roads) {
      if (r.signs.length < max.signs[0])
        out.push(
          `${r.id}: only ${String(r.signs.length)} signs are left, because predictions were withdrawn`,
        );
      for (const s of [...r.signs, r.against])
        for (const id of s.reread)
          out.push(
            `${s.id}: ${id} changed or left. If it still shows this sign, copy its title to read_as`,
          );
    }
    return out;
  },

  note: "It starts in a future and walks back to today. Backcasting usually starts from a future that people want. We start from predictions, wanted or not. Each sign is something that we would see on the way, if that future were coming.",

  page(d) {
    const line = (s: DrawnSign, why = "Why first"): string =>
      `${bold(s.short.en)} ${text(s.says.en)}${level(s.prediction)} _${why}:_ ${text(s.because.en)} _${s.prediction ? "This is a prediction itself" : SAYS[s.light]}._${s.facts.map((f) => ` ${link(f.title.en, f.url)}, ${text(f.publisher)}.`).join("")}${s.but ? ` _But:_ ${text(s.but.en)}` : ""}`;
    return [
      "The order is ours. A sign counts as seen only if two AIs or a person have checked a signal that shows it.",
      ...d.roads.flatMap((r) => [
        `## ${text(r.short.en)}`,
        `**${text(r.says.en)}**${level(r.prediction)}`,
        "From the future back to today:",
        r.signs.map((s, i) => `${String(i + 1)}. ${line(s)}`).join("\n"),
        `**A sign that it is not coming:** ${line(r.against, "Why")}`,
        text(r.today.en),
      ]),
      `For the method we also read ${d.read.map((x) => `${link(x.name, x.url)}, by ${text(x.by)}, ${String(x.year)}`).join(", and ")}.`,
    ];
  },
};
