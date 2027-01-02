import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Ajv2020 } from "ajv/dist/2020.js";
import { METHODS } from "./methods/index.js";
import {
  LANGS,
  type About,
  type AnyMethod,
  type Card,
  type Edition,
  type Kept,
  type Lens,
  type Method,
  type Prediction,
  type Records,
  type Release,
  type Words,
} from "./methods/kit.js";
import { link, text } from "./methods/words.js";

/** Goes up by one when something is removed, renamed or changes meaning. See docs/lenses.md. */
export const LENS_FORMAT = 1;

const read = (path: string): unknown => JSON.parse(readFileSync(path, "utf8"));
const methodOf = (id: string): AnyMethod => {
  const m = METHODS[id];
  if (!m) throw new Error(`${id} has no file in src/methods`);
  return m;
};
const usedIn = (e: Edition): string[] => [...new Set(methodOf(e.lens).used(e))];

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

/** Everything we wrote in both languages, with the key it stands under. */
function* wordsIn(x: unknown, key = ""): Generator<[string, Words]> {
  if (Array.isArray(x)) for (const y of x) yield* wordsIn(y, key);
  else if (x && typeof x === "object") {
    if ("en" in x && "pt-BR" in x) yield [key, x as Words];
    else for (const [k, y] of Object.entries(x)) yield* wordsIn(y, k);
  }
}
/** Every id inside an edition, but not its own. */
const idsIn = (x: unknown): string[] =>
  Array.isArray(x)
    ? x.flatMap(idsIn)
    : x && typeof x === "object"
      ? [
          ...("id" in x && typeof x.id === "string" ? [x.id] : []),
          ...Object.values(x).flatMap(idsIn),
        ]
      : [];

/** Every title we gave to a prediction. A prediction at the surface of a dive gives its title to the whole dive. */
function* titled(x: unknown): Generator<[string, Words]> {
  if (Array.isArray(x)) for (const y of x) yield* titled(y);
  else if (x && typeof x === "object") {
    const o = x as {
      short?: Words;
      prediction?: string;
      surface?: { prediction?: string };
    };
    const id = o.prediction ?? o.surface?.prediction;
    if (id && o.short) yield [id, o.short];
    for (const y of Object.values(x)) yield* titled(y);
  }
}
const sentences = (s: string): string[] => s.split(/(?<=[.?!])\s+/);
const tooLong = (s: string): boolean => s.split(/\s+/).length > 18;

/** What is wrong with the cards as somebody wrote them. */
function cardProblems(cards: Record<string, Card>, r: Release): string[] {
  const known = new Set(r.predictions.map((p) => p.id));
  return Object.entries(cards).flatMap(([id, c]) => [
    ...(known.has(id) ? [] : [`cards: unknown prediction ${id}`]),
    ...LANGS.flatMap((l) =>
      sentences(c.summary[l])
        .filter(tooLong)
        .map((s) => `cards ${id}: "${s}" is over 18 words`),
    ),
  ]);
}

/** Every number in a text, written the same way in both languages. */
const numbers = (s: string, lang: (typeof LANGS)[number]): string[] =>
  (s.match(/\d+(?:[.,]\d+)*/g) ?? []).map((n) =>
    lang === "en"
      ? n.replaceAll(",", "")
      : n.replaceAll(".", "").replace(",", "."),
  );

/**
 * What to read again in a card, because its signals changed or left. The weekly loop can do that at any time, so it
 * never stops the build.
 */
export function cardWarnings(
  id: string,
  card: Card | undefined,
  r: Release,
): string[] {
  if (!card) return [];
  const records = [...r.signals, ...r.quotes];
  const mine = card.signals.map(
    (s) =>
      [
        s,
        records.find(
          (x) => x.id === s && x.predictions.some((l) => l.id === id),
        ),
      ] as const,
  );
  const said = new Set(
    mine.flatMap(([, s]) =>
      s
        ? numbers(
            [s.title, s.summary, s.quote, s.published.slice(0, 4)].join(" | "),
            "en",
          )
        : [],
    ),
  );
  const en = numbers(card.summary.en, "en");
  return [
    ...mine.flatMap(([s, found]) =>
      found ? [] : [`card ${id}: ${s} is gone, or no longer linked to it`],
    ),
    ...en
      .filter((n) => !said.has(n))
      .map((n) => `card ${id}: none of its signals says ${n}`),
    ...(en.sort().join() ===
    numbers(card.summary["pt-BR"], "pt-BR").sort().join()
      ? []
      : [`card ${id}: the two languages have different numbers`]),
  ];
}

