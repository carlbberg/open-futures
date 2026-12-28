import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { Ajv2020 } from "ajv/dist/2020.js";
import type { ValidateFunction } from "ajv";
import type { Effect, Evidence, EvidenceType } from "./strength.js";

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
export interface Signal {
  id: string;
  status: "proposed" | "accepted" | "corrected" | "withdrawn";
  title: string;
  summary: string;
  url: string;
  source: string;
  published: string;
  /** Only when the publication date is unclear or means something else. */
  date_note?: string;
  opened_on: string;
  population_studied: string[];
  regions: string[];
  income_groups: string[];
  language: string;
  evidence_type: EvidenceType;
  origin_id: string;
  data_until: string;
  update_months: number;
  quote: string | null;
  factors: string[];
  /** What it measures about today. */
  trends: {
    id: string;
    effect: Effect;
    directness: "direct" | "indirect";
    covers_whole_trend: boolean;
    why: string;
  }[];
  /** What it suggests about the future. */
  claims: { id: string; effect: Effect; why: string }[];
  added_by: string;
  used_ai: boolean;
  checked_by: string | null;
  checked_on: string | null;
}
/** What one source says about the future, before it is merged into a claim. */
export interface Statement {
  id: string;
  url: string;
  source: string;
  published: string;
  date_note?: string;
  opened_on: string;
  language: string;
  quote: string;
  says: string;
  kind: "forecast" | "plan" | "opinion" | "proposal" | "scenario";
  by: number | null;
  about: string[];
  origin_id: string;
  claim: string;
  why: string;
  added_by: string;
  used_ai: boolean;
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
  /** Where the idea came from, when no source says it. */
  idea?: string;
  trends: string[];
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
  added_by: string;
  used_ai: boolean;
  approved_by: string | null;
  approved_on: string | null;
}
export interface Trend {
  id: string;
  status: "draft" | "frozen" | "withdrawn";
  factor: string;
  statement: { en: string; "pt-BR": string };
  measured: string;
  population: string;
  world: boolean;
  period: string;
  threshold: string;
  wrong_if: string;
  last_checked: string;
  search_log: { on: string; where: string; found: string }[];
}
export interface Measurement {
  id: string;
  source: string;
  title: string;
  url: string;
  unit: string;
  place: string;
  licence: string;
  credit: string;
  changed: string | null;
  fetched_on: string;
  points: { date: string; value: number; note?: string }[];
}
export interface Records {
  sources: Source[];
  signals: Signal[];
  trends: Trend[];
  statements: Statement[];
  claims: Claim[];
  measurements: Measurement[];
}

const KINDS = [
  "sources",
  "signals",
  "trends",
  "statements",
  "claims",
  "measurements",
] as const;
const read = (path: string): unknown => JSON.parse(readFileSync(path, "utf8"));

/** Every record of one kind, in the order of the file names, so two builds are the same. */
function folder(root: string, kind: string): { file: string; data: unknown }[] {
  return readdirSync(join(root, kind), { recursive: true, encoding: "utf8" })
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => ({ file: join(kind, f), data: read(join(root, kind, f)) }));
}

function schemas(root: string): Record<string, ValidateFunction> {
  const ajv = new Ajv2020({ allErrors: true });
  return Object.fromEntries(
    KINDS.map((k) => [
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
  const trends = new Set(r.trends.map((t) => t.id));
  const said = new Set(r.statements.map((s) => s.claim));
  for (const c of r.claims) {
    if (!said.has(c.id) && c.idea === undefined)
      bad.push(`${c.id}: no source says it, so it must say whose idea it is`);
    if ((c.approved_by === null) !== (c.approved_on === null))
      bad.push(`${c.id}: an approval needs both a person and a date`);
    for (const t of c.trends)
      if (!trends.has(t)) bad.push(`${c.id}: unknown trend ${t}`);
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

/** The rules that a format cannot express. Returns one line per problem. */
export function problems(r: Records): string[] {
  const bad: string[] = [];
  const sources = new Map(r.sources.map((s) => [s.id, s]));
  const claims = new Set(r.claims.map((c) => c.id));
  const trends = new Set(r.trends.map((t) => t.id));
  for (const id of repeated(KINDS.flatMap((k) => r[k].map((x) => x.id))))
    bad.push(`${id}: this id is used twice`);
  for (const link of repeated(r.signals.map((s) => sameLink(s.url))))
    bad.push(`${link}: two signals share this link`);
  for (const s of repeated(r.statements.map((x) => sameLink(x.url) + x.quote)))
    bad.push(`${s}: two statements share this quote`);
  for (const s of [...r.signals, ...r.statements]) {
    if (!sources.has(s.source)) bad.push(`${s.id}: unknown source ${s.source}`);
    if (s.quote && words(s.quote) > 25)
      bad.push(`${s.id}: the quote is over 25 words`);
    if (s.quote && sources.get(s.source)?.permission === "link")
      bad.push(`${s.id}: ${s.source} allows a link only, not a quote`);
    if (s.published > s.opened_on)
      bad.push(`${s.id}: opened before it was published`);
    if ((s.checked_by === null) !== (s.checked_on === null))
      bad.push(`${s.id}: a check needs both a person and a date`);
  }
  for (const s of r.signals) {
    if (s.status === "accepted" && s.checked_by === null)
      bad.push(`${s.id}: accepted, but no person has checked it`);
    for (const c of s.claims)
      if (!claims.has(c.id)) bad.push(`${s.id}: unknown claim ${c.id}`);
    for (const t of s.trends)
      if (!trends.has(t.id)) bad.push(`${s.id}: unknown trend ${t.id}`);
  }
  for (const s of r.statements)
    if (!claims.has(s.claim)) bad.push(`${s.id}: unknown claim ${s.claim}`);
  bad.push(...claimProblems(r));
  for (const m of r.measurements) {
    const s = sources.get(m.source);
    if (!s) bad.push(`${m.id}: unknown source ${m.source}`);
    else if (s.permission !== "store")
      bad.push(`${m.id}: ${s.id} does not let us store figures`);
  }
  return bad;
}

/** Reads everything and stops with a list of problems if a single record is wrong. */
export function load(root: string): Records {
  const check = schemas(root);
  const bad: string[] = [];
  const out: Record<string, unknown[]> = {};
  for (const k of KINDS)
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
  if (bad.length === 0) bad.push(...problems(out as unknown as Records));
  if (bad.length > 0) throw new Error(bad.join("\n"));
  return out as unknown as Records;
}

export const evidenceFor = (trend: string, signals: Signal[]): Evidence[] =>
  signals
    .filter((s) => s.status !== "withdrawn")
    .flatMap((s) =>
      s.trends
        .filter((c) => c.id === trend)
        .map((c) => ({
          type: s.evidence_type,
          effect: c.effect,
          directness: c.directness,
          origin: s.origin_id,
          whole: c.covers_whole_trend,
          regions: s.regions,
          incomeGroups: s.income_groups,
          dataUntil: s.data_until,
          updateMonths: s.update_months,
        })),
    );
