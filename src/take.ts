import { execFileSync } from "node:child_process";

/** After this many hours without a push, a job is free again. */
const HOURS = 24;
const BRANCH = "refs/heads/job/";

const git = (cwd: string, ...args: string[]): string =>
  execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();

/** The branches of jobs that somebody took, with the commit each one is at. */
function taken(cwd: string): Map<string, string> {
  return new Map(
    git(cwd, "ls-remote", "origin", `${BRANCH}*`)
      .split("\n")
      .filter(Boolean)
      .map((line) => {
        const [commit = "", ref = ""] = line.split("\t");
        return [ref.slice(BRANCH.length), commit];
      }),
  );
}

/** Only an untouched promise runs out. A branch with work on it stays. */
function ranOut(
  cwd: string,
  job: string,
  commit: string,
  now: number,
): boolean {
  git(cwd, "fetch", "-q", "origin", `${BRANCH}${job}`);
  const [when = "", ...subject] = git(
    cwd,
    ...["log", "-1", "--format=%ct %s", commit],
  ).split(" ");
  return (
    subject.join(" ").startsWith("Take the job ") &&
    now - Number(when) * 1000 > HOURS * 3_600_000
  );
}

/** The jobs that nobody is doing now. */
export function free(ids: string[], cwd = ".", now = Date.now()): Set<string> {
  const busy = taken(cwd);
  return new Set(
    ids.filter((id) => {
      const commit = busy.get(id);
      return commit === undefined || ranOut(cwd, id, commit, now);
    }),
  );
}

/**
 * Takes a job by pushing a branch with its name. The push says which commit it expects there,
 * so when two assistants try at the same moment, Git refuses the second.
 */
export function take(
  id: string,
  company: string,
  cwd = ".",
  now = Date.now(),
): string {
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error("Which job?");
  if (git(cwd, "status", "--porcelain") !== "")
    throw new Error("Commit or remove your changes first");
  const commit = taken(cwd).get(id);
  if (commit !== undefined && !ranOut(cwd, id, commit, now))
    throw new Error(`${id} is taken`);
  git(
    cwd,
    "fetch",
    "-q",
    "origin",
    "+refs/heads/draft:refs/remotes/origin/draft",
  );
  git(cwd, "checkout", "-q", "--no-track", "-B", `job/${id}`, "origin/draft");
  git(
    cwd,
    ...["commit", "-q", "--allow-empty"],
    ...["-m", `Take the job ${id}, for ${company}`],
  );
  try {
    git(
      cwd,
      ...["push", "-q", `--force-with-lease=${BRANCH}${id}:${commit ?? ""}`],
      ...["origin", `HEAD:${BRANCH}${id}`],
    );
  } catch (e) {
    const why = String((e as { stderr?: string }).stderr ?? e);
    throw new Error(
      /stale info|rejected/.test(why)
        ? `${id} is taken`
        : `The push failed, so the job isn't yours: ${why}`,
      { cause: e },
    );
  }
  return `${id} is yours. Work on the branch job/${id}, and open a pull request into draft.`;
}
