# Roadmap and checklist

What has to happen, in order, before the first public release. The reasons are in
[open-data.md](open-data.md). Names such as P15 or K1, where they appear, belong to a separate project that
will use this data. Nothing here waits for it.

Until 2026-12-30, predictions were called claims. Older notes still use that word.

| Mark        | Meaning                                                                                                                                                                              |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Carlos**  | Only Carlos can do it, or an assistant he asks to                                                                                                                                    |
| **Check**   | Carlos has the last word, but the work does not wait. An assistant that did not write it reviews it now, and it is noted in the pull request. After P15, he confirms before the tick |
| **Network** | Needs access to the original sites. No access, no tick                                                                                                                               |
| **Gate**    | Stop. Only Carlos ticks it, and "if not" says what happens next                                                                                                                      |

## S. Setup

- [ ] **S2. Create `carlbberg/open-futures`, public.** Carlos.
  - Needs: nothing
  - Done when: the empty repository exists, with issues switched off for now.
- [x] **S3. Give Open Futures its first files.** README, both licences, `open-data.md`, its
      part of this checklist (S2 to S4 and D) and a `draft` branch. A separate project keeps a
      link.
  - Needs: S2
  - Done when: nothing in it needs a private document to make sense, nothing private was
    copied, and the README starts by saying it has nothing to do with trading and is an
    early draft not accepting contributions yet.
- [ ] **S4. Open Futures: empty project that runs.**
  - Note: passes in GitHub Actions. Nobody has tried it on a laptop yet.
  - Needs: S3
  - Done when: a fresh copy passes `npm ci && npm run check && npm run build`, on a
    laptop and in GitHub Actions.
  - For assistants: Node 22, strict TypeScript, npm lockfile, Vitest, Ajv, Prettier,
    ESLint. Write commands and stack into `AGENTS.md`.

## D. Open Futures

### Skeleton

- [ ] **D1. Licence pass.** Check. Network. Open the licence page of every source in
      `open-data.md`.
  - Needs: S3
  - Done when: `docs/licences.md` has the exact wording, version, credit line, link and
    date for each, and marks it store, cite or link.
- [ ] **D2. Three records by hand.** Check. One source, one signal, one prediction with its quote.
  - Note: written on 2026-12-26, with more than three. Nobody has read them yet.
  - Needs: S3
  - Done when: someone who has not read `open-data.md` can explain all three.
  - For assistants: fields are in `open-data.md`. Paths are `sources/<id>.json`,
    `signals/2026/<id>.json`, `quotes/<id>.json`, `predictions/<id>.json`.
- [x] **D3. Record format and checks.**
  - Note: the separate job that warns about dead links is still missing.
  - Needs: S4, D2
  - Done when: `npm run check` accepts the three records and rejects one bad example
    per rule.
  - For assistants: JSON Schema 2020-12. Reject quotes over 25 words, links that are
    not `https`, repeated ids or links (ignore case in the host, tracking codes and
    final slash), and a view filed as evidence. Dead links warn in a separate job, never fail.
- [ ] **D4. Evidence rule.** Check. First as a table in plain words, then as code.
  - Note: both exist, with tests. A second reader still has to review the table.
  - Needs: D3
  - Done when: the table is in plain words, it covers every combination, and tests
    include ten articles on one study, events only, forecasts only, one official
    series, evidence against, and mixed.
  - For assistants: one pure function in `src/level.ts`.
- [ ] **D5. Front door.** Check. A better README, code of conduct, security policy, and a
      contact address that is not personal.
  - Needs: S3
  - Done when: a newcomer can say what it is, who runs it and how to report a problem.
- [ ] **D6. Safe automatic checks.**
  - Needs: D3
  - Done when: a proposal from an outside account is checked and can reach no secret.
  - For assistants: `pull_request` only, `contents: read`, `persist-credentials: false`,
    `npm ci --ignore-scripts`, actions pinned to full commit hashes, `zizmor` and
    `actionlint` pass. Never `pull_request_target`.
- [ ] **D7. Protect it.** Carlos. Issues stay off.
  - Needs: D5, D6
  - Done when: a direct push to `main` and a failing proposal are both refused, and
    outside contributors need approval before checks run.
- [ ] **D8. The file the game will read.** Its format, a version number and a small
      sample.
  - Note: the file and the rule for breaking changes exist. Its own check is missing.
  - Needs: D3
  - Done when: the sample passes its own check, and the rule for breaking changes is
    written down.
- [ ] **D9. Contribution guide and forms.** Signal, challenge, propose a prediction,
      suggest a source, correction.
  - Needs: D3
  - Done when: someone new fills in the signal form in under two minutes.
