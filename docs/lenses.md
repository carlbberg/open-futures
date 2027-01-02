# Lenses: from evidence to something people want to explore

Open Futures collects predictions and tests them against facts. That is useful, and hard to love. A **lens** is a second
layer on top. It takes one method from strategic foresight and turns the same records into one question about the future,
in words and pictures that need no training.

A visitor should leave a little more fascinated by what may lie ahead, and still know what is a fact and what is not.

## One question for each lens

| Order | Method                      | Question                                | The world you enter                              | State |
| ----- | --------------------------- | --------------------------------------- | ------------------------------------------------ | ----- |
| 1     | **Futures Wheel**           | If this happens, what comes next?       | A garden pool, with ink on the water             | Draft |
| 2     | **Four futures** (the game) | Which kinds of future are there?        | Four doors                                       | Open  |
| 3     | **Futures Cone**            | What could happen at all?               | A lighthouse that finds things on a sea at night | Draft |
| 4     | **Backcasting**             | How would we know that it is coming?    | Lamps on a spring road, from a future to today   | Draft |
| 5     | **Futures Triangle**        | What pushes, what pulls, what holds on? | Three ropes that meet in one ring                | Draft |
| 6     | **Three Horizons**          | What is ending, and what is being born? | A valley that changes with the years             | Draft |
| 7     | **Causal Layered Analysis** | What lies underneath?                   | A dive, from the headlines to the one sea floor  | Draft |

A draft works and was reviewed by AIs that didn't build it. Carlos hasn't approved its texts yet.

- **Each lens is a world of its own.** They don't share a style. They share the evidence, the words for it and these rules.
- **The question comes first.** If two lenses answer the same question, one of them goes.
- **Left out:** a radar of topics, because it sorts and answers nothing. A chart of impact and uncertainty, because we have no
  measure of impact. Two axes with four scenarios, because the four futures already do that.
- Before a lens is built, someone opens the source for who made the method, and `lens.json` gets that link. Where we changed
  the method, the lens says so.

## Two layers that don't know each other

```
lenses/<method>/lens.json      the question, who made the method, and its limits
lenses/cards.json              for each prediction, one title and one summary that every lens uses, with its signals
lenses/<method>/2026-12.json   one edition: what we read into the predictions, in two languages
schema/lenses/<method>.json    the rules that every edition must meet
pages/lenses/<method>.md       the same edition as a page to read. The build writes it
dist/data/lenses/<method>.json the edition joined with today's evidence. The build writes it
site/<method>/                 the drawing. It reads only the file above
site/index.html, site/home/    the index: all lenses, each one a glass in the fog
site/shared/                   what the drawings share: the words for evidence, and a viewer for pictures with depth
site/art/<method>.py           how the pictures of this world were made. See site/art/README.md
src/methods/<method>.ts        what this method adds to the rules, and how its page reads
skills/lens-<method>/          how an AI brings this lens up to date
```

- **The analysis** holds our words, and the ids of the predictions they start from. It never copies a level or a count.
- **The build** joins the newest edition with the records of that day. So a level or a newly checked fact shows up in the
  drawing without anybody touching either one.
- **The drawing** takes any number of steps that the limits in `lens.json` allow. It changes only when the format changes, and
  then `LENS_FORMAT` in `src/lens.ts` goes up.
- **The index** takes the word lens as it is. The future is fog, and each glass shows a world in it. A new lens
  gets its entry in `site/home/lenses.ts` and its picture in `site/<method>/glass.webp`. A test fails if one is missing. The
  pictures in the index hold no evidence.
- **The lenses count nobody.** They only tell the page around them what somebody did, and never what somebody chose. A site that
  hosts them can listen. See [counting.md](counting.md).
- A withdrawn prediction leaves the drawing in the next build, with the steps that rested on it.

## Rules

1. **Our words are marked as ours,** every time. A solid line is a prediction from the records. A broken line is our own
   words, or something that we imagined. A card shows the line with one or two words, and a screen
   reader hears the whole sentence. The guide says what the lines mean.
