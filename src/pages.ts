import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import type { release } from "./release.js";

type Release = ReturnType<typeof release>;
type Claim = Release["claims"][number];
type Signal = Release["signals"][number];

/** Where the pages live. Nothing in here is written by hand. */
export const FOLDER = "pages";

const AREAS: [Claim["area"], string][] = [
  ["work-and-money", "Work and money"],
  ["technology", "Technology"],
  ["health", "Health"],
  ["education", "Education"],
  ["everyday-life", "Everyday life"],
];
const RELATIONS: [Claim["relations"][number]["type"], string][] = [
  ["part_of", "Part of"],
  ["includes", "Includes"],
  ["leads_to", "Leads to"],
  ["follows_from", "Follows from"],
  ["works_against", "Works against"],
  ["held_back_by", "Held back by"],
  ["contradicts", "Contradicts"],
  ["related", "Related"],
];
const SIDES: [Signal["claims"][number]["effect"], string][] = [
  ["supports", "Points towards it"],
  ["weakens", "Points against it"],
  ["context", "Adds context, but doesn't count"],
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

/** A claim has no title of its own, so its id is written as words. */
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
const levelOf = (c: Claim): string =>
  `${c.level}${c.contested ? ", contested" : ""}`;

/** The interest as part of a sentence. */
const gain = (interest: string): string =>
  interest
    .replace(/\.$/, "")
    .replace(/^(?!United )[A-Z](?=[a-z-]* )/, (l) => l.toLowerCase());

/** Who published it, and what they may gain from it. */
function publisherOf(id: string, r: Release): string {
  const s = r.sources.find((x) => x.id === id);
  return s ? `${text(s.publisher)} (${text(gain(s.interest))})` : text(id);
}

/** The last day somebody searched for evidence on one side. */
const lastSearch = (c: Claim, side: "for" | "against"): string =>
  c.search_log
    .filter((l) => l.looked_for === side && l.searched !== false)
    .map((l) => l.on)
    .sort()
    .at(-1) ?? "not yet";

function signalsOf(c: Claim, r: Release): string[] {
  const mine = r.signals
    .flatMap((s) =>
      s.claims.filter((l) => l.id === c.id).map((l) => ({ s, ...l })),
    )
    .sort((a, b) => b.s.published.localeCompare(a.s.published));
  return SIDES.flatMap(([effect, title]) =>
    section(
      title,
      mine
        .filter((m) => m.effect === effect)
        .map(
          ({ s, why }) =>
            `- **${link(s.title, s.url)}**\\\n  ${publisherOf(s.source, r)}, ${s.published}. ${text(s.summary)}\\\n  ${s.quote === null ? "_No quote:_ the link opens a table of figures." : `_In the source:_ "${text(s.quote)}"`}\\\n  _Why it's here:_ ${text(why)}`,
        ),
    ),
  );
}

function claimPage(c: Claim, r: Release): string {
  const publisher = new Map(r.sources.map((s) => [s.id, s.publisher]));
  const interest = new Map(r.sources.map((s) => [s.id, gain(s.interest)]));
  const said = r.statements.filter((s) => s.claim === c.id);
  const signals = r.signals.filter((s) => s.claims.some((l) => l.id === c.id));
  const checked = [...signals, ...said].filter((s) => s.checked_by !== null);
  const trends = r.trends.filter((t) => c.trends.includes(t.id));
  // The results of the trends stay out until step D15 of the roadmap is done.
  const next =
    c.level === "speculative" || c.level === "early signs"
      ? ` To go up a level it needs ${c.missing.map(text).join(", and ")}.`
      : "";
  return [
    `# ${titleOf(c.id)}`,
    `> ${text(c.statement.en)}`,
    `**Level:** [${levelOf(c)}](../../docs/levels.md). ${plural(c.signals_for, "independent signal")} for it, ${String(c.signals_against)} against it.${next}`,
    `**It's wrong if:** ${text(c.wrong_if)}`,
    ...(c.status === "withdrawn" ? ["**This claim was withdrawn.**"] : []),
    ...signalsOf(c, r),
    ...section(
      "What others say about the future",
      said.map(
        (s) =>
          `- **${link(publisher.get(s.source) ?? s.source, s.url)}** (${text(interest.get(s.source) ?? "")}), ${s.published}, ${s.kind}. ${text(s.says)}\\\n  "${text(s.quote)}"`,
      ),
    ),
    ...section("Where the idea came from", c.idea ? [text(c.idea)] : []),
    ...section(
      "Trends to compare it with",
      trends.map((t) => `- ${text(t.statement.en)}`),
    ),
    ...section(
      "Connected claims",
      RELATIONS.flatMap(([type, label]) =>
        c.relations
          .filter((l) => l.type === type)
          .map(
            (l) =>
              `- **${label}:** ${link(titleOf(l.claim), `${l.claim}.md`)}. ${text(l.why)}`,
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
    `${checked.length === 0 ? "An AI assistant wrote the summaries, and no person has checked them yet. Read the source before you use one." : `A person has checked ${String(checked.length)} of ${plural(signals.length + said.length, "source record")}.`} Last looked at on ${c.last_checked}.`,
    `[All claims](../README.md) · [The data behind this page](../../claims/${c.id}.json)`,
  ].join("\n\n");
}

function indexPage(r: Release): string {
  const row = (c: Claim): string =>
    `| ${link(titleOf(c.id), `claims/${c.id}.md`)} | ${text(c.statement.en)} | ${levelOf(c)} | ${String(c.signals_for)} / ${String(c.signals_against)} |`;
  return [
    "# All claims",
    `Each claim is one thing that could happen by 2040, and could turn out wrong. There are ${plural(r.claims.length, "claim")} here.`,
    `> ${text(r.notice)}`,
    "**Level** goes from speculative to early signs, plausible and likely. **Contested** means that at least one signal points the other way. **For / against** counts independent signals. [How levels work](../docs/levels.md).",
    ...AREAS.flatMap(([area, title]) => {
      const claims = r.claims
        .filter((c) => c.area === area)
        .sort((a, b) => titleOf(a.id).localeCompare(titleOf(b.id), "en"));
      return section(title, [
        "| Claim | What it says | Level | For / against |",
        "| --- | --- | --- | --- |",
        ...claims.map(row),
      ]);
    }),
    "---",
    "These pages are written by `npm run build` from the records. Change the records, not the pages.",
  ].join("\n\n");
}

/** Every page, by its place in the repository. The same records always give the same pages. */
export const pages = (r: Release): Map<string, string> =>
  new Map([
    [`${FOLDER}/README.md`, `${indexPage(r)}\n`],
    ...r.claims.map((c): [string, string] => [
      `${FOLDER}/claims/${c.id}.md`,
      `${claimPage(c, r)}\n`,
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
