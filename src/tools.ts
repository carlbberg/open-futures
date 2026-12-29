import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { type AiCheck, mark, status } from "./checks.js";
import { isId, newId } from "./id.js";
import { type Job, jobs, KINDS, type Links, type OpenWork } from "./jobs.js";
import { explain, judge, LANES } from "./lane.js";
import type { Effect } from "./level.js";
import { load, type Records, type Signal } from "./records.js";
import { release } from "./release.js";
import { finish, free, take } from "./take.js";

const HELP = `npm run -s work -- <command>

  next    --company google [--kind check|repair|search] [--count 5]
  take    <job> --company google            makes the branch job/<job>, or says it's taken
  finish                                    sends the committed work of this job
  id      <date>                            a new id for a signal published that day
  found   <signal> --ai Gemini --company google --shows "..."    you found it, and opened the page
  look    <signal>                          the link and the quote, without our summary
  answer  <signal> --ai Codex --company openai --shows "..." --claims "id:supports,id:context" (or none)
  agree   <signal> --yes | --no  --why "..."
  lane    [--base origin/draft]             who must see the changes since then`;

const today = new Date().toISOString().slice(0, 10);
const { values: v, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    company: { type: "string" },
    kind: { type: "string" },
    count: { type: "string", default: "5" },
    ai: { type: "string" },
    shows: { type: "string" },
    claims: { type: "string" },
    yes: { type: "boolean" },
    no: { type: "boolean" },
    why: { type: "string" },
    base: { type: "string", default: "origin/draft" },
  },
});
const [command = "", id = ""] = positionals;

const need = (name: "company" | "ai" | "shows" | "claims" | "why"): string => {
  const value = v[name]?.trim();
  if (!value) throw new Error(`--${name} is missing`);
  return value;
};
const git = (...args: string[]): string =>
  execFileSync("git", args, { encoding: "utf8", maxBuffer: 1e8 });

function signalFile(): string {
  if (!isId(id)) throw new Error("Which signal?");
  const file = readdirSync("signals", { recursive: true, encoding: "utf8" })
    .map((f) => join("signals", f))
    .find((f) => f.endsWith(`${id}.json`));
  if (!file) throw new Error(`There is no signal ${id}`);
  return file;
}
const signal = (): Signal =>
  JSON.parse(readFileSync(signalFile(), "utf8")) as Signal;
/** An answer waits here until it is compared with our record. Git ignores the folder. */
const waiting = (): string => join(".work", `${id}.json`);

const company = (): string => {
  const name = need("company").toLowerCase();
  if (!/^[a-z0-9]+$/.test(name))
    throw new Error("--company is one word, such as openai");
  return name;
};
function keep(a: AiCheck): void {
  mkdirSync("answers", { recursive: true });
  const file = join("answers", `${a.id}.json`);
  writeFileSync(file, JSON.stringify(a));
  execFileSync("npx", ["prettier", "--write", file]);
  const s = load(".").signals.find((x) => x.id === a.signal);
  console.log(`${id}: ${s ? status(s) : "gone"}`);
}

/** The records at one commit. */
function recordsAt(commit: string): Records {
  const dir = mkdtempSync(join(tmpdir(), "records-"));
  try {
    const tar = join(dir, "all.tar");
    git("archive", "-o", tar, commit);
    execFileSync("tar", ["-xf", tar, "-C", dir]);
    return load(dir);
  } finally {
    rmSync(dir, { recursive: true });
  }
}
const filesSince = (from: string, to: string[]): string[] =>
  git("diff", "--name-only", "--no-renames", from, ...to)
    .split("\n")
    .filter(Boolean);

/** Work that waits on the branches of jobs. A branch with broken records is left out, and named. */
function openWork(): OpenWork[] {
  git(
    ...["fetch", "-q", "--prune", "origin"],
    ...["+refs/heads/draft:refs/remotes/origin/draft"],
    ...["+refs/heads/job/*:refs/remotes/origin/job/*"],
  );
  return git(
    "for-each-ref",
    "--format=%(refname:lstrip=4)%09%(objectname)%09%(subject)",
    "refs/remotes/origin/job/",
  )
    .split("\n")
    .filter(Boolean)
    .flatMap((line) => {
      const [job = "", commit = "", subject = ""] = line.split("\t");
      if (subject.startsWith("Take the job ")) return [];
      try {
        const base = git("merge-base", "origin/draft", commit).trim();
        const now = recordsAt(commit);
        const verdict = judge(
          release(recordsAt(base)),
          release(now),
          filesSince(base, [commit]),
        );
        return [
          {
            job,
            signals: now.signals,
            unchecked: verdict.blocked.map((b) => b.id),
            waits: verdict.blocked.length === 0 && verdict.lane !== LANES[0],
          },
        ];
      } catch (e) {
        console.error(
          `job/${job} can't be read: ${e instanceof Error ? e.message : ""}`,
        );
        return [];
      }
    });
}
function queue(): Job[] {
  const open = openWork();
  const draft = recordsAt("origin/draft");
  const read = (path: string): string => git("show", `origin/draft:${path}`);
  return jobs(draft, {
    today,
    company: company(),
    links: JSON.parse(read("checks/links.json")) as Links,
    scans: git("ls-tree", "--name-only", "origin/draft", "scans/")
      .split("\n")
      .map((f) => f.replace("scans/", "").replace(".md", "")),
    open,
  });
}

