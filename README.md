# Open Futures

Open signals about how life and work could change. **Nothing to do with trading.**

> **Early draft.** The first trends, predictions and signals are here,
> collected by AI assistants. **No person has checked them yet**, so don't quote them. We aren't taking
> contributions yet.

![A subway map with one route branching into several possible futures.](docs/images/open-futures.webp)

**[Read the trends, predictions and ideas](pages/README.md)**, one page each, with what points towards it and against it.

| Record         | What it is                                                                                    |
| -------------- | --------------------------------------------------------------------------------------------- |
| **Trend**      | A direction that several predictions and ideas point to, in a short text with sources         |
| **Prediction** | Something that at least one source says will or could happen by 2040. It could turn out wrong |
| **Quote**      | What a source says about the future, in its own words, with its link                          |
| **Idea**       | Something that could happen, but we haven't found anyone who predicts it                      |
| **Signal**     | A fact for or against it: something that happened or was measured, with its link and quote    |
| **Source**     | Who published it, and what they may gain                                                      |

We don't make predictions ourselves. We collect the ones that others make, and compare them with facts. The main
sentence of each one is our wording, so that it can be checked. Its page shows what the sources really said.

Predictions and ideas are linked to each other: one can be part of another, lead to it, work against it or
contradict it. Anyone will be able to read the collection, reuse it,
add to it or argue with it.

What makes it different, if it works:

- **A prediction can lose.** Each one says what would prove it wrong, and shows its best
  counter-evidence.
- **Popularity does not count.** Ten articles about one study count once.
- **Facts and interpretation live apart.** Signals are facts, and quotes are what
  people expect. Only facts count.
- **Repeating is not proof.** A prediction goes from speculative to likely only through things
  that already happened, never through how many people predict it.
- **No single future wins.** Each prediction has a level. No whole future has a score.

## How it stays up to date

AIs from different companies search and check on a schedule. A human editor decides what matters most.

```mermaid
flowchart TD
  search["<b>1. Search</b><br/>AI 1 looks for facts<br/>and predictions"]
  check["<b>2. Check</b><br/>AI 2 opens the page<br/>and compares"]
  change{"<b>3. What would<br/>it change?</b>"}
  page["<b>4. Prepare</b><br/>AI 1 explains it,<br/>AI 2 argues against it"]
  editor["<b>5. Decide</b><br/>A human editor,<br/>once a week"]
  draft[("<b>draft</b><br/>work in progress")]
  main[("<b>main</b><br/>the released version")]
  learn["<b>6. Learn</b><br/>AI 1 proposes a better rule,<br/>AI 2 tries it"]

  search --> check
  check -->|"both agree"| change
  change -->|"little"| draft
  change -->|"a prediction or a trend"| page
  page --> editor
  editor -->|"yes"| draft
  draft -->|"the editor releases it"| main
  draft -.->|"shows what is missing"| search
  check -.->|"notes"| learn
  learn -.->|"needs a yes"| editor

  classDef ai fill:#dbeafe,stroke:#2563eb,color:#111827
  classDef person fill:#fde68a,stroke:#b45309,color:#111827
  classDef place fill:#e5e7eb,stroke:#6b7280,color:#111827
  class search,check,page,learn ai
  class editor person
  class change,draft,main place
```

Blue is an AI, and yellow is a person. AI 1 and AI 2 are roles, not products, and can change from step to step.
Ideally they are different models from different companies, so they are less likely to share a mistake. The
scripts insist on it when a signal is checked. AIs also propose new predictions, always from what a source
said. When the year of a prediction is over, they say what happened. Small changes go into `draft` by themselves, but only after an AI has passed an exam.
A person can also send an AI a link, and it goes through the same checks.
[How the weekly loop works](docs/weekly-loop.md) explains each step.

## Where things are

| File                                                                   | What it is                                                                  |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| [docs/open-data.md](docs/open-data.md)                                 | How it works: records, rules for evidence, licences, risks                  |
| [docs/roadmap.md](docs/roadmap.md)                                     | The steps to a first release, with checks                                   |
| [docs/levels.md](docs/levels.md)                                       | From sources to predictions, and from speculative to likely                 |
| `trends/`, `predictions/`, `ideas/`, `quotes/`, `signals/`, `sources/` | The records, one small file each                                            |
| `skills/`, `answers/`                                                  | What AIs do on a schedule, and what each one said about a signal or a quote |
| `notes/`, `improvements/`                                              | What went wrong, and which rule changed because of it                       |
| `pages/`                                                               | The same records as pages to read. The build writes them                    |
| [docs/source-check.md](docs/source-check.md)                           | Which links open, and whether our quotes are really there                   |
| [docs/weekly-loop.md](docs/weekly-loop.md)                             | How AIs and a person keep it up to date                                     |
| [AGENTS.md](AGENTS.md)                                                 | How to run it, and rules for assistants                                     |

## Running it

```bash
npm ci
npm run check   # types, style, formatting and tests
npm run sources # opens every link and looks for our quotes
npm run build   # writes dist/data/open-futures.json and pages/
```

Node 22 or newer.

## Licences

- **Code:** [MIT](LICENSE).
- **Data and text written for Open Futures:** [CC BY 4.0](LICENSE-DATA). It covers the text
  written here and our rights in how the collection is selected and arranged. It does not
  cover imported figures, quotations or linked works, which keep their own terms.

Run by [Carlos Rosemberg](https://carlosrosemberg.com).
