# What others predict

We collect what others predict, and compare it with facts.

- Look at prediction markets, also those that run on blockchains, then at forecasters, workers, artists and
  local voices. At most two markets in one run.
- Take one only if it is about how people live or work, has a date, and could turn out wrong. Skip elections,
  sports, prices of shares or coins, and bets on harm to a person.
- **Add it as a quote,** in `quotes/<id>.json`. Copy the shape of another quote. `type` is `forecast` when it was worked out
  with a method or by a panel, and `opinion` when someone just expects it, also in a survey.
- **Link it with `expects`** only if the source says that our change will, may or could happen. In `why`, say what is different
  from our title, such as the place or who it is about. If the source says something else, use `context`.
- **These don't predict:** a wish, a `proposal`, a `plan` and an imagined future, called a `scenario`. Add one only if it helps
  to understand a prediction. A bill or a government's plan can also be a signal. Then the summary says that it is
  only a proposal.
- `origin_id` names where the prediction started. Two articles that repeat one forecast have the same one.
- **`by` is the year that this source gives for the change.** Use the year only if the source says that the change in our title could happen by then. For a range of years, write the last one. If it gives none, write
  `null`. Never guess, and never copy the year of our test.
- If it fits nothing that we have, leave `predictions` empty. That is what we look for. One such quote is
  enough for a new prediction, with a person's yes.
- **A market is never evidence.** Its `origin_id` starts with `market-`, its `type` is `forecast`, and a link
  to a prediction is `context`. The quote is the question. The summary gives the price as a chance, with its day.
  Say if people bet play money.
- Never bet, sign in or connect a wallet.