2. **A card has a title, one description and one link to the signals,** and nothing else. The level, the counts and what waits
   for a check stand in the text view and on the page behind the link.
   - **The title is literal.** Somebody who reads only the title knows what would happen. No metaphors, no riddles and no "it".
   - **The description explains:** what would change, who expects it, and what the signals show so far, also against it. It
     has three to five sentences, for somebody who doesn't know the project.
   - A prediction has the same title and description in every lens. They stand in `lenses/cards.json`, with the signals that
     they rest on. They may use a signal that still waits for its check, because the link shows what was checked.
     `npm run lenses` says when a signal is gone, or when a number isn't in any of them.
   - We say **signal** and not "fact". The guide explains the word.
   - A lamp, a seed or a strand that shows one signal by itself still needs a checked one.
   - **The ways out stand in the corner of the card,** as icons: close, back, up. Close is always the last one, at the top right,
     and it stays there while the words scroll. The buttons below the words are for what somebody can do next.
     If the next thing is one level up, the button has the arrow back and says where it leads: "Back to all drops".
     `site/shared/ways.ts` makes the top of every card. A lens sets `--ways-top` and `--ways-behind` for it.
   - **Every button below the words has a drawing,** from `button()` in `site/shared/options.ts`. Lists of names to pick from
     don't need one.
   - **A link that leaves the lens shows it:** the mark of GitHub if it leads there, and the arrow out of a box. `leave()` in
     `site/shared/evidence.ts` makes it.
3. **No percentages and no scores of our own.** A level is about evidence. It isn't a chance. A card may give a percentage that
   a signal reports.
4. **No year as if a source had said it.**
5. **It says "draft"** until Carlos has read the edition and `approved_by` holds his name. Nobody else fills that in. The word stands
   in the header and on the picture that people keep. That AI helped is said once, in the guide: neither
   "an AI wrote it" nor silence would be fair.
6. **English and Portuguese from the start,** written for a 17-year-old.
7. **Everybody can get in.** Each drawing works with a keyboard and on a phone, stays still for people who ask for less
   motion, and has all of its content as text.
8. **No page opens empty.** A soft, very small picture of the place stands in the page itself, with a line that shows how much has
   come. A drawing calls `arrived()` from `site/shared/arrive.ts` when it is on the page. If the place looks different or has
   other pictures, build the site and run `node site/art/first.mjs <lens>`.
9. **The future is open, and it may not look grim.** Pictures shape what people expect. So a world is bright, or at least neutral,
   and as beautiful as we can make it. The lighthouse is the one place at night, because its light has to find something.
   The words follow the same rule, in both directions: [no doom and no hype](tone.md).
10. **What somebody sees is what the text talks about.** A thing in a picture belongs to its words: an office desk for the jobs, a
    birthday cake with many candles for the longer lives. Nothing stands there only because it looks good at sea.
11. **A lens opens with its question and one short line.** Everything else that explains it is one touch away, in "How to read":
    three steps, what each mark means, and the method for those who want more. `site/shared/guide.ts` makes it for every lens,
    in the same place. Nothing that somebody needs to know goes into small print on the picture.
12. **Nothing may look broken.** A lamp that stays dark because we have no signal says so, next to the lamp.

## Once a month

This is the plan. Nothing runs it yet: who runs it, and how often, isn't decided. Each lens has a skill with the exact steps,
`skills/lens-<method>/SKILL.md`. The skills name no AI, so any of them can do it.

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

1. Carlos reads the six drafts and approves them, or not.
2. Five people who don't work with foresight try the lenses, without help. Afterwards, each one says what they remember, and
   which parts were facts. If they mix up the two, the drawing changes.
3. Somebody decides who runs the skills, and how often.
4. `carlosrosemberg.com/open-futures/` follows by itself. The portfolio repository builds the lenses from `main` once a day, and
   every two hours on Friday afternoon. If something changed, it goes live when the checks pass. So a yes to publishing counts for the
   site too, and what is only in `draft` never shows there. A change to how the lenses look or work doesn't have to wait for that. It has
   its own way into `main`, see [the weekly loop](weekly-loop.md#structure-doesnt-wait-for-the-week).
