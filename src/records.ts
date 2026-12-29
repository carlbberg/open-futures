import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { Ajv2020 } from "ajv/dist/2020.js";
import type { ValidateFunction } from "ajv";
import type { AiCheck } from "./checks.js";
import type { Effect, SignalType } from "./level.js";
import { isFact } from "./level.js";
import { type Improvement, improvementProblems, type Note } from "./improve.js";
import { reviewProblems } from "./review.js";
import type { Week } from "./week.js";

export interface Source {
  id: string;
  publisher: string;
  publisher_country: string;
  permission: "store" | "cite" | "link";
  licence: string;
  licence_opened: string | null;
  credit: string;
  interest: string;
}
/** One dated thing: a fact, or a view about the future. The type says which. */
export interface Signal {
  id: string;
  status: "proposed" | "accepted" | "corrected" | "withdrawn";
  title: string;
  /** A view may do without one: its title says it all. */
  summary?: string;
  url: string;
  source: string;
  published: string;
  /** Only when the publication date is unclear or means something else. */
  date_note?: string;
  opened_on: string;
  places: string[];
  language: string;
  type: SignalType;
  origin_id: string;
  /** Only when official figures show a change over time. */
  data_from?: string;
  /** Facts only. */
  data_until?: string;
  /** Views only: the year it gives. */
  by?: number | null;
  quote: string | null;
  factors?: string[];
  /** What it says about a claim. A view only expects it. */
  claims: { id: string; effect: Effect; why: string }[];
  added_by: string;
  used_ai: boolean;
  /** What each AI said when it opened the page. Read from answers/. See src/checks.ts. */
  ai_checks?: AiCheck[];
  /** A person, never an assistant. */
  checked_by: string | null;
  checked_on: string | null;
}
export interface Relation {
  type: "part_of" | "leads_to" | "works_against" | "contradicts" | "related";
  claim: string;
  why: string;
}
export interface Claim {
  id: string;
  status: "draft" | "frozen" | "withdrawn";
  area:
    "health" | "technology" | "education" | "everyday-life" | "work-and-money";
  factors: string[];
  statement: { en: string; "pt-BR": string };
  by: number;
  wrong_if: string;
  relations: Relation[];
  last_checked: string;
  search_log: {
    on: string;
    looked_for: "for" | "against";
    where: string;
    found: string;
    /** False when nobody searched yet. */
    searched?: false;
  }[];
  /** Gaps only. */
  not_found: string[];
  /** Findings that are not signals, each with its link. */
  not_counted: {
    says: string;
    publisher: string;
    url: string;
    opened: boolean;
    on: string;
  }[];
  /** What happened, once its year is over. */
  outcome?: {
    answer: "it happened" | "it didn't happen" | "nobody can tell";
    on: string;
    why: string;
    signals: string[];
  };
  added_by: string;
  used_ai: boolean;
  approved_by: string | null;
  approved_on: string | null;
}
export const PARTS = [
  "summary",
  "now",
  "why",
  "against",
  "meaning",
  "unknown",
] as const;
/** A direction that several claims point to. It is a summary, and never evidence. */
export interface Trend {
  id: string;
  status: "draft" | "frozen" | "withdrawn";
  title: string;
  statement: { en: string; "pt-BR": string };
  wrong_if: string;
  claims: { id: string; why: string }[];
  /** Paragraphs. A signal id in curly brackets becomes a link to its source. */
  text: Record<(typeof PARTS)[number], string[]>;
  last_checked: string;
  added_by: string;
  used_ai: boolean;
  approved_by: string | null;
  approved_on: string | null;
}
export interface Records {
  sources: Source[];
  signals: Signal[];
  claims: Claim[];
  trends: Trend[];
  /** The pages of the weekly hour. They aren't part of the release. */
  weeks: Week[];
  /** What went wrong, and what we changed because of it. Not part of the release either. */
  notes: Note[];
  improvements: Improvement[];
}

const KINDS = ["sources", "signals", "claims", "trends"] as const;
/** Read with the records, but never released. */
const INSIDE = ["answers", "weeks", "notes", "improvements"] as const;
const read = (path: string): unknown => JSON.parse(readFileSync(path, "utf8"));