- [ ] **D10. Form to record.** A script turns an accepted form into a file.
  - Needs: D6, D9
  - Done when: a test form becomes a valid record with nothing retyped, and a form
    full of code, HTML and fake orders does nothing.
- [ ] **D11. Corrections and removal.**
  - Needs: D3, D5
  - Done when: a test record is withdrawn, leaves the next release and shows in the
    public log.

### First ingestion

- **D12. Dropped on 2026-12-28.** It was about 12 statements about today. They are gone, and
  their signals stay.
- [ ] **D13. Automatic sources.** One pull request each. A source starts only if D1
      marked it "store".
  - Needs: D1, D3
  - Done when: reading the same saved file twice gives the same result, and a changed
    unit, missing field or empty answer stops with an error and changes nothing.
  - For assistants: `adapters/<name>/index.ts` with `fetchRaw()` and `parse(raw)`, found
    by folder, no shared list. Tests use a saved response, never the network. Attach
    the log of one real run.
  - [ ] D13a World Bank
  - [ ] D13b Ember (Carlos requests the free key)
  - [ ] D13c UN population
  - [ ] D13d Epoch AI
  - [ ] D13e US Bureau of Labor Statistics (not needed for `v0.1`)
  - [ ] D13f IBGE (not needed for `v0.1`)
- [ ] **D14. Collect the evidence.** Check. Network. For and against each prediction.
  - Needs: D1, D3
  - Done when: each prediction has a search log, and for each signal the pull request shows
    the link, the date opened and the exact passage. A second assistant opened
    each link too. `checked_by` stays empty until a person has done it.
  - [ ] D14a AI
  - [ ] D14b Economy and debt
  - [ ] D14c Energy and climate
  - [ ] D14d Demography
  - [ ] D14e Politics and trust
  - [ ] D14f Geopolitics
- **D15. Dropped on 2026-12-28,** with D12.
- [ ] **D16. Build the release files.**
  - Needs: D4, D8, D13a, D14
  - Done when: two builds from the same files are identical, all formats hold the same
    number of records, and licences and credits travel with every figure.
  - For assistants: JSON, CSV, SQLite, `llms.txt`, attribution file, checksums. Escape
    CSV cells that start with `=`, `+`, `-` or `@`, except numbers.
  - Note: until D19 this is a draft release, marked "not yet checked by a person". The
    playable version uses it.
- [ ] **L1. First lens: the Futures Wheel.** Check. The plan for all lenses is in [lenses.md](lenses.md).
  - Note: the first edition and its drawing exist. Nobody has read or tried them yet.
  - Needs: D3
  - Done when: Carlos has approved the edition, and five people who don't work with foresight can say
    which parts are facts and which are imagined.
- [ ] **L2. An index of lenses, and a copy on carlosrosemberg.com.** Carlos.
  - Needs: L1
  - Done when: a new lens shows up in the index without a change to the index.
- [ ] **L3. The other five lenses, each with a skill that updates it.** Carlos.
  - Done when: Carlos approved the first edition of each.
- [ ] **D16b. Predictions about the future.** Carlos. Read the first 47 and say which to keep,
      change or drop.
  - Note: Carlos read all 47 on 2026-12-26. He kept 32, changed 10, dropped 5 and added 1.
    One change became two claims, so there are 44. Eleven had a search for evidence against
    them. The other 33 still need one.
  - Note: Carlos also read 15 claims from a list of predictions and 19 about work and money
    on 2026-12-26. Two of the 34 were dropped, so there are 76.
  - Note: written on 2026-12-26 with 35 views from sources. Only seven had a search for evidence
    against them. Carlos asked for the four levels and for the links between claims.
  - Needs: D3
  - Done when: each prediction that stays has been read by a person, and has a logged search
    for and against it.
- [ ] **D17. Four-futures lens.** Check. One sentence per prediction for each of the four.
  - Needs: D14
  - Done when: no prediction is tied to a single future, and a second person has challenged
    each one.
- [ ] **D18. Simple website** to browse predictions and signals.
  - Needs: D7, D16
  - Done when: any number leads to its original in two clicks, on a phone too.
- [ ] **D19. Release `v0.1`, not announced.** **Gate.**
  - Needs: D7, D11, D16, D17, D18
  - Done when: the "Done when" list in `open-data.md` is met, and two AIs from different
    companies, or a person, have checked every signal. Until 2026-12-29 this asked Carlos to
    open every original.
  - Note: the release file says `draft` until a person has checked every signal. Decide what it
    should say now.
  - If not: release with fewer predictions. Never lower the rule for the levels.
