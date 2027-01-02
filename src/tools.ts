import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { type AiCheck, hard, lost, mark, status } from "./checks.js";
import { dropJob, known } from "./drop.js";
import {
  closed,
  failed,
  type Exam,
  type Loop,
  mark as markExam,
  type Mistake,
} from "./exam.js";
import { isId, newId } from "./id.js";
import {
  compare,
  type Lesson,
  lessons,
  type Note,
  OPEN_SKILLS,
  ripe,
} from "./improve.js";
import { type Job, jobs, KINDS, type Links, type OpenWork } from "./jobs.js";
import { explain, judge } from "./lane.js";
import { content } from "./structure.js";
import type { Effect } from "./level.js";
import { approve, merge, publish } from "./merge.js";
import {
  filesSince,
  git,
  inDraft,
  lines,
  newFiles,
  openWork,
  readAt,
  recordsAt,
  stale,
} from "./open.js";
import { checkable, load, type Records, type Signal } from "./records.js";
import { release } from "./release.js";
import { hints } from "./review.js";
import { finish, free, take } from "./take.js";
import { prepare, unargued, unwritten, type Week } from "./week.js";

const HELP = `npm run -s work -- <command>

  next    --company google [--kind check|repair|write|argue|hour|test|improve|review|search] [--count 5]
  take    <job> --company google            makes the branch job/<job>, or says it's taken
  drop    <link>                            says if we have a link, and the job to take for it
  finish                                    sends the committed work of this job
  id      <date>                            a new id for a signal or a quote published that day
  found   <signal> --ai Gemini --company google --shows "..." [--why "..."]    you found or corrected it
  look    <signal>                          the link and the quote, without our summary
  answer  <signal> --ai Codex --company openai --shows "..." --predictions "id:supports,id:context" (or none)
  agree   <signal> --yes | --no  --why "..."
  lane    [--base origin/draft]             who must see the changes since then
  structure                                 says if this branch may go straight into main
  merge                                     brings in what goes in by itself, if loop.json allows it
  week    --company anthropic               prepares the page for the weekly hour
  ready   [--argued]                        says what the page still lacks
  note    --skill check-signals --kind page|rule|script --what "..." --ai Codex --company openai
  lessons [<improvement>]                   what went wrong, or the days before and after a change
  hints                                     predictions and signals that don't fit well yet
  score   <2027-01>                         counts what an exam caught

Only when Carlos says so, in this conversation:
  decide  <card> --answer yes|no|later [--why "..."]
  sample  <signal> --answer right|wrong [--why "..."]
  approve <trend or prediction> --by "Name"
  merge   <job> --approved --by "Name"
  publish --approved --by "Name"            makes main the same as draft`;

const today = new Date().toISOString().slice(0, 10);
const { values: v, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    company: { type: "string" },
    kind: { type: "string" },
    count: { type: "string", default: "5" },
    ai: { type: "string" },
    shows: { type: "string" },
    predictions: { type: "string" },
    yes: { type: "boolean" },
    no: { type: "boolean" },
    why: { type: "string" },
    base: { type: "string", default: "origin/draft" },
    answer: { type: "string" },
    by: { type: "string" },
    approved: { type: "boolean" },
    argued: { type: "boolean" },
    skill: { type: "string" },
    what: { type: "string" },
    about: { type: "string" },
  },
});
const [command = "", id = ""] = positionals;

for (const name of ["shows", "why", "what"] as const)
  if (lost(v[name] ?? ""))
    throw new Error(
      `--${name} lost some text. Write "600 million dollars", without the dollar sign`,
    );

const need = (
  name:
    | "company"
    | "ai"
    | "shows"
    | "predictions"
    | "why"
    | "answer"
    | "by"
    | "what",
): string => {
  const value = v[name]?.trim();
  if (!value) throw new Error(`--${name} is missing`);
  return value;
};

function signalFile(): string {
  if (!isId(id)) throw new Error("Which signal?");
  const file = ["signals", "quotes"]
    .flatMap((d) =>
      readdirSync(d, { recursive: true, encoding: "utf8" }).map((f) =>
        join(d, f),
      ),
    )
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
  const s = checkable(load(".")).find((x) => x.id === a.signal);
  console.log(`${id}: ${s ? status(s) : "gone"}`);
}