/** Every record of one kind, in the order of the file names, so two builds are the same. */
function folder(root: string, kind: string): { file: string; data: unknown }[] {
  if (!existsSync(join(root, kind))) return [];
  return readdirSync(join(root, kind), { recursive: true, encoding: "utf8" })
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => ({ file: join(kind, f), data: read(join(root, kind, f)) }));
}

function schemas(root: string): Record<string, ValidateFunction> {
  const ajv = new Ajv2020({ allErrors: true });
  return Object.fromEntries(
    [...KINDS, ...INSIDE]
      .filter((k) => existsSync(join(root, "schema", `${k}.json`)))
      .map((k) => [
        k,
        ajv.compile(read(join(root, "schema", `${k}.json`)) as object),
      ]),
  );
}

/** Ignores what does not change the page: case in the host, tracking codes, a final slash. */
export function sameLink(url: string): string {
  const u = new URL(url);
  for (const k of [...u.searchParams.keys()])
    if (/^(utm_|fbclid|gclid|mc_)/.test(k)) u.searchParams.delete(k);
  return `${u.host.replace(/^www\./, "")}${u.pathname.replace(/\/+$/, "")}${u.search}`;
}

function repeated(items: string[]): string[] {
  const seen = new Set<string>();
  return items.filter((i) => seen.size === seen.add(i).size);
}

const words = (text: string): number => text.trim().split(/\s+/).length;

/** True when following one kind of relation leads back to where it started. */
function loops(claims: Claim[], type: Relation["type"], from: string): boolean {
  const next = new Map(
    claims.map((c) => [
      c.id,
      c.relations.filter((r) => r.type === type).map((r) => r.claim),
    ]),
  );
  const seen = new Set<string>();
  const queue = [...(next.get(from) ?? [])];
  for (let at = queue.pop(); at !== undefined; at = queue.pop()) {
    if (at === from) return true;
    if (seen.has(at)) continue;
    seen.add(at);
    queue.push(...(next.get(at) ?? []));
  }
  return false;
}

/** The rules for the network of claims. */
function claimProblems(r: Records): string[] {
  const bad: string[] = [];
  const claims = new Set(r.claims.map((c) => c.id));
  for (const c of r.claims) {
    if ((c.approved_by === null) !== (c.approved_on === null))
      bad.push(`${c.id}: an approval needs both a person and a date`);
    for (const l of c.relations) {
      if (!claims.has(l.claim)) bad.push(`${c.id}: unknown claim ${l.claim}`);
      if (l.claim === c.id) bad.push(`${c.id}: related to itself`);
    }
    for (const type of ["part_of", "leads_to"] as const)
      if (loops(r.claims, type, c.id))
        bad.push(`${c.id}: ${type} goes in a circle`);
  }
  const pairs = r.claims.flatMap((c) =>
    c.relations.map((l) => [c.id, l.claim].sort().join(" and ")),
  );
  for (const p of repeated(pairs)) bad.push(`${p}: related twice`);
  return bad;
}

/** The ids of the signals that a text points to. */
export const cited = (text: string): string[] =>
  [...text.matchAll(/\{([^{}]*)\}/g)].map(([, id = ""]) => id);

/** A trend stays short: fewer words than this, without the links. */
const LONGEST = 500;

/** The rules for trends. */
function trendProblems(r: Records): string[] {
  const bad: string[] = [];
  const claims = new Map(r.claims.map((c) => [c.id, c]));
  const signals = new Map(r.signals.map((s) => [s.id, s]));
  for (const t of r.trends) {
    if ((t.approved_by === null) !== (t.approved_on === null))
      bad.push(`${t.id}: an approval needs both a person and a date`);
    const mine = t.claims.map((c) => c.id);
    for (const id of repeated(mine)) bad.push(`${t.id}: ${id} is in it twice`);
    for (const id of mine) {
      const claim = claims.get(id);
      if (!claim) bad.push(`${t.id}: unknown claim ${id}`);
      for (const l of claim?.relations ?? [])
        if (l.type === "contradicts" && mine.includes(l.claim))
          bad.push(`${t.id}: ${id} and ${l.claim} contradict each other`);
    }
    const all = PARTS.flatMap((p) => t.text[p]).join(" ");
    if (words(all.replace(/ ?\{[^{}]*\}/g, "")) >= LONGEST)
      bad.push(`${t.id}: the text has ${String(LONGEST)} words or more`);
    for (const id of cited(all)) {
      const s = signals.get(id);
      if (!s || s.status === "withdrawn")
        bad.push(`${t.id}: unknown signal ${id}`);
      else if (!isFact(s.type))
        bad.push(`${t.id}: ${id} is a view, not a fact`);
    }
    for (const p of t.text.now)
      if (cited(p).length === 0)
        bad.push(`${t.id}: a paragraph about today has no source`);
  }
  return bad;
}

