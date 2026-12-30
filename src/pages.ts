import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { predicts } from "./level.js";
import { cited } from "./records.js";
import type { Released, release } from "./release.js";

type Release = ReturnType<typeof release>;
/** A prediction, or an idea: that one has no level. */
type Prediction = Released;
/** A signal or a quote. */
type Signal = Release["signals"][number];
type Trend = Release["trends"][number];

/** Where the pages live. Nothing in here is written by hand. */
export const FOLDER = "pages";

const AREAS: [Prediction["area"], string][] = [
  ["work-and-money", "Work and money"],
  ["technology", "Technology"],
  ["health", "Health"],
  ["education", "Education"],
  ["everyday-life", "Everyday life"],
];
const RELATIONS: [Prediction["relations"][number]["type"], string][] = [
  ["part_of", "Part of"],
  ["includes", "Includes"],
  ["leads_to", "Leads to"],
  ["follows_from", "Follows from"],
  ["works_against", "Works against"],
  ["held_back_by", "Held back by"],
  ["contradicts", "Contradicts"],
  ["related", "Related"],
];
const SIDES: [Signal["predictions"][number]["effect"], string][] = [
  ["supports", "Points towards it"],
  ["weakens", "Points against it"],
  ["context", "Adds context, but doesn't count"],
];
/** What we say ourselves is marked, so nobody takes it for a fact. */
const PART_TITLES: [keyof Trend["text"], string][] = [
  ["now", "What we can see now"],
  ["why", "Why it may be happening (our reading)"],
  ["against", "What goes against it"],
  ["meaning", "What it could mean (our reading)"],
  ["unknown", "What we don't know"],
];
const NAMES: Record<string, string> = {
  ai: "AI",
  ais: "AIs",
  tv: "TV",
  us: "US",
  eu: "EU",
};