const queue = (): Job[] => queueWith(openWork());
function queueWith(open: OpenWork[]): Job[] {
  const draft = recordsAt("origin/draft");
  return jobs(draft, {
    today,
    company: company(),
    links: inDraft<Links>("checks/links.json", {}),
    scans: lines(git("ls-tree", "--name-only", "origin/draft", "scans/")).map(
      (f) => f.replace("scans/", "").replace(".md", ""),
    ),
    open,
    stale: stale(draft),
    exams: inDraft<Exam[]>("checks/exams.json", []).map((e) => e.id),
    lessons: learned(draft),
  });
}
const learned = (r: Records): Lesson[] =>
  lessons(
    r.notes,
    inDraft<Mistake[]>("checks/mistakes.json", []),
    inDraft<Exam[]>("checks/exams.json", []),
  );
function keepNote(
  n: Pick<Note, "skill" | "kind" | "about" | "what" | "ai" | "company">,
): void {
  const id = newId(new Date()).replace("sig-", "note-");
  save(join("notes", `${id}.json`), { id, on: today, ...n, solved: null });
}
function save(file: string, data: unknown): void {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
  execFileSync("npx", ["prettier", "--write", file], { stdio: "pipe" });
}
const readList = <T>(file: string): T[] =>
  existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T[]) : [];
