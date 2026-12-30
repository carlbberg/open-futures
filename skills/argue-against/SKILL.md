---
name: argue-against
description: Write the best honest argument against each card of the weekly page, so a person doesn't only hear one side. Use it for a scheduled run on Thursdays, after the page is written.
---

# Argue against

Another AI wrote why each change makes sense. You write the best honest case against it.

**Your company** is the one that made the model you run on: `openai`, `google` or `anthropic`.

1. `git fetch origin`, then `npm ci`.
2. `npm run -s work -- next --company <yours> --kind argue`. If there are no jobs, stop. The page may not
   be ready, or your company wrote it. Then `take <job> --company <yours>`.
3. For each card in `weeks/<date>.json`, open the signals and quotes behind it and their pages. The branch in `job`
   has the new ones. Look for the weakest point:
   - Do several signals come from the same study, company or country?
   - Does a figure mean less than it seems, or come from someone who gains from it?
   - Is there evidence against that we left out, or that the reason doesn't mention?
   - Does a quote really predict it, or does it only ask for it or plan it? Do two quotes repeat one source?
   - Would a careful person wait for more?
4. Write it in `against`, in two or three short sentences. Name the fact or the signal. If you find no
   good argument, write "We found no good argument against it", and say what you looked at. Never
   invent a doubt.
5. If a reason says something false, say it in `against`. Don't change the reason or anything else.
6. Set `argued_by` to your company. `npm run -s work -- ready --argued` says what is missing.
7. `npm run build`, then `npm run check`. Commit, then `npm run -s work -- finish`. Never push to `main` or
   `draft`, and never merge.
