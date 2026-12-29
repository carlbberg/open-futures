---
name: check-links
description: Open every link in this repository and look for our quotes, with a script. Use it for a scheduled check of links, or when someone asks if the sources still work.
---

# Check links

A script does the work. You only run it, and you don't judge anything.

1. `git fetch origin`, then `npm ci`.
2. `npm run -s work -- take links-<today, as 2026-12-29> --company <openai, google or anthropic>`. If
   it's taken, stop.
3. `npm run sources`. It takes about a minute. It ends with an error when a quote is gone. That is a
   result, not a fault.
4. Run `npm run check`. Commit `checks/links.json` and `docs/source-check.md`, then
   `git push origin HEAD:refs/heads/job/links-<today>`. If you can, open a pull request into `draft`.
   Never push to `main` or `draft`, and never merge.

If most links fail, the problem is your network. Commit nothing, and say so.

Don't fix a broken link here. The script adds a repair job to the queue.
