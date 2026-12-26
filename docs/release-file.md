# The release file

`npm run build` writes `dist/data/open-futures.json`. It holds every claim with its level
and relationships, every trend with its answer, every statement, signal, source and
measurement, and the credits that must travel with them.

- **`format`** is a whole number. Adding a field doesn't change it. Removing or renaming a
  field, or changing what one means, adds one, and the old number is kept for six months.
- **`draft`** is true until a person has checked every signal and statement. Anyone who uses the file
  while it is true should say so to their readers.
- **`as_of`** is the newest day any record was looked at. The answers are worked out for
  that day, so two builds of the same records are identical.
- **`credit`** on a source or measurement must be shown wherever its figures are shown.

**Format 2,** 2026-12-26: what used to be called a claim is now a trend, and claims are about
the future. Format 1 was never released, so nobody has to change anything.

Missing for now: CSV, SQLite, checksums and an `llms.txt`.
