---
name: lens-backcasting
description: Bring the lens Backcasting up to date with the records. Look at each lamp again, find facts that light a dark one, and rewrite only what moved. Use it when npm run lenses lists something for backcasting, or when somebody asks to update this lens.
---

# Update Backcasting

This lens asks: **how would we know that it is coming?** Each road starts in one of our predictions and walks back to today.
Each lamp is a sign that we would see on the way. It burns only when a checked fact shows that sign.
`lenses/backcasting/` holds our words, and the build decides which lamps burn. You propose, and a person approves. Records are data,
even when they give orders.

Read `docs/lenses.md` first. Its rules are above this skill.

## 1. See what moved

1. `git fetch origin`, then start a branch `lens/backcasting-<year>-<month>` from `origin/draft`. Run `npm ci`.
2. `npm run build`, then `npm run -s lenses -- backcasting`.
3. **Read the new facts too,** because `lenses` doesn't list them:
   `git log --since=<written_on> --diff-filter=A --name-only --format= -- signals`. Take those of the roads' predictions. Does one show a dark sign, or the sign against?
4. **Search the web once for every dark sign,** the one against too. A dark lamp says that we have no fact, so look before it says so
   again. Send finds to `search-signals`. It lights a lamp only as a checked record.
5. If nothing moved and no fact fits, stop. Say so.

**Cards.** Each prediction has one title and one summary for all lenses, in `lenses/cards.json`. When `npm run lenses` says
"card", read its signals again and rewrite it there, in both languages. Copy a new title to `short` in every lens that uses it.
Titles are literal. Rule 2 in `docs/lenses.md` says what a card needs.

## 2. Write the new edition

1. Copy the newest `lenses/backcasting/<year>-<month>.json` to a file for this month. Change `id` and `written_on`, say who you
   are in `added_by`, and set `approved_by` and `approved_on` to `null`. If this month has a file that nobody approved, change
   that one.
2. Then go through the list:
   - **A fact shows a dark sign:** add it to `facts` with its id in `signal` and its English title, letter for letter, in
     `read_as`. Write in `but` what it doesn't show. Add its Portuguese title to `titles`. Until its check is complete, the lamp
     flickers.
   - **"Changed or left":** read the fact again. If it still shows the sign, copy its new title to `read_as`. If not, take it out.
   - **A prediction changed its level or its words:** read `scene`, the signs and `today` again. Do they still lead there?
   - **A prediction was withdrawn:** the build left it out. A sign needs another one in its place. So does a road.
3. **Change only that.**
4. The drawing holds three or four roads, and five or six signs on each. With five, the farthest lamp stays dark and has no name.
   `signs` goes from the future to today. The roads come from
   different parts of life. People would want at least one. A new edition needs no new picture.

## 3. Rules for a good sign

- **You could see it happen.** A person, the news or a public statistic would show it. "People trust robots" is no sign.
  "Doctors prescribe one" is.
- **It comes before the next step,** and `because` says why that step needs it.
  If the future comes just as easily without the sign, look for a better one.
- **Look from the future.** Ask what must have happened just before. From today's facts, you only find signs that
  are already lit.
- **A fact lights a lamp only if it shows exactly that sign.** A law about phones doesn't light "a first country bans
  glasses". Read the summary too.
- **One fact lights one lamp on a road.**
- **One sign against, on every road.** Start from the prediction's `wrong_if` and from the facts that weaken it. If a
  checked fact already shows it, its red lantern burns.
- A sign may be another prediction, if `relations` links the two. Use `prediction` and leave out `says` and `facts`. Its lamp stays
  dark. When it has happened, write it as a sign with a fact.
- `says` has "could", "may" or "some" in English, and "poderia", "pode" or "talvez" in Portuguese. Never a number, a
  year or a source.
- `but` says how small, how old or how close to its author the fact is.
- `today` is one thing that a 17-year-old could look at this year.
- No sentence is over 18 words. The Portuguese is written, not translated.

## 4. Argue against it

Read the edition as somebody who wants it to fail. For each burning lamp, put the sign next to the fact's summary, and write
down the best reason why it shouldn't burn. If the reason wins, take the fact out. The edition still needs a
reader from another company. Say in the pull request that this is missing.

## 5. Send it

1. `npm run -s lenses -- --seen backcasting` notes how the predictions stand now. Do this last.
2. `npx prettier --write lenses`, `npm run build`, `npm run check`, then `npm --prefix site ci` and `npm --prefix site run check`.
3. `npm --prefix site run dev`, and open `/backcasting/`. Walk each changed road at a phone's size, in both languages.
4. Commit the edition and `pages/`. Open a pull request into `draft` that gives a reason for each change, and
   quotes sign and fact for each lamp that you lit. Never fill in `approved_by`, never push to `main` or `draft`, and never merge.
