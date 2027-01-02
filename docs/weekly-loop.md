# The weekly loop

How Open Futures keeps itself up to date with one hour of a person's time a week. Scripts and
AIs find and check the evidence. A person decides what it means.

**Status on 2026-12-30:** the AIs run on a schedule. One of them passed the first exam, with 18 of 20 mistakes caught.
So small changes now go into `draft` by themselves.

The [diagram in the README](../README.md#how-it-stays-up-to-date) shows the whole loop. The three below show how a
signal or a quote is checked, what each one does to a prediction, and how the rules get better. Blue is an AI, and yellow is a person. AI 1, AI 2
and AI 3 are roles. Ideally they are different models from different companies. For checks, the scripts insist on it.

## Who sees a change

`npm run -s work -- lane` builds the whole project before and after a change, and compares them.
The effect sets the lane, not the size of the change or who made it. One strict change makes the
whole proposal strict. `src/lane.ts` does exactly this.

| Lane                      | What puts a change there                                                                                                                         |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Goes in by itself**     | A repaired link, a new year of a figure, a search that found nothing, a signal or quote that moves no prediction                                 |
| **Goes in, then we tell** | A prediction goes down a level, goes up to speculative or early signs, or gets its first evidence against. A person can undo it                  |
| **Waits for a yes or no** | A prediction goes up to plausible, or stops being contested. A new prediction, or one with new words or links. A reason of ours                  |
| **A person reads it**     | The text of a trend. A prediction that becomes likely. An approval. The rules, the scripts and the instructions for AIs. The release into `main` |

Moving down is quick and moving up is slow, because being too careful for a few days costs
little. The aim is never to move predictions up. It is to put each one where the evidence puts it.

## Who checks a signal or a quote

```mermaid
flowchart TD
  found["AI 1 finds a signal<br/>or a quote, and<br/>opens the page"]
  second["AI 2 opens it too,<br/>says what it shows,<br/>then reads our summary"]
  agree{"Is our summary<br/>fair to the page?"}
  third["AI 3 decides"]
  verdict{"Is it fair?"}
  fix["AI 3 corrects the words"]
  ready["Checked by two AIs"]
  gone["Deleted, with a note<br/>on the prediction"]

  found --> second --> agree
  agree -->|"yes"| ready
  agree -->|"no"| third --> verdict
  verdict -->|"yes"| ready
  verdict -->|"no, but the page is good"| fix
  verdict -->|"no, and the page<br/>doesn't show it, or we<br/>corrected it before"| gone
  fix -->|"another AI checks<br/>the new text"| second

  classDef ai fill:#dbeafe,stroke:#2563eb,color:#111827
  classDef person fill:#fde68a,stroke:#b45309,color:#111827
  classDef place fill:#e5e7eb,stroke:#6b7280,color:#111827
  class found,second,third,fix ai
  class agree,verdict,ready,gone place
```

- **Two AIs from different companies** must agree before a new or changed signal goes in. For a new
  one, the AI that found it is the first. The second opens the page and says what it shows before it sees
  our summary.
- **If they disagree, a third company decides.** After two "no" answers, the third corrects our words once,
  if the page is good. Otherwise the signal is deleted. Nobody asks a person.
- **When AIs disagree on whether a fact counts, it doesn't.** It stays as background.
- **A corrected signal goes around again.** The one who corrected it counts as the first, and another company
  checks the new text.
- **Finish before you start.** Gemini answers what waits for it before it searches again.
- **A company never checks its own pages.** Codex can't check a story that OpenAI published. The other two
  do it, and if they disagree, a person decides.
- **When a signal changes, its checks end,** and it goes back into the queue.
- **Signals checked by two AIs count up to "plausible".** "Likely" always needs a person.
- **The pages say who checked.** "Two AIs" and "a person" never look the same.

The 177 signals from before 2026-12-29 count while they wait for their checks.

## The queue

`npm run -s work -- next --company google` lists the jobs, the most useful first. It works them out
from the records in `draft` and on the branches that wait, so there is no list to keep.

1. **Check new signals** from a search, because other work waits for them.
2. **Check old signals,** ten a day for each company, starting with the facts that the trends use.
3. **Repair** what broke.
4. **Read trends again** when their predictions moved, and write the weekly page from Thursday on.
5. **Argue** against each card, then go through them with the human editor.
6. **Test the checker** once a month.
7. **Improve a skill,** when it went wrong in at least three different cases.
8. **Review predictions and trends,** with at most three cards waiting at once.
9. **Search:** one search against a prediction for each one that fills a gap. If only we predict it, the search is also for a source. Nobody searches for the same
   thing again for 90 days. When more than 20 finished changes wait to go in, searching stops. That
   includes the ones that only need a merge.

**A branch is a job, and its name says which one.** Two assistants that start the same job try to create
the same branch, and Git refuses the second. After a day without work, the job is free again.

| Branch                        | What it is                                                                 |
| ----------------------------- | -------------------------------------------------------------------------- |
| `job/gap-four-day-week`       | A search. It stays open until it is merged                                 |
| `job/check-gap-…-openai`      | Codex checks what that search found. The answers go to the search's branch |
| `job/check-2026-12-29-openai` | Codex checks ten old signals                                               |

**The records say what comes next.** A new signal with one answer is a job for another company. A dispute
is a job for the third. Each answer is a small file in `answers/`, so two AIs never edit the same one.

## Drop a link

A person can send any AI app a link in a session on this repository, with nothing else. The skill `add-link` does
the rest. It reads the page, finds the original, writes up to three signals or quotes and links them to the predictions
they are about. A list of predictions may hold more than three. From there, nothing is special: another company checks them, the levels follow, and trends whose
predictions moved are read again. A dropped link gets no shortcut, because we all share what we already believe.

## Predictions and trends

Signals say what happens now, and quotes say what others expect. A person decides every
change to a prediction or a trend.

```mermaid
flowchart TD
  quote["<b>Quote</b><br/>someone says<br/>what will happen"]
  signal["<b>Signal</b><br/>something happened<br/>or was measured"]
  known{"Do we have this<br/>prediction?"}
  propose["AI 1 proposes<br/>a new prediction"]
  editor["The human editor<br/>decides"]
  prediction["<b>Prediction</b><br/>with everyone<br/>who predicts it"]
  level["A script counts the signals<br/>and works out the level"]
  trend["<b>Trend</b><br/>AI 1 reads it again<br/>when a prediction moved"]
  over["When its year is over,<br/>AI 1 finds out<br/>what happened"]

  quote --> known
  known -->|"yes"| prediction
  known -->|"no"| propose --> editor
  editor -->|"yes"| prediction
  signal -->|"for or against it"| level
  prediction --> level
  level -->|"up to plausible<br/>or likely"| editor
  level --> trend
  trend -->|"new words"| editor
  prediction --> over

  classDef said fill:#ede9fe,stroke:#7c3aed,color:#111827
  classDef fact fill:#dcfce7,stroke:#15803d,color:#111827
  classDef ai fill:#dbeafe,stroke:#2563eb,color:#111827
  classDef person fill:#fde68a,stroke:#b45309,color:#111827
  classDef place fill:#e5e7eb,stroke:#6b7280,color:#111827
  class quote said
  class signal fact
  class propose,trend,over ai
  class editor person
  class known,level,prediction place
```

- **One source is enough for a new prediction.** Once a week, one AI collects what others predict, as quotes. A checked quote
  that fits nowhere can become a new prediction. It starts at "no signals yet", or higher if we have facts.
- **We can predict something too,** when at least one fact supports it. The page says so, and says why.
- **When the last quote is withdrawn,** and we don't predict it ourselves, the prediction is withdrawn too. It keeps its page.
- **A prediction market is a place to find ideas, not proof.** People bet there on what will happen, sometimes
  with play money. Prices can be pushed, and they are weak for dates far away. So a script never lets a price
  move a prediction.
- **When the year of a prediction is over, we say what happened,** also when it turned out wrong. It keeps its
  words, and its page shows the answer.
- **Once a month, one better prediction and one better trend.** An AI may merge, link, reword, split or withdraw.
  It never deletes. This starts when two AIs have checked at least half of the signals.
- **At most three of these cards wait at once.** Each shows the old and the new words. An AI from another company
  argues against it, as for any card.

`src/review.ts` works out these jobs, and refuses a new prediction or trend without enough behind it.

## The weekly page

A script works out the page from the records, so no AI chooses what the human editor sees. It has at most five cards.
What already went in is only a list, and a person can ask to undo any of it.
What waits for an answer comes first, and what more predictions and trends rest on comes before the rest. One AI
writes why each change makes sense. An AI from another company writes the best argument against it.

On Friday, the skill `show-week` turns it into a private page for the phone. Each decision is one card with a few buttons. The
human editor copies all the answers at once and pastes them into the same conversation. Then the AI does what they say.
The skill `weekly-hour` does the same one card at a time, in any of the apps. The page is also in `pages/weeks/`. The
repository is public, and so are the answers and notes.

**One yes at the end publishes the week.** The command `publish` then makes `main` the same as `draft`. The lenses on
carlosrosemberg.com/open-futures follow `main` by themselves, so the same yes counts for them. If the human
editor skips a week, the cards wait and the rest goes on.

## Structure doesn't wait for the week

A clearer button has nothing to do with new evidence, so neither waits for the other.

|                    | Structure                                                          | Content                                                                   |
| ------------------ | ------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| **What**           | How things look and work: `site/`, `docs/`, `src/`, `skills/`      | Predictions, signals, quotes, sources, trends, and the texts in `lenses/` |
| **Who says yes**   | Carlos, for that change                                            | The human editor, once a week                                             |
| **How it gets in** | A branch from `main`, a pull request into `main`, and then `draft` | `draft`, and then `publish`                                               |

1. `git fetch origin`, then start a branch from `origin/main`. Never from `draft`, because that would bring its content along.
2. Before the pull request, `npm run -s work -- structure` says if any content came in. The checks on GitHub ask the same.
3. After a yes from Carlos, merge it into `main`.
4. **Bring it into `draft` at once:** start a branch from `origin/draft`, run `git merge origin/main`, and open a pull request into
   `draft`. Until then, `publish` refuses to work.

The words on a button are structure. The title and the description of an idea are content. If a change needs both, the structure goes
first, and it has to work with the content that is already in `main`.

## How it gets better

The same loop works on its own instructions. **AIs propose a change, and a person decides.**

```mermaid
flowchart TD
  notes["Each run writes down<br/>what went wrong"]
  three{"Three different cases<br/>with one cause?"}
  wait["Nothing changes"]
  propose["AI 1 changes one rule<br/>in one skill"]
  try["AI 2 tries it<br/>on old cases"]
  helps{"Did it help,<br/>and spoil nothing?"}
  editor["The human editor<br/>decides"]
  use["The new rule is in use"]
  back["After four weeks,<br/>an AI looks back"]
  drop["Dropped"]

  notes --> three
  three -->|"no"| wait
  three -->|"yes"| propose --> try --> helps
  helps -->|"no"| drop
  helps -->|"yes"| editor
  editor -->|"no"| drop
  editor -->|"yes"| use --> back
  back -.->|"it got worse,<br/>so undo it"| editor

  classDef ai fill:#dbeafe,stroke:#2563eb,color:#111827
  classDef person fill:#fde68a,stroke:#b45309,color:#111827
  classDef place fill:#e5e7eb,stroke:#6b7280,color:#111827
  class notes,propose,try,back ai
  class editor person
  class three,helps,wait,use,drop place
```

1. **Each run writes down what went wrong,** in a small file in `notes/`: a page that didn't open, an unclear
   rule, or a script that failed. A script adds a note when an AI says no to a new signal. Wrong signals that
   the human editor found and mistakes that an exam missed count too.
2. **One AI looks for one pattern a week.** It needs three different cases. It changes a few words in one skill,
   and says in `improvements/` what could get worse.
3. **An AI from another company tries it** on at least three bad cases and three good ones. It must help half of
   the bad ones, and spoil none.
4. **The human editor decides,** with one card in the weekly hour that shows the old and the new rule.
5. **After four weeks, an AI looks back.** If it got worse, the next card undoes it. Until then, the same skill
   doesn't change again.

**What keeps it honest.** Better means fewer wrong signals, not more agreement. AIs could learn to agree and
still be wrong. This loop can't change the exam, the levels, the scripts, `loop.json`, who must see a change, or
its own rules. `src/improve.ts` refuses such a branch, also after a yes. No skill may have more than 1,200 words.

**What it can't do.** It learns only from what somebody noticed. A mistake that all the AIs share shows up only in
the exam and in the signals that the human editor looks at.

## What closes the door

Work goes in by itself only when all of these are true. `src/exam.ts` checks them each time.

- `loop.json` says yes. Only a person changes it.
- In the last exam, the checker caught at least nine in ten of the planted mistakes.
- The human editor has found no wrong signal since that exam.

A failed exam closes the door at once. A passed one opens it only after the human editor lets it in.

## How it runs

Each job is a skill: a folder in `skills/` with a `SKILL.md`. A scheduled task opens a clone of this
repository and says, for example, "Use the check-signals skill". That is all it needs.

- **No API and no key.** The AI apps run the tasks with their normal subscriptions.
- **Any model can do any job.** A skill never names one. The model only says which company made it.
- **One set of skills.** `.agents/skills` and `.claude/skills` are links to `skills/`, because
  different apps look in different places.
- **The clone needs** Node 22, Git with permission to push, and access to the web.

## Who does what

Proposed on 2026-12-29. Times are in the editor's time zone, and will change after the trial. Searching and checking run
every day, so that a new signal can be checked twice on the day it is found. If an app reaches its limit of use,
search less often first. The old signals need checks more than we need new ones.

| Job                                            | Who              | When                 | At most     | Skill                              |
| ---------------------------------------------- | ---------------- | -------------------- | ----------- | ---------------------------------- |
| Open links and look for quotes                 | Codex            | Mondays, 05:10       | All links   | `check-links`                      |
| Search: gaps, against, odd news, predictions   | Gemini           | Every day, 06:10     | 5 signals   | `search-signals`                   |
| Add a link that a person sends                 | Any              | When it is sent      | 3 signals   | `add-link`                         |
| Check signals                                  | Codex            | Every day, 08:10     | 20 signals  | `check-signals`                    |
| Second answers and ties                        | Claude           | Every day, 10:10     | 20 signals  | `check-signals`                    |
| Repair or withdraw signals                     | Claude           | Tue, 11:10           | 5 signals   | `repair-signals`                   |
| Merge what goes in by itself                   | Any              | Every day, 12:10     |             | `merge-ready`                      |
| Write the cards and the changed trend passages | Claude           | Thu, 14:10           | 5 cards     | `write-week`                       |
| Argue against each card                        | Codex            | Thu, 18:10           | 5 cards     | `argue-against`                    |
| Make the page for the phone                    | Claude           | Fri, 12:40           | 8 cards     | `show-week`                        |
| **Decide, read, think and publish**            | **Human editor** | **Friday, one hour** | **5 cards** | `weekly-hour`, never on a schedule |
| Review predictions and trends                  | Claude           | Wed, 13:10           | 2 changes   | `review-predictions`               |
| Find a pattern, and change one rule            | Claude           | Wed, 15:10           | 1 change    | `improve-skills`                   |
| Try the new rule on old cases                  | Codex            | Wed, 18:10           | 6 cases     | `improve-skills`                   |
| Hide known mistakes for Codex, count the catch | Claude           | Mon, 15:10           | 20 mistakes | `test-checker`                     |

The two improvement jobs start after about four weeks, when there is enough to learn from.

No AI checks its own work: Gemini finds, Codex checks, and Claude decides ties and writes. The table
is only a plan. To give a job to another AI, change its scheduled task, and nothing in this
repository.

## The trial

1. **Scripts.** Done.
2. **The checker's test.** The first monthly exam. The human editor also answers about 15 of the 50 signals on the
   checklist.
3. **Small changes go in by themselves,** once an AI caught at least 18 of the 20 mistakes and the human editor let
   the result in. They only go into `draft`.
4. **Four weeks of looking closely.** Each Friday, the human editor looks at three random signals. One wrong signal
   stops the automatic merges until the next exam.

On 2026-12-29, the human editor chose not to wait four weeks first. These changes are small, and Git can undo them.
To stop everything at once, set `merge_by_itself` to `false` in `loop.json`.

## What this doesn't solve

- **AIs share mistakes,** also when they come from different companies. That is why we plant some, and
  why the human editor looks at three random signals each week.
- **Nothing proves who did a check.** All the AIs use one GitHub account, and each says its own
  name. An account for the checker would solve it. Until then, only small changes that can
  be undone go in by themselves.
- **A careful AI could spot the exam.** The branch has a dull name, but Git shows what changed. The skill
  for checking doesn't mention it.
- **A person's yes is typed by an AI.** The script can't tell who said it. The commit names the human editor, so a
  false one is easy to find, but nothing stops it.
- **AIs miss what is new, small or local.** Ten minutes of the hour are for odd news.
