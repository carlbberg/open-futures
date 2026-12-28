# Open Futures

Open signals about how life and work could change. **Nothing to do with trading.**

> **Early draft.** The first 79 claims, 40 statements, 12 trends and 124 signals are here,
> collected by an AI assistant. **No person has checked them yet**, so don't quote them. We aren't taking
> contributions yet.

![A subway map with one route branching into several possible futures.](docs/images/open-futures.webp)

**[Read all the claims](pages/README.md)**, one page each, with what points towards it and against it.

| Record        | What it is                                                        |
| ------------- | ----------------------------------------------------------------- |
| **Claim**     | One thing that could happen by 2040, and could turn out wrong     |
| **Statement** | What one source says about the future, in its own words           |
| **Signal**    | One dated thing that already happened or was measured             |
| **Trend**     | One statement about today that figures can support or prove wrong |

Statements that say the same are merged into one claim. Claims are linked to each other:
one can be part of another, lead to it, work against it or contradict it. Each signal says
which claims it supports or weakens. Anyone will be able to read the collection, reuse it,
add to it or argue with it.

What makes it different, if it works:

- **A claim can lose.** Each one says what would prove it wrong, and shows its best
  counter-evidence.
- **Popularity does not count.** Ten articles about one study count once.
- **Facts and interpretation live apart.** What happened goes in one place, what it might
  mean for the future in another.
- **Repeating is not proof.** A claim goes from speculative to likely only through things
  that already happened, never through how many people predict it.
- **No single future wins.** Each claim has a level. No whole future has a score.

## Where things are

| File                                                                         | What it is                                                 |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------- |
| [docs/open-data.md](docs/open-data.md)                                       | How it works: records, rules for evidence, licences, risks |
| [docs/roadmap.md](docs/roadmap.md)                                           | The steps to a first release, with checks                  |
| [docs/first-look.md](docs/first-look.md)                                     | What the first records say, and what is still missing      |
| [docs/evidence-rule.md](docs/evidence-rule.md)                               | How a trend gets its answer, in plain words                |
| [docs/levels.md](docs/levels.md)                                             | From sources to claims, and from speculative to likely     |
| `claims/`, `statements/`, `signals/`, `trends/`, `sources/`, `measurements/` | The records, one small file each                           |
| `pages/`                                                                     | The same records as pages to read. The build writes them   |
| [docs/source-check.md](docs/source-check.md)                                 | Which links open, and whether our quotes are really there  |
| [AGENTS.md](AGENTS.md)                                                       | How to run it, and rules for assistants                    |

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
