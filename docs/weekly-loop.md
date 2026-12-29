# The weekly loop

How Open Futures keeps itself up to date with one hour of a person's time a week. Scripts and
AIs find and check the evidence. A person decides what it means.

**Status on 2026-12-29:** the queue, the lanes and the checks by AIs exist. Nothing runs on a
schedule yet, and nothing merges by itself.

## Who sees a change

`npm run -s work -- lane` builds the whole project before and after a change, and compares them.
The effect sets the lane, not the size of the change or who made it. One strict change makes the
whole proposal strict. `src/lane.ts` does exactly this.

| Lane                      | What puts a change there                                                                                                                    |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| **Goes in by itself**     | A repaired link, a new year of a figure, a search that found nothing, a signal that moves no claim                                          |
| **Goes in, then we tell** | A claim goes down a level, or gets its first evidence against. A person can undo it                                                         |
| **Waits for a yes or no** | A claim goes up a level or stops being contested. A new claim, or one with new words or links                                               |
| **A person reads it**     | The text of a trend. A claim that becomes likely. An approval. The rules, the scripts and the instructions for AIs. The release into `main` |

Moving down is quick and moving up is slow, because being too careful for a few days costs
little. The aim is never to move claims up. It is to put each one where the evidence puts it.

## Who checks a signal

- **Two AIs from different companies** must agree before a new or changed signal goes in. Each opens
  the page and says what it shows before it sees our summary.
- **If they disagree, a third company decides.** Two "no" answers, and the signal is withdrawn.
  Nobody asks a person.
- **When a signal changes, its checks end,** and it goes back into the queue.
- **Signals checked by two AIs count up to "plausible".** "Likely" always needs a person.
- **The pages say who checked.** "Two AIs" and "a person" never look the same.

The 177 signals from before 2026-12-29 count while they wait for their checks.

## The queue

`npm run -s work -- next --company google` lists the jobs, the most useful first. It works them out
from the records, so there is no list to keep. Checks come first, starting with the facts that the
trends use. Then come repairs, and then searches: one against a claim for each one that fills a gap.
Nobody searches for the same thing again for 90 days.

Taking a job pushes a branch called `job/<job>`. If someone else got there first, Git refuses the
push. After a day without work, the job is free again. Any AI that can use Git and run a command
can take part.

## How it runs

Each job is a skill: a folder in `skills/` with a `SKILL.md`. A scheduled task opens a clone of this
repository and says, for example, "Use the check-signals skill". That is all it needs.

- **No API and no key.** The AI apps run the tasks with their normal subscriptions.
- **Any model can do any job.** A skill never names one. The model only says which company made it.
- **One set of skills.** `.agents/skills` and `.claude/skills` are links to `skills/`, because
  different apps look in different places.
- **The clone needs** Node 22, Git with permission to push, and access to the web.

## Who does what

Proposed on 2026-12-29. Times are in Carlos's time zone, and will change after the trial.

| Job                                            | Who        | When                      | At most      | Skill           |
| ---------------------------------------------- | ---------- | ------------------------- | ------------ | --------------- |
| Open links and look for quotes                 | Codex      | Mondays, 05:10            | All links    | `check-links`   |
| Search: gaps, evidence against, odd news       | Gemini     | Mon, Wed, Fri, 06:10      | 5 signals    | To write        |
| Check signals                                  | Codex      | Every day, 08:10          | 10 signals   | `check-signals` |
| Break ties                                     | Claude     | Tue, Thu, 10:10           | 10 signals   | `check-signals` |
| Repair or withdraw signals                     | Claude     | Tue, 11:10                | 5 signals    | To write        |
| Merge what goes in by itself                   | Any        | Every day, 12:10          |              | To write        |
| Write the cards and the changed trend passages | Claude     | Thu, 14:10                | 10 cards     | To write        |
| Argue against each card                        | Codex      | Thu, 18:10                | 10 cards     | To write        |
| **Decide, read, think and publish**            | **Carlos** | **Friday, one hour**      | **10 cards** |                 |
| Hide known mistakes for Codex, count the catch | Claude     | First Monday of the month | 20 mistakes  | To write        |

No AI checks its own work: Gemini finds, Codex checks, and Claude decides ties and writes. The table
is only a plan. To give a job to another AI, change its scheduled task, and nothing in this
repository. When more than 20 cards wait for Carlos, searching stops until there are fewer.

## The trial

1. **Scripts.** Done.
2. **The checker's test.** Two AIs check the 50 signals with a quote that the trends use. Carlos
   answers about 15 of the same, and 20 get a planted mistake.
3. **Four weeks that change nothing by themselves.** Every job runs, and the script only says what
   it would merge.
4. **Open the first two lanes** if the checker caught at least 18 of the 20 mistakes, and Carlos agreed
   with at least nine in ten of its answers.

If the checker later fails the monthly test, or Carlos finds a wrong signal, those lanes close until
it is fixed.

## What this doesn't solve

- **The queue only reads `draft`.** It doesn't see new signals on a branch that waits for checks. The
  search job needs that, so it comes next.
- **AIs share mistakes,** also when they come from different companies. That is why we plant some, and
  why Carlos looks at three random signals each week.
- **Nothing proves who did a check.** All the AIs use one GitHub account, and each says its own
  name. Before a script merges anything, the checker needs an account of its own.
- **A proposal could change the script that judges it.** The script that merges must run from
  `draft`, never from the proposal. In a pull request, its answer is only advice.
- **AIs miss what is new, small or local.** Ten minutes of the hour are for odd news.
