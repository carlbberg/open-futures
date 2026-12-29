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
import { type AiCheck, mark, standing } from "./checks.js";
import { jobs, KINDS, type Links } from "./jobs.js";
import { explain, judge } from "./lane.js";
import type { Effect } from "./level.js";
import { load, type Signal } from "./records.js";
import { release } from "./release.js";
import { free, take } from "./take.js";

const HELP = `npm run -s work -- <command>

  next    --company google [--kind check|repair|search] [--count 5]
  take    <job> --company google            makes the branch job/<job>, or says it's taken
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
  if (!/^sig-[a-z0-9-]+$/.test(id)) throw new Error("Which signal?");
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

const commands: Record<string, () => void> = {
  next() {
    if (v.kind && !(KINDS as readonly string[]).includes(v.kind))
      throw new Error(`--kind is one of ${KINDS.join(", ")}`);
    const all = jobs(load("."), {
      today,
      company: need("company"),
      links: JSON.parse(readFileSync("checks/links.json", "utf8")) as Links,
      scans: existsSync("scans")
        ? readdirSync("scans").map((f) => f.replace(".md", ""))
        : [],
    }).filter((j) => !v.kind || j.kind === v.kind);
    const open = free(all.map((j) => j.id));
    const list = all.filter((j) => open.has(j.id));
    for (const j of list.slice(0, Number(v.count)))
      console.log(`${j.id}\n  ${j.what}`);
    console.log(`${String(list.length)} free, ${String(all.length)} in all`);
  },
  take() {
    console.log(take(id, need("company")));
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
      ai: need("ai"),
      company: need("company").toLowerCase(),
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
    s.ai_checks = [
      ...(s.ai_checks ?? []),
      { ...mine, agrees: v.yes === true, why: need("why") },
    ];
    writeFileSync(signalFile(), `${JSON.stringify(s, null, 2)}\n`);
    execFileSync("npx", ["prettier", "--write", signalFile()]);
    rmSync(waiting());
    console.log(`${id}: checked by ${standing(s)}`);
  },
  lane() {
    const base = git("merge-base", v.base, "HEAD").trim();
    const old = mkdtempSync(join(tmpdir(), "before-"));
    const tar = join(old, "before.tar");
    git("archive", "-o", tar, base);
    execFileSync("tar", ["-xf", tar, "-C", old]);
    const files = [
      ...git("diff", "--name-only", "--no-renames", base).split("\n"),
      ...git("ls-files", "--others", "--exclude-standard").split("\n"),
    ].filter(Boolean);
    console.log(explain(judge(release(load(old)), release(load(".")), files)));
    rmSync(old, { recursive: true });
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
