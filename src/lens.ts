import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Ajv2020 } from "ajv/dist/2020.js";
import { link, text, titleOf } from "./pages.js";
import type { release } from "./release.js";

type Release = ReturnType<typeof release>;
type Prediction = Release["predictions"][number];

/** Goes up by one when something is removed, renamed or changes meaning. See docs/lenses.md. */
export const LENS_FORMAT = 1;

export interface Words {
  en: string;
  "pt-BR": string;
}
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
/** What we wrote in one month. It points to predictions, and never copies what they say. */
export interface Edition {
  id: string;
  lens: string;
  written_on: string;
  added_by: string;
  used_ai: boolean;
  approved_by: string | null;
  approved_on: string | null;
  stones: Stone[];
  together: Meeting[];
  titles: Record<string, string>;
  seen: Record<string, string>;
}
type Range = [number, number];
/** The question, who made the method, and what the drawing was tested with. */
export interface Lens {
  id: string;
  question: Words;
  method: { name: string; by: string; year: number; url: string };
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
export interface Wheel {
  lens: Lens;
  /** From the oldest to the newest. */
  editions: Edition[];
}

const read = (path: string): unknown => JSON.parse(readFileSync(path, "utf8"));
const LANGS = ["en", "pt-BR"] as const;

type Placed = Consequence & { depth: number };
/** Every consequence under a stone or another consequence, with its step. */
const below = (items: Consequence[], depth = 1): Placed[] =>
  items.flatMap((c) => [{ ...c, depth }, ...below(c.next ?? [], depth + 1)]);
const allOf = (e: Edition): Placed[] => e.stones.flatMap((s) => below(s.next));
const usedIn = (e: Edition): string[] => [
  ...new Set([
    ...e.stones.map((s) => s.prediction),
    ...allOf(e).flatMap((c) => c.prediction ?? []),
  ]),
];

/** How a prediction stands, in one line. When it changes, somebody reads the lens again. */
const stands = (p: Prediction): string =>
  `${p.status === "withdrawn" ? "withdrawn" : `${p.level}${p.contested ? ", contested" : ""}`} | ${p.statement.en}`;

export const seenNow = (e: Edition, r: Release): Record<string, string> =>
  Object.fromEntries(
    usedIn(e)
      .sort()
      .flatMap((id) => {
        const p = r.predictions.find((x) => x.id === id);
        return p ? [[id, stands(p)]] : [];
      }),
  );

/** The predictions that moved since this was written, and how. */
export const toReadAgain = (e: Edition, r: Release): string[] =>
  Object.entries(seenNow(e, r))
    .filter(([id, now]) => e.seen[id] !== now)
    .map(([id, now]) => `${id}: was "${e.seen[id] ?? "new"}", now "${now}"`);

const within = (n: number, [min, max]: Range): boolean => n >= min && n <= max;
const span = ([min, max]: Range): string =>
  min === max ? String(min) : `${String(min)} to ${String(max)}`;

/** What is wrong with the text as somebody wrote it. A prediction that moved later is no mistake. */
export function lensProblems({ lens, editions }: Wheel, r: Release): string[] {
  const bad: string[] = [];
  const known = new Set(r.predictions.map((p) => p.id));
  const signs = new Set([...r.signals, ...r.quotes].map((s) => s.id));
  const max = lens.limits;
  for (const e of editions) {
    const say = (what: string): number =>
      bad.push(`${e.lens} ${e.id}: ${what}`);
    if ((e.approved_by === null) !== (e.approved_on === null))
      say("an approval needs both a person and a date");
    const items = allOf(e);
    const ids = [...e.stones, ...items].map((x) => x.id);
    for (const id of new Set(ids.filter((x, i) => ids.indexOf(x) !== i)))
      say(`${id} is used twice`);
    for (const id of usedIn(e))
      if (!known.has(id)) say(`unknown prediction ${id}`);
    for (const id of Object.keys(e.titles))
      if (!signs.has(id)) say(`a title for the unknown record ${id}`);
    if (!within(e.stones.length, max.stones))
      say(`the drawing takes ${span(max.stones)} stones`);
    for (const s of e.stones)
      if (!within(s.next.length, max.next_first))
        say(`${s.id}: the drawing takes ${span(max.next_first)} next to it`);
    for (const c of items) {
      if (c.depth > max.deepest)
        say(`${c.id}: deeper than ${String(max.deepest)} steps`);
      if (c.next && !within(c.next.length, max.next_later))
        say(`${c.id}: the drawing takes ${span(max.next_later)} next to it`);
    }
    for (const x of [...e.stones, ...items, ...e.together])
      for (const key of ["question", "short", "says", "because"] as const)
        for (const l of LANGS) {
          const words = (x as Partial<Record<typeof key, Words>>)[key]?.[l];
          if (words && words.length > max[key])
            say(
              `"${words}" is over ${String(max[key])} characters, so it won't fit`,
            );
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
  }
  return bad;
}

const PAGES =
  "https://github.com/carlbberg/open-futures/blob/main/pages/predictions";
const ORDER = ["supports", "weakens", "expects", "context"];

/** What we know today about a prediction. Only what a person or two AIs checked is shown. */
function evidence(p: Prediction, r: Release, e: Edition, most: number) {
  const mine = [...r.signals, ...r.quotes].flatMap((s) =>
    s.predictions
      .filter((l) => l.id === p.id)
      .map((l) => ({ s, effect: l.effect })),
  );
  const checked = mine.filter(
    ({ s }) => s.checked === "two AIs" || s.checked === "a person",
  );
  const quotes = new Set(r.quotes.map((q) => q.id));
  checked.sort(
    (a, b) =>
      ORDER.indexOf(a.effect) - ORDER.indexOf(b.effect) ||
      b.s.published.localeCompare(a.s.published),
  );
  // Whatever has to be left out, it is never the only fact that points the other way.
  const against = checked.findIndex((x) => x.effect === "weakens");
  if (against >= most)
    checked.splice(most - 1, 0, ...checked.splice(against, 1));
  return {
    shown: checked.slice(0, most).map(({ s, effect }) => ({
      id: s.id,
      kind: quotes.has(s.id) ? ("quote" as const) : ("fact" as const),
      effect,
      title: { en: s.title, "pt-BR": e.titles[s.id] ?? null },
      publisher:
        r.sources.find((x) => x.id === s.source)?.publisher ?? s.source,
      url: s.url,
      published: s.published,
    })),
    checked: checked.length,
    waiting: mine.length - checked.length,
  };
}

/** The newest edition, joined with what the records say today. This is all that the drawing reads. */
export function lensRelease(w: Wheel, r: Release) {
  const e = w.editions.at(-1);
  if (!e) throw new Error(`${w.lens.id}: no edition`);
  const live = new Map(
    r.predictions
      .filter((p) => p.status !== "withdrawn")
      .map((p) => [p.id, p] as const),
  );
  const about = (id: string | undefined) => {
    const p = id === undefined ? undefined : live.get(id);
    return p
      ? {
          id: p.id,
          level: p.level,
          contested: p.contested,
          signals_for: p.signals_for,
          signals_against: p.signals_against,
          page: `${PAGES}/${p.id}.md`,
          evidence: evidence(p, r, e, w.lens.limits.facts),
        }
      : null;
  };
  type Drawn = {
    id: string;
    short: Words;
    says: Words;
    because: Words | null;
    prediction: ReturnType<typeof about>;
    next: Drawn[];
  };
  // A prediction that was withdrawn leaves the drawing, with everything that followed from it.
  const draw = (items: Consequence[]): Drawn[] =>
    items.flatMap((c) => {
      const says = c.prediction
        ? live.get(c.prediction)?.statement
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
    const p = live.get(s.prediction);
    return p
      ? [
          {
            id: s.id,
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
    format: LENS_FORMAT,
    lens: w.lens.id,
    edition: e.id,
    as_of: r.as_of,
    question: w.lens.question,
    method: w.lens.method,
    credit: r.credit,
    licence: r.licence,
    /** True while a person has yet to approve the text, or to check the records behind it. */
    draft: r.draft || e.approved_by === null,
    used_ai: e.used_ai,
    approved_by: e.approved_by,
    approved_on: e.approved_on,
    stones,
    together: e.together.filter((t) => t.stones.every((s) => there.has(s))),
  };
}
export type LensRelease = ReturnType<typeof lensRelease>;

/** What the drawing should be looked at for, although nobody wrote anything wrong. */
export function lensWarnings(w: Wheel, r: Release): string[] {
  const e = w.editions.at(-1);
  if (!e) return [];
  const out = toReadAgain(e, r).map((x) => `read again, ${x}`);
  const drawn = lensRelease(w, r);
  if (drawn.stones.length < w.lens.limits.stones[0])
    out.push(
      `only ${String(drawn.stones.length)} stones are left, and the drawing was made for ${span(w.lens.limits.stones)}`,
    );
  for (const s of drawn.stones)
    if (s.next.length < w.lens.limits.next_first[0])
      out.push(
        `${s.id}: only ${String(s.next.length)} next to it, because predictions were withdrawn`,
      );
  return out;
}

/** Reads every lens, and stops with a list of problems if one is wrong. */
export function loadLenses(root: string, r: Release): Wheel[] {
  const home = join(root, "lenses");
  if (!existsSync(home)) return [];
  const bad: string[] = [];
  const all = readdirSync(home, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort()
    .map((name): Wheel => {
      const check = new Ajv2020({ allErrors: true }).compile(
        read(join(root, "schema", "lenses", `${name}.json`)) as object,
      );
      const editions = readdirSync(join(home, name))
        .filter((f) => /^\d{4}-\d{2}\.json$/.test(f))
        .sort()
        .map((f) => {
          const data = read(join(home, name, f)) as Edition;
          const file = `lenses/${name}/${f}`;
          if (!check(data))
            for (const x of check.errors ?? [])
              bad.push(`${file}: ${x.instancePath || "/"} ${x.message ?? ""}`);
          if (`${data.id}.json` !== f)
            bad.push(`${file}: the id is not the file name`);
          return data;
        });
      if (editions.length === 0) bad.push(`lenses/${name}: no edition`);
      return { lens: read(join(home, name, "lens.json")) as Lens, editions };
    });
  if (bad.length === 0) for (const w of all) bad.push(...lensProblems(w, r));
  if (bad.length > 0) throw new Error(bad.join("\n"));
  return all;
}

/** Bold words with a full stop, unless they already end a sentence. */
const bold = (words: string): string =>
  `**${text(words)}${/[.?!]$/.test(words) ? "" : "."}**`;

/** The same edition as a page to read, for people who don't want the drawing. */
export function lensPages(all: Wheel[], r: Release): Map<string, string> {
  return new Map(
    all.map((w): [string, string] => {
      const d = lensRelease(w, r);
      type Item = (typeof d.stones)[number]["next"][number];
      const source = (p: Item["prediction"]): string =>
        p
          ? ` (${link(titleOf(p.id), `../predictions/${p.id}.md`)}, ${p.level})`
          : "";
      const line = (c: Item, depth: number): string[] => [
        `${"  ".repeat(depth)}- ${bold(c.short.en)} ${text(c.says.en)} _Why:_ ${text(c.because?.en ?? "")}${source(c.prediction)}`,
        ...c.next.flatMap((x) => line(x, depth + 1)),
      ];
      const name = (id: string | undefined): string =>
        d.stones.find((s) => s.id === id)?.short.en ?? "";
      const { method: m } = d;
      return [
        `pages/lenses/${d.lens}.md`,
        `${[
          `# ${text(d.question.en)}`,
          `> **This is our own reading, not evidence.** It says what could follow if a prediction came true. ${d.approved_by === null ? "This edition is a draft." : `${text(d.approved_by)} approved it on ${d.approved_on ?? ""}.`}`,
          `Edition ${d.edition}. The method is the ${link(m.name, m.url)}, by ${text(m.by)}, from ${String(m.year)}. Each line follows from the one it stands under. A line with a link and a level is one of our predictions. The others are only here.`,
          ...d.stones.flatMap((s) => [
            `## ${text(s.question.en)}`,
            `**${text(s.says.en)}**${source(s.prediction)}`,
            s.next.flatMap((c) => line(c, 0)).join("\n"),
          ]),
          "## Where two of them meet",
          d.together
            .map(
              (t) =>
                `- **${text(name(t.stones[0]))} + ${text(name(t.stones[1]))}:** ${bold(t.short.en)} ${text(t.says.en)} _Why:_ ${text(t.because.en)}`,
            )
            .join("\n"),
          "---",
          `${d.used_ai ? "Made by people and AI, with several rounds of review. " : ""}This page is written by \`npm run build\` from [the edition](../../lenses/${d.lens}/${d.edition}.json). [All trends and predictions](../README.md)`,
        ].join("\n\n")}\n`,
      ];
    }),
  );
}