/** The rules that a format cannot express. Returns one line per problem. */
export function problems(r: Records): string[] {
  const bad: string[] = [];
  const sources = new Map(r.sources.map((s) => [s.id, s]));
  const claims = new Set(r.claims.map((c) => c.id));
  for (const id of repeated(KINDS.flatMap((k) => r[k].map((x) => x.id))))
    bad.push(`${id}: this id is used twice`);
  // One page can hold a fact and several views, but the same fact or quote goes in once.
  for (const link of repeated(
    r.signals.filter((s) => isFact(s.type)).map((s) => sameLink(s.url)),
  ))
    bad.push(`${link}: two facts share this link`);
  for (const s of repeated(
    r.signals.flatMap((x) => (x.quote ? [sameLink(x.url) + x.quote] : [])),
  ))
    bad.push(`${s}: two signals share this quote`);
  for (const s of r.signals) {
    if (!sources.has(s.source)) bad.push(`${s.id}: unknown source ${s.source}`);
    if (s.quote && words(s.quote) > 25)
      bad.push(`${s.id}: the quote is over 25 words`);
    if (s.quote && sources.get(s.source)?.permission === "link")
      bad.push(`${s.id}: ${s.source} allows a link only, not a quote`);
    if (s.published > s.opened_on)
      bad.push(`${s.id}: opened before it was published`);
    if ((s.checked_by === null) !== (s.checked_on === null))
      bad.push(`${s.id}: a check needs both a person and a date`);
    if (s.status === "accepted" && s.checked_by === null)
      bad.push(`${s.id}: accepted, but no person has checked it`);
    for (const c of s.claims)
      if (!claims.has(c.id)) bad.push(`${s.id}: unknown claim ${c.id}`);
  }
  bad.push(
    ...claimProblems(r),
    ...trendProblems(r),
    ...reviewProblems(r),
    ...improvementProblems(r.notes, r.improvements),
  );
  return bad;
}

/** Puts each answer of an AI on its signal. */
function attach(r: Records, answers: AiCheck[]): string[] {
  const signals = new Map(r.signals.map((s) => [s.id, s]));
  return answers.flatMap((a) => {
    const s = signals.get(a.signal);
    if (!s) return [`${a.id}: unknown signal ${a.signal}`];
    if (a.id !== `${a.signal}-${a.company}`)
      return [`${a.id}: the id isn't the signal and the company`];
    s.ai_checks = [...(s.ai_checks ?? []), a];
    return [];
  });
}

/** Reads everything and stops with a list of problems if a single record is wrong. */
export function load(root: string): Records {
  const check = schemas(root);
  const bad: string[] = [];
  const out: Record<string, unknown[]> = {};
  for (const k of [...KINDS, ...INSIDE])
    out[k] = folder(root, k).map(({ file, data }) => {
      const ok = check[k];
      if (ok && !ok(data))
        for (const e of ok.errors ?? [])
          bad.push(`${file}: ${e.instancePath || "/"} ${e.message ?? ""}`);
      const id = (data as { id?: string }).id;
      if (id !== basename(file, ".json"))
        bad.push(`${file}: the id is not the file name`);
      return data;
    });
  if (bad.length === 0) {
    bad.push(...attach(out as unknown as Records, out.answers as AiCheck[]));
    delete out.answers;
    bad.push(...problems(out as unknown as Records));
  }
  if (bad.length > 0) throw new Error(bad.join("\n"));
  return out as unknown as Records;
}