/** What is wrong with the text as somebody wrote it. A prediction that moved later is no mistake. */
export function lensProblems(
  { lens, editions, cards }: Kept,
  r: Release,
): string[] {
  const bad: string[] = [];
  const known = new Set(r.predictions.map((p) => p.id));
  const max = lens.limits as unknown as Record<string, unknown>;
  for (const e of editions) {
    const say = (what: string): number =>
      bad.push(`${e.lens} ${e.id}: ${what}`);
    if ((e.approved_by === null) !== (e.approved_on === null))
      say("an approval needs both a person and a date");
    const ids = idsIn(Object.values(e));
    for (const id of new Set(ids.filter((x, i) => ids.indexOf(x) !== i)))
      say(`${id} is used twice`);
    for (const id of new Set([...usedIn(e), ...Object.keys(e.seen)]))
      if (!known.has(id)) say(`unknown prediction ${id}`);
    // The same prediction has the same name in every lens. Only the newest edition has to follow.
    if (cards && e === editions.at(-1)) {
      for (const id of usedIn(e))
        if (!cards[id]) say(`${id} has no card in lenses/cards.json`);
      for (const [id, short] of titled(e))
        for (const l of LANGS)
          if (cards[id] && cards[id].title[l] !== short[l])
            say(`"${short[l]}" isn't the title of ${id} in lenses/cards.json`);
    }
    for (const [key, words] of wordsIn(e))
      for (const l of LANGS) {
        const most = max[key];
        if (typeof most === "number" && words[l].length > most)
          say(
            `"${words[l]}" is over ${String(most)} characters, so it won't fit`,
          );
        for (const s of sentences(words[l]).filter(tooLong))
          say(`"${s}" is over 18 words, so it is hard to read`);
        if (words[l].includes("%")) say(`"${words[l]}" has a percentage`);
      }
    for (const x of methodOf(e.lens).problems(e, lens, r)) say(x);
  }
  return bad;
}

const PAGES =
  "https://github.com/carlbberg/open-futures/blob/main/pages/predictions";
const ORDER = ["supports", "weakens", "expects", "context"];

/** What we know today about a prediction. Only what a person or two AIs checked is shown. */
function evidence(
  p: Prediction,
  r: Release,
  e: Edition,
  most: number,
): About["evidence"] {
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
export function lensRelease<
  E extends Edition,
  L extends Lens,
  D extends object,
>(
  w: Kept<E, L>,
  r: Release,
  m = methodOf(w.lens.id) as unknown as Method<E, L, D>,
) {
  const e = w.editions.at(-1);
  if (!e) throw new Error(`${w.lens.id}: no edition`);
  const there = new Map(
    r.predictions
      .filter((p) => p.status !== "withdrawn")
      .map((p) => [p.id, p] as const),
  );
  const live: Records["live"] = (id) =>
    id === undefined ? undefined : there.get(id);
  const about: Records["about"] = (id) => {
    const p = live(id);
    return p
      ? {
          id: p.id,
          title: w.cards?.[p.id]?.title ?? null,
          summary: w.cards?.[p.id]?.summary ?? null,
          level: p.level,
          contested: p.contested,
          signals_for: p.signals_for,
          signals_against: p.signals_against,
          page: `${PAGES}/${p.id}.md`,
          evidence: evidence(p, r, e, w.lens.limits.facts),
        }
      : null;
  };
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
    ...m.draw(e, { about, live }, w.lens),
  };
}

/** What the drawing should be looked at for, although nobody wrote anything wrong. */
export function lensWarnings(w: Kept, r: Release): string[] {
  const e = w.editions.at(-1);
  if (!e) return [];
  const signs = new Set([...r.signals, ...r.quotes].map((s) => s.id));
  return [
    ...toReadAgain(e, r).map((x) => `read again, ${x}`),
    ...usedIn(e).flatMap((id) => cardWarnings(id, w.cards?.[id], r)),
    // A record can be withdrawn after somebody translated its title. That must not stop the build.
    ...Object.keys(e.titles)
      .filter((id) => !signs.has(id))
      .map((id) => `the title of ${id} is no longer needed`),
    ...methodOf(w.lens.id).thin(lensRelease(w, r), w.lens),
  ];
}

/** Reads every lens, and stops with a list of problems if one is wrong. */
export function loadLenses(root: string, r: Release): Kept[] {
  const home = join(root, "lenses");
  if (!existsSync(home)) return [];
  const bad: string[] = [];
  const cards = read(join(home, "cards.json")) as Record<string, Card>;
  const right = new Ajv2020({ allErrors: true }).compile(
    read(join(root, "schema", "cards.json")) as object,
  );
  if (!right(cards))
    throw new Error(
      (right.errors ?? [])
        .map((x) => `lenses/cards.json: ${x.instancePath} ${x.message ?? ""}`)
        .join("\n"),
    );
  bad.push(...cardProblems(cards, r));
  const all = readdirSync(home, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort()
    .map((name): Kept => {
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
      return {
        lens: read(join(home, name, "lens.json")) as Lens,
        editions,
        cards,
      };
    });
  if (bad.length === 0) for (const w of all) bad.push(...lensProblems(w, r));
  if (bad.length > 0) throw new Error(bad.join("\n"));
  return all;
}

/** The same edition as a page to read, for people who don't want the drawing. */
export function lensPages(all: Kept[], r: Release): Map<string, string> {
  return new Map(
    all.map((w): [string, string] => {
      const d = lensRelease(w, r);
      const m = methodOf(w.lens.id);
      return [
        `pages/lenses/${d.lens}.md`,
        `${[
          `# ${text(d.question.en)}`,
          `> **This is our own reading, not evidence.** ${m.note} ${d.approved_by === null ? "This edition is a draft." : `${text(d.approved_by)} approved it on ${d.approved_on ?? ""}.`}`,
          `Edition ${d.edition}. The method is ${link(d.method.name, d.method.url)}, by ${text(d.method.by)}, from ${String(d.method.year)}. A line with a link and a level is one of our predictions. The others are only here.`,
          ...m.page(d),
          "---",
          `${d.used_ai ? "Made by people and AI, with several rounds of review. " : ""}This page is written by \`npm run build\` from [the edition](../../lenses/${d.lens}/${d.edition}.json). [All trends and predictions](../README.md)`,
        ].join("\n\n")}\n`,
      ];
    }),
  );
}
