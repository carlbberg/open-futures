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

/** Sends the work of a job to where it belongs. */
export function finish(cwd = "."): string {
  const branch = git(cwd, "branch", "--show-current");
  if (!branch.startsWith("job/")) throw new Error("This isn't a job's branch");
  if (git(cwd, "status", "--porcelain") !== "")
    throw new Error("Commit your work first");
  if (git(cwd, "log", "-1", "--format=%s").startsWith("Take the job "))
    throw new Error("There is no work here yet");
  const to = `job/${git(cwd, "config", `branch.${branch}.sendto`)}`;
  try {
    git(cwd, "push", "-q", "origin", `HEAD:refs/heads/${to}`);
  } catch (e) {
    throw new Error(
      `The push to ${to} failed. If someone else added work there, run: git pull --no-rebase origin ${to}. Then build, check, commit and finish again.\n${String((e as { stderr?: string }).stderr ?? e)}`,
      { cause: e },
    );
  }
  if (to !== branch)
    try {
      git(cwd, "push", "-q", "origin", `:refs/heads/${branch}`);
    } catch {
      // The promise runs out by itself after a day.
    }
  // The next run starts from a clean copy of draft.
  git(
    cwd,
    "fetch",
    "-q",
    "origin",
    "+refs/heads/draft:refs/remotes/origin/draft",
  );
  git(cwd, "checkout", "-q", "--detach", "origin/draft");
  return `Sent to ${to}.`;
}

/**
 * Takes a job by pushing a branch with its name. The push says which commit it expects there,
 * so when two assistants try at the same moment, Git refuses the second.
 */
export function take(
  id: string,
  company: string,
  cwd = ".",
  onto = "",
  now = Date.now(),
): string {
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error("Which job?");
  if (git(cwd, "status", "--porcelain") !== "")
    throw new Error("Commit or remove your changes first");
  const commit = taken(cwd).get(id);
  if (commit !== undefined && !ranOut(cwd, id, commit, now))
    throw new Error(`${id} is taken`);
  const start = onto ? `job/${onto}` : "draft";
  git(
    cwd,
    "fetch",
    "-q",
    "origin",
    `+refs/heads/${start}:refs/remotes/origin/${start}`,
  );
  git(
    cwd,
    "checkout",
    "-q",
    "--no-track",
    "-B",
    `job/${id}`,
    `origin/${start}`,
  );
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
  // Finishing sends the work here. A check of new signals goes back to the branch they came from.
  git(cwd, "config", `branch.job/${id}.sendto`, onto || id);
  return `${id} is yours. You are on the branch job/${id}. When the work is committed, use the command finish.`;
}
