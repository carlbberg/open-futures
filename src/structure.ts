/**
 * A change to how things look or work can go straight into main, and not wait for the week. It may bring no content,
 * because content waits in draft for the human editor. docs/weekly-loop.md explains the two ways.
 */

/** Everything that isn't here counts as content, so a new folder has to be added on purpose. */
const STRUCTURE =
  /^(site|docs|src|schema|scripts|skills|\.github|\.claude|\.agents)\/|^(AGENTS|README)\.md$|^(package|package-lock|tsconfig|tsconfig\.build)\.json$|^eslint\.config\.js$|^\.(gitignore|prettierignore)$|^LICENSE(-DATA)?$/;
/** The build writes these pages, and the checks fail if they don't match the records. */
const WRITTEN = /^pages\/.+\.md$/;
/** Findings about the sources, in a folder of texts about how things work. */
const FINDINGS = /^docs\/(source-check|plan-predictions-sources)\.md$/;

/** The files that have to go through draft. */
export const content = (files: string[]): string[] =>
  files.filter(
    (f) => FINDINGS.test(f) || !(STRUCTURE.test(f) || WRITTEN.test(f)),
  );
