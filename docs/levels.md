# How likely is a claim?

A **claim** says what could happen by 2040. It can start anywhere: in reports, or in
someone's imagination. Its level says how much we have found for it so far.
`src/level.ts` does exactly this, and its tests cover every row.

| Level           | What it needs                                                                                                                                                                    |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Speculative** | It says what happens, where, by when, and what would prove it wrong                                                                                                              |
| **Early signs** | Two independent signals                                                                                                                                                          |
| **Plausible**   | Three independent signals, at least one of them measured, from at least two places. Someone also searched for evidence against it                                                |
| **Likely**      | All of that, plus a measured trend with at least medium evidence, two independent forecasts that agree, and a person's approval. Two claims that contradict can't both be likely |

- **Speculative doesn't mean unlikely.** It often means that nobody has looked enough yet.
- **A signal counts for a claim** when the change is already happening somewhere, or when
  one of its direct causes is getting stronger. Anything else is context, and isn't counted.
- **Independent** means a different study, dataset or event. Ten articles about one study
  count once.
- **A signal against takes one away.** The claim is then marked as contested, and it can go
  down a level.
- **What sources predict never counts as a signal.** Twenty reports that say the same thing
  don't make it more likely. They may all have read the first one.
- **A level is not a percentage.** Nobody has tested yet how often each level comes true.

## From sources to claims

1. **Statement:** one thing that one source says about the future, with its exact words, its
   link and what kind it is. A forecast has a method. A plan is a law or a schedule. An
   opinion, a proposal and a scenario are what they say.
2. **Claim:** statements that say the same are merged into one claim, and it keeps the link
   to each of them.
3. **Relationships:** claims that are close but not the same stay apart, with a link.

**Merge two statements** when they are about the same change, the same people, the same
place and about the same date, and when the same facts would prove both wrong. If one of
these is different, make a second claim and link them. Each statement says why it was
merged and what is different.

| Relationship      | Meaning                                    | From the other side |
| ----------------- | ------------------------------------------ | ------------------- |
| **Part of**       | It is one piece of a larger claim          | Includes            |
| **Leads to**      | If it happens, the other gets easier       | Follows from        |
| **Works against** | If it happens, the other gets harder       | Held back by        |
| **Contradicts**   | They can't both be true                    | Contradicts         |
| **Related**       | They touch the same subject in another way | Related             |

A relationship is written once, in either claim. The release shows it in both. It says how
the ideas connect. It isn't evidence, and it never changes a level.
