---
name: merge-ready
description: Bring the finished work that no person has to see into draft, with a script. Use it for a scheduled merge.
---

# Merge what is ready

A script decides and does the work. You only run it. You never decide that something may go in.

1. `git fetch origin`, `git checkout --detach origin/draft`, then `npm ci`. The script must be the one in
   `draft`, never the one in a proposal.
2. `npm run -s work -- merge`.
3. Report what it said, in at most five lines.

If it says that nothing goes in by itself, that is a normal result. It then lists what would go in.
Never use `--approved` or `publish`, never change `loop.json`, and never push to `draft` yourself.

If a branch "changed in both places", the same record was edited twice. Take the job
`fix-<name of the branch>`, run `git merge origin/draft`, keep both facts, then build, check, commit and
`finish`. If they contradict each other, leave the branch and say so.
