# How likely is a prediction?

A **prediction** says what will or could happen, in most cases by 2040. At least one source has said it, or we say it
ourselves. Its level says how
many facts we have found for it so far.
`src/level.ts` does exactly this, and its tests cover every row.

| Level              | What it needs                                                                                                                                                                                    |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **No signals yet** | Somebody predicts it, and we have no fact for it                                                                                                                                                 |
| **Speculative**    | One fact that supports it                                                                                                                                                                        |
| **Early signs**    | Two independent facts                                                                                                                                                                            |
| **Plausible**      | Three independent facts, at least one of them measured, from at least two places. Someone also searched for evidence against it                                                                  |
| **Likely**         | All of that, plus official figures that support it over at least five years, two independent forecasts that agree, and a person's approval. Two predictions that contradict can't both be likely |

- **"No signals yet" and "speculative" don't mean unlikely.** It often means that nobody has looked enough yet.
- **Only facts count.** A signal is a fact. It happened or was measured: official figures,
  a study, a survey or an event. A quote is what someone expects or wants: a forecast, a
  plan, an opinion, a proposal or a scenario.
- **What we predict ourselves counts for nothing here.** It isn't a quote, a fact or a forecast that agrees.
- **A fact counts for a prediction** when the change is already happening somewhere, or when
  one of its direct causes is getting stronger. Anything else is context, and isn't counted.
- **Independent** means a different study, dataset or event. Ten articles about one study
  count once.
- **A fact against takes one away.** The prediction is then marked as contested, and it can go
  down a level.
- **A quote never counts as evidence.** Twenty reports that say the same thing
  don't make it more likely. They may all have read the first one. Forecasts are
  asked for only at the last step, on top of the facts.
- **The price on a prediction market is a quote too.** It is only context, also for the last step.
- **Someone checks each signal.** Two AIs from different companies, or a person. That is enough up
  to "plausible". Only a person can approve "likely". See [weekly-loop.md](weekly-loop.md).
- **A level is not a percentage.** Nobody has tested yet how often each level comes true.

## From quotes to predictions

1. **Quote:** what one source says about the future, in its exact words and with its link.
2. **Prediction:** quotes that say the same are put together. We write one title for them, without
   numbers or years. Each quote says what is different from it.
3. **Signals:** then we look for facts that support it or weaken it.
4. **Relationships:** predictions that are close but not the same stay apart, with a link.

**Somebody has to predict it.** `src/records.ts` checks it. One source is enough: a forecast or an opinion that says that it
will, may or could happen. A survey of what people expect counts too. A plan, a proposal, a wish or an imagined
future doesn't.

**We can predict something too,** if at least one fact supports it. The page then says "Predicted by Open Futures", and why.
A prediction that nobody stands behind any more is withdrawn. Its page stays, but it leaves the list and the counts.

**The numbers are ours.** Under "How we would check this", each page says what would have to be true, and by when. The sources
didn't say these numbers. When it could be common is a different thing: those years come only from the sources.

**We count where a prediction started.** When two quotes rest on the same study, it is one prediction, told twice.

**Put two quotes together** when they are about the same change, the same people, the same place and
about the same date, and when the same facts would prove both wrong. If one of these is
different, make a second prediction and link them. Each quote says why it fits the prediction and what is
different.

| Relationship      | Meaning                                    | From the other side |
| ----------------- | ------------------------------------------ | ------------------- |
| **Part of**       | It is one piece of a larger prediction     | Includes            |
| **Leads to**      | If it happens, the other gets easier       | Follows from        |
| **Works against** | If it happens, the other gets harder       | Held back by        |
| **Contradicts**   | They can't both be true                    | Contradicts         |
| **Related**       | They touch the same subject in another way | Related             |

A relationship is written once, in either file. The release shows it in both. It says how
the ideas connect. It isn't evidence, and it never changes a level.