/** The page of the week on this branch. */
function thisWeek(): { file: string; week: Week } {
  const week = load(".").weeks.at(-1);
  if (!week) throw new Error("There is no page for a week here");
  return { file: join("weeks", `${week.id}.json`), week };
}
const yesFrom = (): { by: string; on: string } | null =>
  v.approved ? { by: need("by"), on: today } : null;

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
    const open = openWork();
    const job = queueWith(open).find((j) => j.id === id);
    // Something a person asked for on a branch that waits goes back to that branch.
    const fixed = open.find((o) => id === `fix-${o.job}`)?.job;
    // These are never in the list: a check of the links, and what a person asked for or dropped.
    if (
      !job &&
      !/^(links-\d{4}-\d{2}-\d{2}|drop-[0-9a-f]{8}|fix-[a-z0-9-]+)$/.test(id)
    )
      throw new Error(`${id} isn't in the queue now. Use the command next`);
    console.log(take(id, company(), ".", job?.onto ?? fixed));
    console.log(
      "If a page doesn't open, a rule is unclear or a script fails, use the command note before you commit. The command help shows how.",
    );
  },
  drop() {
    const open = openWork();
    const found = known(id, recordsAt("origin/draft"), open);
    if (found.length > 0)
      console.log(["We already have this link:", ...found].join("\n  "));
    if (found.some((f) => f.startsWith("sig-"))) return;
    const job = dropJob(id);
    console.log(
      free([job]).has(job)
        ? `The job for it is ${job}`
        : `Somebody is adding it now, on job/${job}`,
    );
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
    // An older summary keeps its words when only a link to a prediction changes.
    const was = readAt<Signal | null>("origin/draft", signalFile(), null);
    const faults = was?.summary === s.summary ? [] : hard(s.summary ?? "");
    if (faults.length > 0)
      throw new Error(
        `Write the summary in simpler words.\n${faults.join("\n")}`,
      );
    keep({
      ...{ id: `${s.id}-${company()}`, signal: s.id },
      ...{ ai: need("ai"), company: company(), on: today, of: mark(s) },
      ...{
        shows: need("shows"),
        predictions: s.predictions.map(({ id, effect }) => ({ id, effect })),
      },
      ...{
        agrees: true,
        why: v.why ?? "It found the signal and opened the page.",
      },
    });
  },
  look() {
    const s = signal();
    console.log(
      [
        `Link: ${s.url}`,
        `Quote: ${s.quote ?? "none, because the link opens a table of figures"}`,
        "",
        "Open the page. Say what it shows, and choose the predictions it speaks about, or none:",
        ...load(".").predictions.map((c) => `- ${c.id}: ${c.statement.en}`),
      ].join("\n"),
    );
  },
  answer() {
    const known = new Set(load(".").predictions.map((c) => c.id));
    const predictions =
      need("predictions") === "none" ? [] : need("predictions").split(",");
    const chosen = predictions.map((c) => {
      const [prediction = "", effect = ""] = c.trim().split(":");
      if (!known.has(prediction))
        throw new Error(`There is no prediction ${prediction}`);
      if (!["supports", "weakens", "context", "expects"].includes(effect))
        throw new Error(
          `${prediction}: say supports, weakens, context or expects after a colon`,
        );
      return { id: prediction, effect: effect as Effect };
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
      predictions: chosen,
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
        `Links that count: ${counted(s.predictions)}`,
        `You chose:        ${counted(chosen)}`,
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
    const why = need("why");
    keep({ ...mine, agrees: v.yes === true, why });
    // A "no" to a new signal teaches the one who searches. The old signals came before the skills.
    if (v.no && readAt<unknown>("origin/draft", signalFile(), null) === null)
      keepNote({
        ...{ skill: "search-signals", kind: "disagreement", about: s.id },
        ...{ what: why, ai: mine.ai, company: mine.company },
      });
    rmSync(waiting());
  },
  lane() {
    const base = git("merge-base", v.base, "HEAD").trim();
    const files = [...filesSince(base), ...newFiles()];
    console.log(
      explain(judge(release(recordsAt(base)), release(load(".")), files)),
    );
  },
  structure() {
    const base = git("merge-base", "origin/main", "HEAD").trim();
    const stays = content([...filesSince(base), ...newFiles()]);
    if (stays.length > 0)
      throw new Error(
        `This is content, and it goes through draft:\n${stays.map((f) => `- ${f}`).join("\n")}`,
      );
    console.log("No content. It can go into main after a yes from Carlos.");
  },
  merge() {
    const open = openWork();
    // A failed exam counts at once. A passed one counts when a person has let it in.
    const failure = open
      .filter((o) => o.job.startsWith("score-"))
      .flatMap((o) =>
        readAt<Exam[]>(`origin/job/${o.job}`, "checks/exams.json", []),
      )
      .find(failed);
    const shut = failure
      ? `the exam ${failure.id} caught only ${String(failure.caught)} of ${String(failure.planted)}`
      : closed(
          inDraft<Loop>("loop.json", { merge_by_itself: false }),
          inDraft<Exam[]>("checks/exams.json", []),
          inDraft<Mistake[]>("checks/mistakes.json", []),
        );
    if (id) {
      const yes = yesFrom();
      const job = open.find((o) => o.job === id);
      if (!job) throw new Error(`There is no work on job/${id}`);
      if (!yes && shut) throw new Error(`Nothing goes in by itself: ${shut}`);
      if (!yes && !job.alone) throw new Error("This one waits for a person");
      console.log(merge(id, yes));
      return;
    }
    const ready = open.filter((o) => o.alone && !o.job.startsWith("update-"));
    if (shut) console.log(`Nothing goes in by itself: ${shut}.`);
    for (const o of ready)
      try {
        console.log(shut ? `Would go in: job/${o.job}` : merge(o.job, null));
      } catch (e) {
        console.error(e instanceof Error ? e.message : e);
      }
    const rest = open.filter((o) => o.waits).length;
    console.log(
      `${String(ready.length)} ready, ${String(rest)} wait for a person, ${String(open.length - ready.length - rest)} wait for checks`,
    );
  },
  publish() {
    const yes = yesFrom();
    if (!yes) throw new Error("Only a person can say yes to this");
    git("fetch", "-q", "origin", "main", "draft");
    console.log(publish(yes));
  },
  week() {
    const branch = git("branch", "--show-current").trim();
    if (!branch.startsWith("job/week-"))
      throw new Error("Take the job of the week first");
    const name = branch.replace("job/week-", "");
    const until = git("rev-parse", "origin/draft").trim();
    const now = recordsAt(until);
    const last = now.weeks.at(-1)?.until;
    let since =
      last ?? git("rev-list", "-1", "--before=7 days ago", until).trim();
    let before = now;
    try {
      before = recordsAt(since);
    } catch {
      // The first week has nothing readable to compare with.
      since = until;
    }
    const open = openWork().filter((o) => !/^(week|update)-/.test(o.job));
    const week = prepare({
      ...{ id: name, since, until, writtenBy: company() },
      ...{ before, now, open, weeks: now.weeks },
    });
    if (since === until) {
      week.numbers = {};
      console.log(
        "There is no older week to compare with, so there are no numbers.",
      );
    }
    save(join("weeks", `${name}.json`), week);
    console.log(
      `weeks/${name}.json has ${String(week.cards.length)} cards. Write the summary, each reason and the odd news.`,
    );
  },
  ready() {
    const { week } = thisWeek();
    const left = [...unwritten(week), ...(v.argued ? unargued(week) : [])];
    if (left.length > 0) throw new Error(`Still missing: ${left.join(", ")}`);
    console.log("Complete");
  },
  decide() {
    const { file, week } = thisWeek();
    const card = week.cards.find((c) => c.id === Number(id));
    if (!card) throw new Error("Which card?");
    const answer = need("answer");
    if (answer !== "yes" && answer !== "no" && answer !== "later")
      throw new Error("--answer is yes, no or later");
    Object.assign(card, { answer, note: v.why ?? "" });
    save(file, week);
    console.log(`Card ${id}: ${answer}`);
  },
  sample() {
    const { file, week } = thisWeek();
    const one = week.sample.find((s) => s.signal === id);
    if (!one) throw new Error("Which signal?");
    const answer = need("answer");
    if (answer !== "right" && answer !== "wrong")
      throw new Error("--answer is right or wrong");
    Object.assign(one, { answer, note: v.why ?? "" });
    save(file, week);
    if (answer === "wrong")
      save("checks/mistakes.json", [
        ...readList<Mistake>("checks/mistakes.json"),
        { on: today, signal: id, why: need("why") },
      ]);
    console.log(`${id}: ${answer}`);
  },
  approve() {
    const file = ["trends", "predictions"]
      .map((d) => join(d, `${id}.json`))
      .find((f) => /^[a-z0-9-]+$/.test(id) && existsSync(f));
    if (!file) throw new Error("Which trend or prediction?");
    approve(file, need("by"), today);
    console.log(`${id}: approved by ${need("by")}`);
  },
  note() {
    const { skill = "", kind } = v;
    if (!(OPEN_SKILLS as readonly string[]).includes(skill))
      throw new Error(`--skill is one of ${OPEN_SKILLS.join(", ")}`);
    if (kind !== "page" && kind !== "rule" && kind !== "script")
      throw new Error("--kind is page, rule or script");
    const branch = git("branch", "--show-current").trim();
    keepNote({
      ...{ skill, kind, about: v.about ?? branch.replace("job/", "") },
      ...{ what: need("what"), ai: need("ai"), company: company() },
    });
    console.log("Kept. Commit it with your work.");
  },
  hints() {
    for (const [title, items] of hints(load(".")))
      console.log(
        [`${title}: ${items.length === 0 ? "none" : ""}`.trim(), ...items].join(
          "\n  ",
        ),
      );
  },
  lessons() {
    const r = load(".");
    if (id) {
      const one = r.improvements.find((i) => i.id === id);
      if (!one) throw new Error("Which improvement?");
      const runs = checkable(r).flatMap((s) => s.ai_checks ?? []);
      console.log(compare(one, today, r.notes, runs).join("\n"));
      for (const n of r.notes.filter(
        (n) => n.skill === one.skill && n.on > one.on,
      ))
        console.log(`${n.on} ${n.kind}, ${n.about}: ${n.what}`);
      for (const e of inDraft<Exam[]>("checks/exams.json", []))
        console.log(
          `Exam ${e.id}: ${String(e.caught)} of ${String(e.planted)} caught, ${String(e.false_alarms)} false alarms`,
        );
      for (const m of inDraft<Mistake[]>("checks/mistakes.json", []))
        console.log(`${m.on}, a person found ${m.signal} wrong: ${m.why}`);
      return;
    }
    const ready = ripe(learned(r), r.improvements);
    for (const [skill, list] of ready)
      console.log(
        [skill, ...list.map((l) => `${l.id}, ${l.about}: ${l.what}`)].join(
          "\n  ",
        ),
      );
    if (ready.size === 0) console.log("No skill has three new cases yet");
  },
  score() {
    const exam = openWork().find((o) => o.job === `update-${id}`);
    if (!exam) throw new Error(`There is no exam for ${id}`);
    const commit = `origin/job/${exam.job}`;
    const base = git("merge-base", "origin/draft", commit).trim();
    // The first work on the branch is the exam. What comes later is the checker's.
    const planted = lines(
      git("log", "--reverse", "--format=%H %s", `${base}..${commit}`),
    )
      .find((l) => !l.slice(41).startsWith("Take the job "))
      ?.slice(0, 40);
    if (!planted) throw new Error("Nothing was planted");
    const result = markExam(
      ...([id, today, checkable(recordsAt(base))] as const),
      ...([checkable(recordsAt(planted)), exam.signals, exam.by] as const),
    );
    save("checks/exams.json", [...readList<Exam>("checks/exams.json"), result]);
    console.log(
      `${result.company} caught ${String(result.caught)} of ${String(result.planted)}, with ${String(result.false_alarms)} false alarms in ${String(result.harmless)}`,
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