/** Records are plain text, so nothing in them may turn into formatting, a link or HTML. */
const text = (s: string): string =>
  s
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[\\`*_[\]<>|~$#]/g, "\\$&")
    .replace(/&/g, "&amp;");
const link = (label: string, to: string): string =>
  `[${text(label)}](<${to.replace(/[<>\s]/g, encodeURIComponent)}>)`;

/** A prediction or an idea has no title of its own, so its id is written as words. */
export function titleOf(id: string): string {
  const words = id
    .split("-")
    .map((w) => NAMES[w] ?? w)
    .join(" ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const section = (title: string, lines: string[]): string[] =>
  lines.length === 0 ? [] : [`## ${title}`, lines.join("\n")];
const plural = (n: number, one: string): string =>
  `${String(n)} ${one}${n === 1 ? "" : "s"}`;
const levelOf = (c: Prediction): string =>
  c.outcome?.answer ??
  (c.level === null ? "idea" : `${c.level}${c.contested ? ", contested" : ""}`);
/** The folder of its page and of its record. */
const homeOf = (c: Prediction): string =>
  c.level === null ? "ideas" : "predictions";
const futuresOf = (r: Release): Prediction[] => [...r.predictions, ...r.ideas];
/** The page of one of them, from the page of another one or of a trend. */
const pageOf = (id: string, r: Release): string => {
  const c = futuresOf(r).find((x) => x.id === id);
  return `../${c ? homeOf(c) : "predictions"}/${id}.md`;
};
/**
 * Many records were written when a prediction was still called a claim. Their words stay, because
 * a new word would end the checks of a signal. So only the page says it in the new way.
 */
const renamed = (why: string, c: Prediction): string =>
  why.replace(
    /\b(the (?:wider )?)claim\b/gi,
    `$1${c.level === null ? "idea" : "prediction"}`,
  );

/** The interest as part of a sentence. */
const gain = (interest: string): string =>
  interest
    .replace(/\.$/, "")
    .replace(/^(?!United )[A-Z](?=[a-z-]* )/, (l) => l.toLowerCase());

/** Said only when it is true, and never so that an AI looks like a person. */
const checkedBy = (s: Signal): string =>
  s.checked === "a person" || s.checked === "two AIs"
    ? `\\\n  _Checked by:_ ${s.checked}`
    : "";

/** Who published it, and what they may gain from it. */
function publisherOf(id: string, r: Release): string {
  const s = r.sources.find((x) => x.id === id);
  return s ? `${text(s.publisher)} (${text(gain(s.interest))})` : text(id);
}

/** The last day somebody searched for evidence on one side. */
const lastSearch = (c: Prediction, side: "for" | "against"): string =>
  c.search_log
    .filter((l) => l.looked_for === side && l.searched !== false)
    .map((l) => l.on)
    .sort()
    .at(-1) ?? "not yet";

const newest = (a: { s: Signal }, b: { s: Signal }): number =>
  b.s.published.localeCompare(a.s.published);
/** The signals or quotes about one of them, each with its reason. */
const linkedTo = (c: Prediction, items: Signal[]) =>
  items
    .flatMap((s) =>
      s.predictions.filter((l) => l.id === c.id).map((l) => ({ s, ...l })),
    )
    .sort(newest);

const signalsOf = (c: Prediction, r: Release): string[] =>
  SIDES.flatMap(([effect, title]) =>
    section(
      title,
      linkedTo(c, r.signals)
        .filter((m) => m.effect === effect)
        .map(
          ({ s, why }) =>
            `- **${link(s.title, s.url)}**\\\n  ${publisherOf(s.source, r)}, ${s.published}. ${text(s.summary ?? "")}\\\n  ${s.quote === null ? "_No quote:_ the link opens a table of figures." : `_In the source:_ "${text(s.quote)}"`}${checkedBy(s)}\\\n  _Why it's here:_ ${text(renamed(why, c))}`,
        ),
    ),
  );

/** Several quotes can repeat one study. Then it is one prediction, told more than once. */
function sameOrigin(quotes: Signal[], r: Release): string[] {
  const origins = [...new Set(quotes.map((s) => s.origin_id))];
  return origins
    .map((o) => quotes.filter((s) => s.origin_id === o))
    .filter((g) => g.length > 1)
    .map((g) => {
      const names = g.map(
        (s) => r.sources.find((x) => x.id === s.source)?.publisher ?? s.source,
      );
      return `**Same origin:** the quotes from ${text(names.slice(0, -1).join(", "))} and ${text(names.at(-1) ?? "")} rest on the same figures or study. This is one prediction, told ${g.length === 2 ? "twice" : `${String(g.length)} times`}.`;
    });
}

function quotesOf(c: Prediction, r: Release): string[] {
  const all = linkedTo(c, r.quotes);
  const show = (items: typeof all): string =>
    items
      .map(
        ({ s, why }) =>
          `- **${link(s.title, s.url)}**\\\n  ${publisherOf(s.source, r)}, ${s.published}, ${s.type}.${s.summary ? ` ${text(s.summary)}` : ""}\\\n  _In the source:_ "${text(s.quote ?? "")}"${checkedBy(s)}\\\n  _Compared with our sentence:_ ${text(renamed(why, c))}`,
      )
      .join("\n");
  const [who, others] = [true, false].map((yes) =>
    all.filter((m) => predicts(m.s.type, m.effect) === yes),
  ) as [typeof all, typeof all];
  return [
    ...(who.length === 0
      ? []
      : [
          "## Who predicts it",
          "The sentence at the top is our wording, so that it can be checked. These sources say it in their own words.",
          show(who),
          ...sameOrigin(
            who.map((m) => m.s),
            r,
          ),
        ]),
    ...(others.length === 0
      ? []
      : [
          "## Others who talk about it",
          "They don't predict it. They ask for it, plan it, imagine it, or speak about something close.",
          show(others),
        ]),
  ];
}

function predictionPage(c: Prediction, r: Release): string {
  const signals = linkedTo(c, [...r.signals, ...r.quotes]).map((m) => m.s);
  const checked = signals.filter((s) => s.checked_by !== null);
  const byAis = signals.filter((s) => s.checked === "two AIs").length;
  const next =
    c.level === "speculative" || c.level === "early signs"
      ? ` To go up a level it needs ${c.missing.map(text).join(", and ")}.`
      : "";
  const facts = `${plural(c.signals_for, "independent signal")} for it, ${String(c.signals_against)} against it.`;
  return [
    `# ${titleOf(c.id)}`,
    `> ${text(c.statement.en)}`,
    c.level === null
      ? `**This is an idea.** We haven't found anyone who predicts this, so it has no level. ${facts}`
      : `**Level:** [${levelOf(c)}](../../docs/levels.md). ${facts}${next}`,
    `**It's wrong if:** ${text(c.wrong_if)}`,
    ...(c.outcome
      ? [`**What happened:** ${c.outcome.answer}. ${text(c.outcome.why)}`]
      : []),
    ...(c.status === "withdrawn"
      ? [`**This ${c.level === null ? "idea" : "prediction"} was withdrawn.**`]
      : []),
    ...quotesOf(c, r),
    ...signalsOf(c, r),
    ...section(
      "Part of a trend",
      r.trends
        .filter((t) => t.predictions.some((l) => l.id === c.id))
        .map((t) => `- ${link(t.title, `../trends/${t.id}.md`)}`),
    ),
    ...section(
      "Connected predictions and ideas",
      RELATIONS.flatMap(([type, label]) =>
        c.relations
          .filter((l) => l.type === type)
          .map(
            (l) =>
              `- **${label}:** ${link(titleOf(l.prediction), pageOf(l.prediction, r))}. ${text(renamed(l.why, c))}`,
          ),
      ),
    ),
    ...section(
      "What we didn't find",
      c.not_found.map((g) => `- ${text(g)}`),
    ),
    ...section(
      "Seen, but not counted",
      c.not_counted.map(
        (n) =>
          `- ${text(n.says)} ${link(n.publisher, n.url)}${n.opened ? "" : " _(not opened: we only saw this in search results)_"}`,
      ),
    ),
    `**Last search for evidence:** for it, ${lastSearch(c, "for")}; against it, ${lastSearch(c, "against")}.`,
    "---",
    `${checked.length === 0 ? "An AI assistant wrote the summaries, and no person has checked them yet. Read the source before you use one." : `A person has checked ${String(checked.length)} of ${plural(signals.length, "source record")}.`}${byAis === 0 ? "" : ` Two AIs from different companies have checked ${String(byAis)} of ${plural(signals.length, "source record")}.`} Last looked at on ${c.last_checked}.`,
    `[All trends, predictions and ideas](../README.md) · [The data behind this page](../../${homeOf(c)}/${c.id}.json)`,
  ].join("\n\n");
}

/** Other websites link to the old address, so it leads to the new page. */
const movedPage = (c: Prediction): string =>
  [
    `# ${titleOf(c.id)}`,
    `> ${text(c.statement.en)}`,
    `This page has moved. What we used to call a claim is now a prediction or an idea. **[Read the new page](<../${homeOf(c)}/${c.id}.md>)**.`,
  ].join("\n\n");

/** A paragraph, with each signal id turned into a link that names the publisher. */
function sourced(paragraph: string, r: Release): string {
  const ids = cited(paragraph);
  return paragraph
    .split(/\{[^{}]*\}/)
    .map((part, i) => {
      const s = r.signals.find((x) => x.id === ids[i]);
      const name = r.sources.find((x) => x.id === s?.source)?.publisher;
      const space = part.endsWith(" ") ? " " : "";
      const start = part.startsWith(" ") ? " " : "";
      return `${start}${text(part)}${space}${s ? `(${link(name ?? s.source, s.url)})` : ""}`;
    })
    .join("")
    .trim();
}

function trendPage(t: Trend, r: Release): string {
  const behind = t.predictions.flatMap((l) => {
    const c = futuresOf(r).find((x) => x.id === l.id);
    return c ? [{ c, why: l.why }] : [];
  });
  const ideas = behind.filter(({ c }) => c.level === null).length;
  const parts = [
    ...(ideas < behind.length
      ? [plural(behind.length - ideas, "prediction")]
      : []),
    ...(ideas > 0 ? [plural(ideas, "idea")] : []),
  ];
  const paragraphs = (p: string[]): string =>
    p.map((x) => sourced(x, r)).join("\n\n");
  return [
    `# ${text(t.title)}`,
    `> ${text(t.statement.en)}`,
    paragraphs(t.text.summary),
    `**Behind it:** ${parts.join(" and ")}, with ${plural(t.facts_for, "independent fact")} for them and ${String(t.facts_against)} against.`,
    `**It's wrong if:** ${text(t.wrong_if)}`,
    ...(t.status === "withdrawn" ? ["**This trend was withdrawn.**"] : []),
    ...PART_TITLES.flatMap(([part, title]) => [
      `## ${title}`,
      paragraphs(t.text[part]),
    ]),
    "## The predictions and ideas behind it",
    ...(ideas > 0
      ? ["An idea is something that nobody predicts, as far as we know."]
      : []),
    [
      "| Prediction or idea | Level | For / against | Why it's here |",
      "| --- | --- | --- | --- |",
      ...behind.map(
        ({ c, why }) =>
          `| ${link(titleOf(c.id), pageOf(c.id, r))} | ${levelOf(c)} | ${String(c.signals_for)} / ${String(c.signals_against)} | ${text(renamed(why, c))} |`,
      ),
    ].join("\n"),
    "---",
    `A trend sums up what its predictions and ideas have in common. It isn't extra proof, and it never changes the level of a prediction. ${t.used_ai ? "An AI assistant wrote this text. " : ""}${t.approved_by === null ? "No person has approved the text yet." : `${text(t.approved_by)} approved the text on ${t.approved_on ?? ""}.`} Last looked at on ${t.last_checked}.`,
    `[All trends, predictions and ideas](../README.md) · [The data behind this page](../../trends/${t.id}.json)`,
  ].join("\n\n");
}

function indexPage(r: Release): string {
  const byTitle = (a: Prediction, b: Prediction): number =>
    titleOf(a.id).localeCompare(titleOf(b.id), "en");
  const start = (c: Prediction): string =>
    `| ${link(titleOf(c.id), `${homeOf(c)}/${c.id}.md`)} | ${text(c.statement.en)} |`;
  const count = (c: Prediction): string =>
    `${String(c.signals_for)} / ${String(c.signals_against)} |`;
  return [
    "# Trends, predictions and ideas",
    `A prediction is something that at least one source says will happen, or could happen, by 2040. There are ${plural(r.predictions.length, "prediction")} here. An idea is something that could happen, but we haven't found anyone who predicts it. There are ${plural(r.ideas.length, "idea")}.`,
    `> ${text(r.notice)}`,
    "**Level** goes from speculative to early signs, plausible and likely. **Contested** means that at least one signal points the other way. **For / against** counts independent signals. [How levels work](../docs/levels.md).",
    "## Trends",
    "A trend is a direction that several predictions and ideas point to. Each fact behind it counts once.",
    [
      "| Trend | What it says | Predictions and ideas | Facts for / against |",
      "| --- | --- | --- | --- |",
      ...r.trends.map(
        (t) =>
          `| ${link(t.title, `trends/${t.id}.md`)} | ${text(t.statement.en)} | ${String(t.predictions.length)} | ${String(t.facts_for)} / ${String(t.facts_against)} |`,
      ),
    ].join("\n"),
    "## Predictions",
    "The sentences are ours, so that they can be checked. Each page shows who predicts it, in their own words.",
    ...AREAS.flatMap(([area, title]) => {
      const mine = r.predictions.filter((c) => c.area === area).sort(byTitle);
      return mine.length === 0
        ? []
        : [
            `### ${title}`,
            [
              "| Prediction | What it says | Level | For / against |",
              "| --- | --- | --- | --- |",
              ...mine.map((c) => `${start(c)} ${levelOf(c)} | ${count(c)}`),
            ].join("\n"),
          ];
    }),
    "## Ideas",
    "We haven't found anyone who predicts these, so they have no level. The facts for and against them still count for the trends.",
    ...AREAS.flatMap(([area, title]) => {
      const mine = r.ideas.filter((c) => c.area === area).sort(byTitle);
      return mine.length === 0
        ? []
        : [
            `### ${title}: ideas`,
            [
              "| Idea | What it says | For / against |",
              "| --- | --- | --- |",
              ...mine.map((c) => `${start(c)} ${count(c)}`),
            ].join("\n"),
          ];
    }),
    "---",
    "These pages are written by `npm run build` from the records. Change the records, not the pages.",
  ].join("\n\n");
}

/** Every page, by its place in the repository. The same records always give the same pages. */
export const pages = (r: Release): Map<string, string> =>
  new Map([
    [`${FOLDER}/README.md`, `${indexPage(r)}\n`],
    ...r.trends.map((t): [string, string] => [
      `${FOLDER}/trends/${t.id}.md`,
      `${trendPage(t, r)}\n`,
    ]),
    ...futuresOf(r).flatMap((c): [string, string][] => [
      [`${FOLDER}/${homeOf(c)}/${c.id}.md`, `${predictionPage(c, r)}\n`],
      [`${FOLDER}/claims/${c.id}.md`, `${movedPage(c)}\n`],
    ]),
  ]);

const onDisk = (root: string): string[] =>
  existsSync(join(root, FOLDER))
    ? readdirSync(join(root, FOLDER), { recursive: true, encoding: "utf8" })
        .filter((f) => f.endsWith(".md"))
        .map((f) => `${FOLDER}/${f.replaceAll("\\", "/")}`)
    : [];

/** The pages that don't match the records: changed by hand, missing, or left behind. */
export function outdated(root: string, wanted: Map<string, string>): string[] {
  const there = onDisk(root);
  return [
    ...[...wanted.keys()].filter(
      (f) =>
        !there.includes(f) ||
        readFileSync(join(root, f), "utf8") !== wanted.get(f),
    ),
    ...there.filter((f) => !wanted.has(f)),
  ].sort();
}

/** Brings the folder in line with the records. Returns what changed. */
export function writePages(
  root: string,
  wanted: Map<string, string>,
): string[] {
  const changed = outdated(root, wanted);
  for (const f of changed) {
    const page = wanted.get(f);
    if (page === undefined) rmSync(join(root, f));
    else {
      mkdirSync(dirname(join(root, f)), { recursive: true });
      writeFileSync(join(root, f), page);
    }
  }
  return changed;
}
