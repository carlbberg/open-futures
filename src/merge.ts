import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { guard } from "./improve.js";
import { explain, judge, LANES } from "./lane.js";
import { filesSince, git, lines, modern, newFiles, recordsAt } from "./open.js";
import { load } from "./records.js";
import { release } from "./release.js";
import { unfit } from "./review.js";

const npm = (script: string): void => {
  execFileSync("npm", ["run", "-s", script], { stdio: "pipe" });
};

/** Two branches may both write these, so they are written again instead of joined. */
function untangle(): void {
  for (const f of lines(git("diff", "--name-only", "--diff-filter=U"))) {
    const side = f.startsWith("pages/")
      ? "--ours"
      : ["checks/links.json", "docs/source-check.md"].includes(f)
        ? "--theirs"
        : null;
    if (side === null) throw new Error(`${f} changed in both places`);
    try {
      git("checkout", side, "--", f);
      git("add", "--", f);
    } catch {
      git("rm", "-q", "-f", "--", f);
    }
  }
}

/** A person's yes to a trend text is written in the trend. */
export function approve(file: string, by: string, on: string): void {
  const record = JSON.parse(readFileSync(file, "utf8")) as object;
  writeFileSync(
    file,
    `${JSON.stringify({ ...record, approved_by: by, approved_on: on }, null, 2)}\n`,
  );
  execFileSync("npx", ["prettier", "--write", file], { stdio: "pipe" });
}

/**
 * Brings one job into draft. It judges the result again after joining, because two changes that are
 * harmless alone can move a prediction together. Without a person's yes, only the first lane goes in.
 */
export function merge(
  job: string,
  yes: { by: string; on: string } | null,
): string {
  // An exam is full of mistakes on purpose.
  if (job.startsWith("update-")) throw new Error("This job never goes in");
  if (git("status", "--porcelain").trim() !== "")
    throw new Error("Commit or remove your changes first");
  // A proposal must never bring the script that judges it.
  if (
    lines(
      git(
        "diff",
        "--name-only",
        "HEAD",
        "origin/draft",
        "--",
        "src",
        "scripts",
        "package.json",
        "schema",
      ),
    ).length > 0
  )
    throw new Error(
      "Use the scripts of draft: git checkout --detach origin/draft",
    );
  git("checkout", "-q", "--detach", "origin/draft");
  try {
    try {
      // Records move between folders only when a script or a person says so.
      git(
        ...["-c", "merge.directoryRenames=false", "merge"],
        ...["--no-ff", "--no-commit", `origin/job/${job}`],
      );
    } catch {
      untangle();
    }
    modern(".");
    if (yes)
      for (const t of load(".").trends.filter((t) => t.approved_by === null))
        if (filesSince("origin/draft").includes(`trends/${t.id}.json`))
          approve(`trends/${t.id}.json`, yes.by, yes.on);
    npm("build");
    const files = [...new Set([...filesSince("origin/draft"), ...newFiles()])];
    const now = load(".");
    const was = recordsAt("origin/draft");
    const v = judge(release(was), release(now), files);
    v.blocked.push(
      ...guard(job, now.improvements, files),
      ...unfit(job, was, now),
    );
    // Its work came in another way, for example through a pull request.
    if (git("diff", "--stat", "origin/draft").trim() === "" && !newFiles()[0]) {
      git("reset", "-q", "--hard", "origin/draft");
      try {
        git("push", "-q", "origin", `:refs/heads/job/${job}`);
      } catch {
        return `job/${job} was already in draft. Its branch can be deleted.`;
      }
      return `job/${job} was already in draft, so its branch is gone.`;
    }
    if (v.blocked.length > 0 || (!yes && v.lane !== LANES[0]))
      throw new Error(`It can't go in by itself now.\n${explain(v)}`);
    npm("check");
    git("add", "-A");
    if (!existsSync(git("rev-parse", "--git-path", "MERGE_HEAD").trim()))
      throw new Error("There is nothing to bring in");
    git(
      ...["commit", "-q", "-m", `Merge job/${job}`],
      ...["-m", yes ? `${yes.by} said yes.` : "It went in by itself."],
    );
    // Git refuses this if draft moved in the meantime, and the next run tries again.
    git("push", "-q", "origin", "HEAD:refs/heads/draft");
  } catch (e) {
    const said = e as { stdout?: Buffer | string; message?: string };
    git("reset", "-q", "--hard", "origin/draft");
    git("clean", "-q", "-fd", "pages", "quotes", "predictions", "ideas");
    throw new Error(
      `job/${job} stays out. ${said.message ?? ""}\n${String(said.stdout ?? "").slice(-1500)}`.trim(),
      { cause: e },
    );
  }
  git("fetch", "-q", "origin", "+refs/heads/draft:refs/remotes/origin/draft");
  try {
    // When an exam is counted, its branch full of mistakes goes too.
    if (job.startsWith("score-"))
      git(
        "push",
        "-q",
        "origin",
        `:refs/heads/job/${job.replace("score-", "update-")}`,
      );
    git("push", "-q", "origin", `:refs/heads/job/${job}`);
  } catch {
    return `job/${job} is in draft. Its branch is still there, and can be deleted.`;
  }
  return `job/${job} is in draft.`;
}

/** Makes the public version the same as draft, after a person's yes. */
export function publish(yes: { by: string; on: string }): string {
  if (git("status", "--porcelain").trim() !== "")
    throw new Error("Commit or remove your changes first");
  const tree = (at: string): string => git("rev-parse", `${at}^{tree}`).trim();
  if (tree("origin/main") === tree("origin/draft"))
    return "The public version is already the same as draft.";
  git("checkout", "-q", "--detach", "origin/draft");
  npm("build");
  npm("check");
  if (git("status", "--porcelain").trim() !== "")
    throw new Error("The pages in draft don't match the records");
  git("checkout", "-q", "--detach", "origin/main");
  try {
    git(
      ...["merge", "-q", "--no-ff", "origin/draft"],
      ...["-m", `Publish the week of ${yes.on}`, "-m", `${yes.by} said yes.`],
    );
    if (tree("HEAD") !== tree("origin/draft"))
      throw new Error("main has something that draft doesn't have");
    git("push", "-q", "origin", "HEAD:refs/heads/main");
  } finally {
    git("reset", "-q", "--hard");
    git("checkout", "-q", "--detach", "origin/draft");
  }
  git("fetch", "-q", "origin", "+refs/heads/main:refs/remotes/origin/main");
  return "The public version is now the same as draft.";
}
