# The evidence rule

How a trend gets its answer. `src/strength.ts` does exactly this, and its tests cover every
row. A change to the rule is announced and applied to every trend at once.

A **trend** is a statement about today. What could happen by 2040 is a **claim**, and it
follows another rule: [levels.md](levels.md).

## What counts

| Counts                                                                   | Shown, but never counted                           |
| ------------------------------------------------------------------------ | -------------------------------------------------- |
| Official series, studies and surveys that measure the trend **directly** | Events, opinions, forecasts, and anything indirect |

Two items count as two only if they rest on **different** studies or datasets.

## Direction

| Evidence that counts | Direction            |
| -------------------- | -------------------- |
| None                 | Not enough evidence  |
| Only for             | Supported            |
| Only against         | Against              |
| For and against      | Mixed, and contested |

## Strength

Each side gets its own strength, and the trend shows the stronger one.

| Evidence on that side                                                                   | Strength |
| --------------------------------------------------------------------------------------- | -------- |
| One original                                                                            | Weak     |
| Two originals, or one official series that measures the whole trend                     | Medium   |
| Three originals with two kinds of method, or that official series plus another original | Strong   |

- **About the whole world:** strong also needs at least two world regions and two income
  groups. Otherwise it stops at medium.
- **Stale:** nobody has looked for six months, or every item that counts is older than its
  usual update plus one year.

"Supported, weak" means that one good source agrees. It doesn't mean "true".
