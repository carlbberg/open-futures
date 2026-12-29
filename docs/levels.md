# How likely is a claim?

A **claim** says what could happen by 2040. It can start anywhere: in reports, or in
someone's imagination. Its level says how much we have found for it so far.
`src/level.ts` does exactly this, and its tests cover every row.

| Level           | What it needs                                                                                                                                                                               |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Speculative** | It says what happens, where, by when, and what would prove it wrong                                                                                                                         |
| **Early signs** | Two independent facts                                                                                                                                                                       |
| **Plausible**   | Three independent facts, at least one of them measured, from at least two places. Someone also searched for evidence against it                                                             |
| **Likely**      | All of that, plus official figures that support it over at least five years, two independent forecasts that agree, and a person's approval. Two claims that contradict can't both be likely |

- **Speculative doesn't mean unlikely.** It often means that nobody has looked enough yet.
- **Only facts count.** A signal is a fact when it happened or was measured: official figures,
  a study, a survey or an event. It is a view when someone expects or wants it: a forecast, a
  plan, an opinion, a proposal or a scenario.
- **A fact counts for a claim** when the change is already happening somewhere, or when
  one of its direct causes is getting stronger. Anything else is context, and isn't counted.
- **Independent** means a different study, dataset or event. Ten articles about one study
  count once.
- **A fact against takes one away.** The claim is then marked as contested, and it can go
  down a level.
- **A view never counts as evidence.** Twenty reports that say the same thing
  don't make it more likely. They may all have read the first one. Forecasts are
  asked for only at the last step, on top of the facts.
- **The price on a prediction market is a view too.** It is only context, also for the last step.
- **Someone checks each signal.** Two AIs from different companies, or a person. That is enough up
  to "plausible". Only a person can approve "likely". See [weekly-loop.md](weekly-loop.md).
- **A level is not a percentage.** Nobody has tested yet how often each level comes true.

## From signals to claims

1. **Signal:** one fact or one view, with its exact words and its link.
2. **Claim:** views that say the same are merged into one claim. Then we look for facts that
   support it or weaken it.
3. **Relationships:** claims that are close but not the same stay apart, with a link.

**Merge two views** when they are about the same change, the same people, the same place and
about the same date, and when the same facts would prove both wrong. If one of these is
different, make a second claim and link them. Each view says why it fits the claim and what is
different.

| Relationship      | Meaning                                    | From the other side |
| ----------------- | ------------------------------------------ | ------------------- |
| **Part of**       | It is one piece of a larger claim          | Includes            |
| **Leads to**      | If it happens, the other gets easier       | Follows from        |
| **Works against** | If it happens, the other gets harder       | Held back by        |
| **Contradicts**   | They can't both be true                    | Contradicts         |
| **Related**       | They touch the same subject in another way | Related             |

A relationship is written once, in either claim. The release shows it in both. It says how
the ideas connect. It isn't evidence, and it never changes a level.
