# Lenses: from evidence to something people want to explore

Open Futures collects predictions and tests them against facts. That is useful, and hard to love. A **lens** is a second
layer on top. It takes one method from strategic foresight and turns the same records into one question about the future,
in words and pictures that need no training.

A visitor should leave a little more fascinated by what may lie ahead, and still know what is a fact and what is not.

## One question for each lens

| Order | Method                        | Question                                | The world you enter                     | State     |
| ----- | ----------------------------- | --------------------------------------- | --------------------------------------- | --------- |
| 1     | **Futures Wheel**             | If this happens, what comes next?       | Drops of ink on water                   | First try |
| 2     | **Four futures** (the game)   | Which kinds of future are there?        | Four doors                              | Exists    |
| 3     | **Futures Cone**              | What could happen at all?               | A light in the dark, and what it misses | Idea      |
| 4     | **Backcasting and signposts** | How would we know that it is coming?    | Lamps on a road, lit from 2040 back     | Idea      |
| 5     | **Futures Triangle**          | What pushes, what pulls, what holds on? | A rope with three ends                  | Idea      |
| 6     | **Three Horizons**            | What is ending, and what is being born? | A landscape that you drag through time  | Idea      |
| 7     | **Causal Layered Analysis**   | What lies underneath?                   | A dive                                  | Idea      |

- **Each lens is a world of its own.** They don't share a style. They share the evidence, the words for it and these rules.
- **The question comes first.** If two lenses answer the same question, one of them goes.
- **Left out:** a radar of topics, because it sorts and answers nothing. A chart of impact and uncertainty, because we have no
  measure of impact. Two axes with four scenarios, because the four futures already do that.
- Before a lens is built, someone opens the source for who made the method, and `lens.json` gets that link. So far only the
  Futures Wheel has it.

## Two layers that don't know each other

```
lenses/<method>/lens.json      the question, who made the method, and its limits
lenses/<method>/2026-12.json   one edition: what we read into the predictions, in two languages
schema/lenses/<method>.json    the rules that every edition must meet
pages/lenses/<method>.md       the same edition as a page to read. The build writes it
dist/data/lenses/<method>.json the edition joined with today's evidence. The build writes it
site/<method>/                 the drawing. It reads only the file above
site/index.html, site/home/    the index: all lenses, each one a glass in the fog
```

- **The analysis** holds our words, and the ids of the predictions they start from. It never copies a level or a count.
- **The build** joins the newest edition with the records of that day. So a level or a newly checked fact shows up in the
  drawing without anybody touching either one.
- **The drawing** takes any number of steps that the limits in `lens.json` allow. It changes only when the format changes, and
  then `LENS_FORMAT` in `src/lens.ts` goes up.
- **The index** takes the word lens as it is. The future is fog, and each glass shows a world in it. A lens that isn't built
  says so, and shows a first sketch. When a lens opens, it gets an `href` in `site/home/lenses.ts`. A test fails if one is
  missing. The pictures in the index are drawn and hold no evidence.
- A withdrawn prediction leaves the drawing in the next build, with the steps that rested on it.

## Rules

1. **Our words are marked as ours,** every time. A solid edge is a prediction from the records. A broken edge is something
   that we imagined.
2. **Only checked facts are shown:** those that two AIs from different companies or a person have checked. The rest is counted
   as waiting, with a link. The level of a prediction counts them all, and the drawing says so.
3. **No percentages and no scores.** A level is about evidence. It isn't a chance.
4. **No year as if a source had said it.**
5. **It says "draft"** until Carlos has read the edition and `approved_by` holds his name. Nobody else fills that in. The word stands
   in the header and on the picture that people keep. That AI helped is a footnote, next to the rounds of review: neither
   "an AI wrote it" nor silence would be fair.
6. **English and Portuguese from the start,** written for a 17-year-old.
7. **Everybody can get in.** Each drawing works with a keyboard and on a phone, stays still for people who ask for less
   motion, and has all of its content as text.

## Once a month

This is the plan. Nothing runs it yet.

1. `npm run lenses` lists what moved since the edition was written: a level that changed, a prediction that was reworded or
   withdrawn.
2. An AI writes a new edition, `lenses/<method>/<year>-<month>.json`, and changes only the passages on that list. If nothing
   moved, there is no new edition.
3. An AI from another company argues against it: which step doesn't follow, and what is missing.
   It also checks every sentence against the records: nothing may sound surer than its prediction, and nothing that we made up
   may read as a record.
4. `npm run -s lenses -- --seen <method>` notes how the predictions stand, and `npx prettier --write lenses` tidies the file.
5. Carlos reads the changes and approves them, or not.

## Looking at it

```bash
npm ci
npm --prefix site ci
npm run build                # writes the data that the drawings read
npm --prefix site run dev    # then open / or /futures-wheel/
npm run site                 # the finished pages, in site/dist
```

`site/dist` is plain files. It can stand on any web server, in any folder.

## What comes next

1. Five people who don't work with foresight try the Futures Wheel, without help. Afterwards, each one says what they remember,
   and which parts were facts. If they mix up the two, the drawing changes before anything else is built.
2. Carlos reads and approves the first edition.
3. A copy of `site/dist` goes to `carlosrosemberg.com/open-futures/`, through a pull request there each time an edition is
   approved.
4. The other lenses, one at a time, in the order above.
