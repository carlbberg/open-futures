# Open Futures

Open signals about how life and work could change. **Nothing to do with trading.**

> **Early draft.** The first 12 claims and 23 signals are here, collected by an AI
> assistant. **No person has checked them yet**, so don't quote them. We aren't taking
> contributions yet.

A **signal** is one dated thing that happened or was published. A **claim** is one
statement about today that could turn out to be wrong. Each signal says which claim it
supports or weakens, and links to where it came from. Anyone will be able to read the
collection, reuse it, add to it or argue with it.

What makes it different, if it works:

- **A claim can lose.** Each one says what would prove it wrong, and shows its best
  counter-evidence.
- **Popularity does not count.** Ten articles about one study count once.
- **Facts and interpretation live apart.** What happened goes in one place, what it might
  mean for the future in another.
- **It does not predict anything.** There is no score for any future.

## Where things are

| File                                               | What it is                                                 |
| -------------------------------------------------- | ---------------------------------------------------------- |
| [docs/open-data.md](docs/open-data.md)             | How it works: records, rules for evidence, licences, risks |
| [docs/roadmap.md](docs/roadmap.md)                 | The steps to a first release, with checks                  |
| [docs/first-look.md](docs/first-look.md)           | What the first records say, and what is still missing      |
| [docs/evidence-rule.md](docs/evidence-rule.md)     | How a claim gets its answer, in plain words                |
| `claims/`, `signals/`, `sources/`, `measurements/` | The records, one small file each                           |
| [AGENTS.md](AGENTS.md)                             | How to run it, and rules for assistants                    |

## Running it

```bash
npm ci
npm run check   # types, style, formatting and tests
npm run build   # writes dist/data/open-futures.json
```

Node 22 or newer.

## Licences

- **Code:** [MIT](LICENSE).
- **Data and text written for Open Futures:** [CC BY 4.0](LICENSE-DATA). It covers the text
  written here and our rights in how the collection is selected and arranged. It does not
  cover imported figures, quotations or linked works, which keep their own terms.

Run by [Carlos Rosemberg](https://carlosrosemberg.com).
