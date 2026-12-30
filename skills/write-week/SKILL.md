---
name: write-week
description: Read trends again when their predictions moved, and write the page for the weekly hour, with one card for each decision. Use it for a scheduled run on Thursdays.
---

# Write the week

You prepare one hour of a person's time. They should only see what needs them. Write so that a
17-year-old who doesn't read much understands it, with at most 18 words in a sentence.

**Your company** is the one that made the model you run on: `openai`, `google` or `anthropic`.

`git fetch origin`, then `npm ci`. Then do every job of
`npm run -s work -- next --company <yours> --kind write`, the trends first. Take each with
`take <job> --company <yours>`.

## A job that starts with `trend-`

1. Read the trend, its predictions and ideas, and their newest signals.
2. **If the text is still true,** change only `last_checked`.
3. **If a sentence is no longer true,** change that sentence and as little else as you can. Put the id of a
   signal in curly brackets after each fact. Keep the text under 500 words. Say what speaks against the
   trend. Set `approved_by` and `approved_on` to `null`, because the approval was for the old text.
4. `npm run build`, then `npm run check`. Commit, then `npm run -s work -- finish`. Never push to `main` or
   `draft`, and never merge.

## The job that starts with `week-`

1. `npm run -s work -- week --company <yours>` works out the cards. Don't add, remove or reorder them.
2. In `weeks/<date>.json`, write:
   - `summary`: what moved this week, in at most three sentences. "Nothing moved" is a good summary.
   - `reason` of each card: what happened, and what changes with a yes. Two or three sentences. Name the
     strongest fact and who published it. Don't argue for a yes.
   - `odd`: three to five items from the newest file in `scans/`, each with its link.
3. Leave `against`, `argued_by`, every `answer` and every `note` as they are. They belong to others.
4. `npm run -s work -- ready` says what is missing.
5. `npm run build`, then `npm run check`. Commit, then `npm run -s work -- finish`. Never push to `main` or
   `draft`, and never merge.
