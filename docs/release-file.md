# The release file

`npm run build` writes `dist/data/open-futures.json`. It holds every claim with its answer,
every signal, source and measurement, and the credits that must travel with them.

- **`format`** is a whole number. Adding a field doesn't change it. Removing or renaming a
  field, or changing what one means, adds one, and the old number is kept for six months.
- **`draft`** is true until a person has checked every signal. Anyone who uses the file
  while it is true should say so to their readers.
- **`as_of`** is the newest day any record was looked at. The answers are worked out for
  that day, so two builds of the same records are identical.
- **`credit`** on a source or measurement must be shown wherever its figures are shown.

Missing for now: CSV, SQLite, checksums and an `llms.txt`.
