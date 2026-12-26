# Open Futures

Open signals about how life and work could change. **Nothing to do with trading.**

> **Early draft.** There is no data here yet, and we aren't taking contributions yet.
> The plan is public so that you can see where it is going.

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

| File                                   | What it is                                                 |
| -------------------------------------- | ---------------------------------------------------------- |
| [docs/open-data.md](docs/open-data.md) | How it works: records, rules for evidence, licences, risks |
| [docs/roadmap.md](docs/roadmap.md)     | The steps to a first release, with checks                  |
| [AGENTS.md](AGENTS.md)                 | How to run it, and rules for assistants                    |

## Running it

```bash
npm ci
npm run check   # types, style, formatting and tests
npm run build
```

Node 22 or newer.

## Licences

- **Code:** [MIT](LICENSE).
- **Data and text written for Open Futures:** [CC BY 4.0](LICENSE-DATA). It covers the text
  written here and our rights in how the collection is selected and arranged. It does not
  cover imported figures, quotations or linked works, which keep their own terms.

Run by [Carlos Rosemberg](https://carlosrosemberg.com).
