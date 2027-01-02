---
name: lens-futures-cone
description: Bring the Futures Cone up to date with the records. Rewrite only the futures whose predictions moved, in English and Brazilian Portuguese, and send them to a person. Use it when npm run lenses lists something for futures-cone, or when somebody asks to update this lens.
---

# Update the Futures Cone

The Futures Cone asks: **what could happen at all?** A lighthouse shines over a dark sea, and its light finds things. Each one shows what its future talks about.
The classic cone sorts futures by how probable they look. We have no probabilities, so here **the light is what we have found
facts for.** `lenses/futures-cone/` holds our words, and the build adds the evidence and the place. You propose, and a person
approves.

Read `docs/lenses.md` first. Its rules are above this skill.

You never write down a place. A prediction with at least one fact stands in the light, and one with "no signals yet" at its dim
edge. What we imagined stands in the dark. When a level changes, the page shows the right light at once. The thing itself moves
with the next render.

## 1. See what moved

1. `git fetch origin`, then start a branch `lens/futures-cone-<year>-<month>` from `origin/draft`. Run `npm ci`.
2. `npm run -s lenses -- futures-cone` lists what to read again.
3. If it says "up to date", read the new predictions:
   `git log --since=<written_on> --diff-filter=A --name-only --format= -- predictions`. If none is clearly better than the weakest
   one here, stop and say so.

**Cards.** Each prediction has one title and one summary for all lenses, in `lenses/cards.json`. When `npm run lenses` says
"card", read its signals again and rewrite it there, in both languages. Copy a new title to `short` in every lens that uses it.
Titles are literal. Rule 2 in `docs/lenses.md` says what a card needs.

## 2. Write the new edition

1. Copy the newest `lenses/futures-cone/<year>-<month>.json` to a file for this month. Change `id` and `written_on`, say who you
   are in `added_by`, and set `approved_by` and `approved_on` to `null`. If nobody approved this month's file yet,
   change that one.
2. For each prediction on the list, read it, its signals and its quotes. Then:
   - **The level changed:** it moved by itself. Check only that `because` is still true where it stands now.
   - **It was reworded:** do `short` and `because` still fit?
   - **It was withdrawn:** the build left it out. Put another prediction in its place. It needs a `thing` of its own that
     shows what it talks about. `lit` in `lens.json` lists what was painted. For a new one, add it to `THINGS` in
     `site/art/futures-cone.py` and to `lit`, and render the sea again as `site/art/README.md` says. Without Blender, leave the
     place empty and say so in the pull request.
3. **Change only those passages.** Leave the dark alone, unless something there came into the records. Then it isn't ours
   any more: move it to `predictions`, and imagine a new one.
4. Keep what this drawing holds. `npm run build` stops if something doesn't fit:
   - Six to nine predictions, from different parts of life, each on its own `thing`. Aim for four in the light and four at the edge.
   - Four or five imagined futures. Each stands on its own `thing`: `bed` (a bed adrift on a raft), `whale` (it swims through the
     air), `clock` (a tall clock on a rock), `moon` (moored on the water) or `tree` (full of lanterns).

## 3. Rules for a good text here

- **`because` for a prediction is a reason, not evidence.** It says why somebody could expect it. Never write "we found",
  "studies show" or where it stands: the page says that by itself, from the level. It must stay true if the level changes tomorrow.
- **`because` for an imagined future says what would have to change** for it to stop sounding absurd. For example: "We would have to understand what they tell each other. Then we would have to listen."
- **Imagined text needs an open word** in `says`, in both languages: could, may or some. The build checks it. No number, no year
  and no source, ever.
- **Absurd, not silly.** It should be a wish or a wonder that a 17-year-old retells at dinner. No disaster, no joke about a
  group of people, and nothing that a company already sells.
- **Never call the light likely, or the dark unlikely.** This lens can't survive that mistake. The dark says
  something about us, and nothing about the future.
- **Never say which future is good.** Visitors choose one for themselves, and the page forgets it.
- `short` is the name on the water, at most 46 characters. It may not sound surer than the prediction.
- No sentence is over 18 words. The Portuguese is written, not translated.
- `titles` has a Portuguese title for each checked signal or quote that shows. The build leaves
  `pt-BR` at `null` under `evidence.shown` in `dist/data/lenses/futures-cone.json` where one is missing.

## 4. Argue against it

Read the new edition as somebody who wants it to fail. Does a name promise more than its prediction? Is an imagined future in
fact in the records, or in the news? Search `predictions/` for it. If the company that made your model wrote the edition, it still
needs a reader from another company. Say in the pull request that this is missing.

## 5. Send it

1. `npm run -s lenses -- --seen futures-cone` notes how the predictions stand now. Do this last, after you read them.
2. `npx prettier --write lenses`, `npm run build`, `npm run check`, then `npm --prefix site ci` and
   `npm --prefix site run check`.
3. `npm --prefix site run dev`, and open `/futures-cone/#<id>` for each changed future, at a phone's size, in both languages.
4. Commit the edition and `pages/`. Open a pull request into `draft` that lists each change with its reason, and what
   speaks against it. Never fill in `approved_by`, never push to `main` or `draft`, and never merge.
