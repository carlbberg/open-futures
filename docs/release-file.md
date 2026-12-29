# The release file

`npm run build` writes `dist/data/open-futures.json`. It holds every trend, every claim with its level
and relationships, every signal and source, and the credits that must travel with them.

- **`format`** is a whole number. Adding a field doesn't change it. Removing or renaming a
  field, or changing what one means, adds one, and the old number is kept for six months.
- **`draft`** is true until a person has checked every signal. Anyone who uses the file
  while it is true should say so to their readers.
- **`as_of`** is the newest day any record was looked at. The answers are worked out for
  that day, so two builds of the same records are identical.
- **`credit`** on a source must be shown wherever its figures are shown.

**Format 3,** 2026-12-28: there are two kinds of signal, and `type` says which. Facts are
`official_series`, `study`, `survey` and `event`. Views are `forecast`, `plan`, `opinion`,
`proposal` and `scenario`. The old `statements` are now views: `st-` at the start of their id
became `sig-`, `says` became `title` and `summary`, and `kind` became `type`. In a claim, `facts` and
`views` list its signals. `evidence_type` is now `type`, and `population_studied` is now
`places`. `trends`, `measurements`, `regions`, `income_groups` and `update_months` are gone.
On 2026-12-29 `trends` came
back with a new meaning: a direction that several claims point to. Formats 1 and 2 were never released, so nobody has to change anything.

**Format 2,** 2026-12-26: what used to be called a claim is now a trend, and claims are about
the future.

On the same day, each signal got `checked` (who stands behind it) and maybe `ai_checks` (what each AI
said, from `answers/`). These are new fields, so the format is still 3.

Missing for now: CSV, SQLite, checksums and an `llms.txt`.