- [ ] **D20. Weekly release that runs alone.** No AI.
  - Needs: D19
  - Done when: two releases go out with nobody touching them, a broken source leaves
    the last good one up, going back has been practised, and a missed release sends an
    alert from outside GitHub.

### Contributors

- [ ] **D21. Stranger test, then switch issues on.** Carlos.
  - Needs: D9, D10, D19
  - Done when: someone outside the project adds a signal in under five minutes.
  - If not: fix the form and try with someone new.
- [ ] **D22. Five invited people, 15 signals.** Carlos.
  - Needs: D21
  - Done when: they come from at least three countries, and the time to review each
    signal is written down.
  - If not: if a review takes over three minutes, change the form before growing.
- [ ] **D23. Trends made of predictions.** Carlos chooses them. Each one joins several predictions that
      point the same way.
  - Note: eight are written, on 2026-12-29. Carlos approved the texts the same day. Several of
    their claims need a search for evidence against them.
  - Needs: D16b
  - Done when: each fact behind a trend counts once, what goes against it is shown, and a
    test proves that a trend never raises the level of a prediction.
- [ ] **D24. Release `v0.2` with trends.** Check.
  - Needs: D20, D23
  - Done when: it is out and the game's sample check still passes.

### The weekly loop

How it works, who does what and when: [weekly-loop.md](weekly-loop.md).

- [x] **W1. Queue, lanes and checks by AIs.**
  - Done when: a script lists the jobs, only one assistant can take each, and a pull request says who
    must see it.
- [ ] **W2. Test the checker.** Carlos answers about 15 of the 50 signals.
  - Needs: W1
  - Done when: two AIs checked the 50, and we know how many of 20 planted mistakes they caught.
- [x] **W3. The other skills.** Search, repair, merge, the weekly page, the arguments against and the exam.
  - Needs: W1
- [ ] **W4. Pass the first exam.** **Gate.**
  - Needs: W3
  - Done when: the checker caught at least 18 of 20 mistakes, and Carlos let the result in.
  - If not: nothing merges by itself.
- [x] **W5. Let the merge skill put the first two lanes into `draft`,** with one word in `loop.json`.
  - Note: Carlos said yes on 2026-12-29, without waiting four weeks. It starts to work after W4.
- [ ] **W9. Give the checker an account of its own,** so that a script can tell who did a check.

- [x] **W6. Learn from what went wrong.** Notes from each run, and a skill that proposes one change at a time.
  - Needs: W3
- [ ] **W7. Try the first improvement.** At the end of January 2027.
  - Needs: W6, and at least three cases with the same cause.

- [x] **W8. Look after predictions and trends.** New predictions, what happened, one better prediction and one better trend a month.
  - Needs: W3

### AI suggestions

Optional. Nothing else waits for this part.

- [ ] **D25. Choose the AI provider, set the spending cap, store the key.** Carlos.
  - Needs: D20
  - Done when: the cap is set at the provider, and only one job can read the key.
- [ ] **D26. 100 items labelled by a person.** Carlos, or someone you name. Never by an
      assistant.
  - Needs: D22
  - Done when: about half come from real feeds as they arrive, 40 stay unseen, and a
    second person labelled 30 of the same.
- [ ] **D27. Weekly suggestions.**
  - Needs: D25, D26
  - Done when: hidden orders in an article, an unknown prediction and an altered quote are
    all rejected.
  - For assistants: three separate jobs. Fetch has no secrets. Suggest has the model key
    and nothing else. Propose has write access, no model key, and checks everything
    again.
- [ ] **D28. Four weeks, not published.** **Gate.**
  - Needs: D27
  - Done when: at least nine in ten suggested links are right, it finds most of what a
    person finds, and it beats always answering "no match".
  - If not: switch it off and match by hand.
  - Note: 100 items is a smoke test, not proof. Since 2026-12-29 a person no longer approves
    every match. Two AIs do, and a person decides when a claim goes up. See
    [weekly-loop.md](weekly-loop.md).

### Open to the world

- [ ] **D29. First quarterly scan** of signals and quotes that fit nowhere. Check.
  - Needs: D22
  - Done when: a public note lists new patterns and possible predictions, each with a source.
- [ ] **D30. Forecast log.** Check. Network. Ten published forecasts due by 2030, five
      older ones already due.
  - Needs: D19
  - Done when: each names in advance the source that will settle it.
- [ ] **D31. Announce Open Futures.** Carlos.
  - Needs: D22, D24
  - Done when: it is announced and you have time to answer people that week.
