import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { OpenWork } from "./jobs.js";
import { judge, LANES } from "./lane.js";
import { checkable, futures, load, type Records } from "./records.js";
import { guard } from "./improve.js";
import { release } from "./release.js";
import { unfit } from "./review.js";
import { predictionPassages, passages, skillPassages } from "./week.js";

export const git = (...args: string[]): string =>
  execFileSync("git", args, {
    encoding: "utf8",
    maxBuffer: 1e8,
    stdio: ["ignore", "pipe", "pipe"],
  });
export const lines = (text: string): string[] =>
  text.split("\n").filter(Boolean);

/** Brings records in the old layout to the new one, for older commits and branches. */
export function modern(dir: string): void {
  const script = "scripts/to-predictions.mjs";
  if (existsSync(script))
    execFileSync("node", [script, dir], { stdio: "pipe" });
}
/** The records at one commit. */
export function recordsAt(commit: string): Records {
  const dir = mkdtempSync(join(tmpdir(), "records-"));
  try {
    const tar = join(dir, "all.tar");
    git("archive", "-o", tar, commit);
    execFileSync("tar", ["-xf", tar, "-C", dir]);
    if (existsSync(join(dir, "claims"))) {
      modern(dir);
      cpSync("schema", join(dir, "schema"), { recursive: true });
    }
    return load(dir);
  } finally {
    rmSync(dir, { recursive: true });
  }
}
/** A file as it is at one commit, or the other value when it isn't there. */
export function readAt<T>(commit: string, path: string, otherwise: T): T {
  if (!git("ls-tree", "--name-only", commit, path).trim()) return otherwise;
  return JSON.parse(git("show", `${commit}:${path}`)) as T;
}
const textAt = (commit: string, path: string): string =>
  git("ls-tree", "--name-only", commit, path).trim()
    ? git("show", `${commit}:${path}`)
    : "";
export const inDraft = <T>(path: string, otherwise: T): T =>
  readAt("origin/draft", path, otherwise);
export const filesSince = (from: string, ...to: string[]): string[] =>
  lines(git("diff", "--name-only", "--no-renames", from, ...to))
    // The old layout. What its records say is compared after `modern`.
    .filter((f) => !f.startsWith("claims/"));
export const newFiles = (): string[] =>
  lines(git("ls-files", "--others", "--exclude-standard"));

/** Work that waits on the branches of jobs. A branch with broken records is left out, and named. */
export function openWork(): OpenWork[] {
  // Some apps clone only the newest commit. Then Git can't compare branches, and jobs would hide.
  const all = git("rev-parse", "--is-shallow-repository").trim() === "true";
  git(
    ...["fetch", "-q", "--prune", ...(all ? ["--unshallow"] : []), "origin"],
    ...["+refs/heads/draft:refs/remotes/origin/draft"],
    ...["+refs/heads/job/*:refs/remotes/origin/job/*"],
  );
  return lines(
    git(
      "for-each-ref",
      "--format=%(refname:lstrip=4)%09%(objectname)%09%(subject)",
      "refs/remotes/origin/job/",
    ),
  ).flatMap((line) => {
    const [job = "", commit = "", subject = ""] = line.split("\t");
    if (subject.startsWith("Take the job ")) return [];
    try {
      const base = git("merge-base", "origin/draft", commit).trim();
      if (base === commit) return [];
      const [was, now] = [recordsAt(base), recordsAt(commit)];
      const files = filesSince(base, commit);
      const v = judge(release(was), release(now), files);
      v.blocked.push(
        ...guard(job, now.improvements, files),
        ...unfit(job, was, now),
      );
      const skills = files.filter((f) => f.startsWith("skills/"));
      const by =
        lines(git("log", "--format=%s", `${base}..${commit}`))
          .find((s) => s.startsWith(`Take the job ${job}, for `))
          ?.split(", for ")[1] ?? "";
      return [
        {
          job,
          by,
          signals: checkable(now),
          unchecked: v.blocked.map((b) => b.id),
          waits: v.blocked.length === 0 && v.lane !== LANES[0],
          alone: v.blocked.length === 0 && v.lane === LANES[0],
          changes: v.changes,
          passages: [
            ...predictionPassages(futures(was), futures(now)),
            ...passages(was.trends, now.trends),
            ...skills.flatMap((f) =>
              skillPassages(f, textAt(base, f), textAt(commit, f)),
            ),
          ],
          improvement:
            now.improvements.find((i) => job === `improve-${i.id}`) ?? null,
          week: now.weeks.find((w) => job === `week-${w.id}`) ?? null,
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

/**
 * The trends whose predictions now stand differently than when a text was last looked at. Each one is
 * compared with the last commit where somebody looked at it: the day, the text or the approval changed.
 */
export function stale(now: Records): string[] {
  const predictionsAt = new Map<string, Map<string, string>>();
  // An idea has no level, so the number of facts for it says how it stands.
  const stand = (r: Records): Map<string, string> => {
    const { predictions, ideas } = release(r);
    return new Map(
      [...predictions, ...ideas].map((c) => [
        c.id,
        `${c.level ?? String(c.signals_for)} ${String(c.contested)} ${c.status} ${c.outcome?.answer ?? ""}`,
      ]),
    );
  };
  const today = stand(now);
  return now.trends
    .filter((t) => t.status !== "withdrawn")
    .filter((t) => {
      const commit = git(
        ...["log", "-1", "--format=%H", "-E"],
        ...["-G", '"(last_checked|approved_by|approved_on)":', "origin/draft"],
        ...["--", `trends/${t.id}.json`],
      ).trim();
      if (!commit) return false;
      let then = predictionsAt.get(commit);
      if (!then) {
        then = stand(recordsAt(commit));
        predictionsAt.set(commit, then);
      }
      return t.predictions.some((c) => then.get(c.id) !== today.get(c.id));
    })
    .map((t) => t.id);
}