const commands: Record<string, () => void> = {
  next() {
    if (v.kind && !(KINDS as readonly string[]).includes(v.kind))
      throw new Error(`--kind is one of ${KINDS.join(", ")}`);
    const all = queue().filter((j) => !v.kind || j.kind === v.kind);
    const open = free(all.map((j) => j.id));
    const list = all.filter((j) => open.has(j.id));
    for (const j of list.slice(0, Number(v.count)))
      console.log([j.id, j.what, ...(j.signals ?? [])].join("\n  "));
    console.log(`${String(list.length)} free, ${String(all.length)} in all`);
  },
  take() {
    const job = queue().find((j) => j.id === id);
    if (!job && !/^links-\d{4}-\d{2}-\d{2}$/.test(id))
      throw new Error(`${id} isn't in the queue now. Use the command next`);
    console.log(take(id, company(), ".", job?.onto));
  },
  finish() {
    console.log(finish());
  },
  id() {
    const day = new Date(`${id}T00:00:00Z`);
    if (Number.isNaN(day.getTime())) throw new Error("Say a day: 2026-12-29");
    console.log(newId(day));
  },
  found() {
    const s = signal();
    keep({
      ...{ id: `${s.id}-${company()}`, signal: s.id },
      ...{ ai: need("ai"), company: company(), on: today, of: mark(s) },
      ...{
        shows: need("shows"),
        claims: s.claims.map(({ id, effect }) => ({ id, effect })),
      },
      ...{ agrees: true, why: "It found the signal and opened the page." },
    });
  },
  look() {
    const s = signal();
    console.log(
      [
        `Link: ${s.url}`,
        `Quote: ${s.quote ?? "none, because the link opens a table of figures"}`,
        "",
        "Open the page. Say what it shows, and choose the claims it speaks about, or none:",
        ...load(".").claims.map((c) => `- ${c.id}: ${c.statement.en}`),
      ].join("\n"),
    );
  },
  answer() {
    const known = new Set(load(".").claims.map((c) => c.id));
    const claims = need("claims") === "none" ? [] : need("claims").split(",");
    const chosen = claims.map((c) => {
      const [claim = "", effect = ""] = c.trim().split(":");
      if (!known.has(claim)) throw new Error(`There is no claim ${claim}`);
      if (!["supports", "weakens", "context", "expects"].includes(effect))
        throw new Error(
          `${claim}: say supports, weakens, context or expects after a colon`,
        );
      return { id: claim, effect: effect as Effect };
    });
    const s = signal();
    const mine = {
      id: `${s.id}-${company()}`,
      signal: s.id,
      ai: need("ai"),
      company: company(),
      on: today,
      of: mark(s),
      shows: need("shows"),
      claims: chosen,
    };
    mkdirSync(".work", { recursive: true });
    writeFileSync(waiting(), JSON.stringify(mine));
    const counted = (l: { id: string; effect: string }[]): string =>
      l
        .filter((c) => c.effect !== "context")
        .map((c) => `${c.id}:${c.effect}`)
        .sort()
        .join(", ") || "none";
    console.log(
      [
        "Kept. This is our record:",
        `Title: ${s.title}`,
        `Summary: ${s.summary ?? ""}`,
        `Type: ${s.type}, published ${s.published}, places ${s.places.join(", ")}`,
        `Claims that count: ${counted(s.claims)}`,
        `You chose:         ${counted(chosen)}`,
        "Is all of it fair to the page? Use the command agree, with --yes or --no.",
      ].join("\n"),
    );
  },
  agree() {
    if (v.yes === v.no) throw new Error("Say --yes or --no");
    if (!existsSync(waiting())) throw new Error("Use the command answer first");
    const s = signal();
    const mine = JSON.parse(readFileSync(waiting(), "utf8")) as Omit<
      AiCheck,
      "agrees" | "why"
    >;
    if (mine.of !== mark(s))
      throw new Error("The signal changed since your answer. Look again.");
    keep({ ...mine, agrees: v.yes === true, why: need("why") });
    rmSync(waiting());
  },
  lane() {
    const base = git("merge-base", v.base, "HEAD").trim();
    const files = [
      ...filesSince(base, []),
      ...git("ls-files", "--others", "--exclude-standard")
        .split("\n")
        .filter(Boolean),
    ];
    console.log(
      explain(judge(release(recordsAt(base)), release(load(".")), files)),
    );
  },
};

try {
  const run = Object.hasOwn(commands, command) ? commands[command] : undefined;
  if (run) run();
  else console.log(HELP);
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
}
