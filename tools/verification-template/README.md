# Verification template

The starting point for a ticket's verification scripts. Copy it into the worktree's `.scratch/` folder, which git ignores, and change the copy:

```bash
mkdir -p .scratch/verify && cp -R tools/verification-template/. .scratch/verify
```

Keep the copy inside the worktree: from anywhere else, Node can't find Playwright. The first time on a machine, install the browser:

```bash
pnpm exec playwright install chromium
```

Then run it against a server that is already up:

```bash
BASE_URL=http://localhost:5399 node .scratch/verify/verify.mjs
```

Each entry in `CHECKS` gets a fresh page, and passes when its function finishes within a minute without throwing and the page has no uncaught errors. Replace the example with the checklist you wrote in the ticket. Read the app's state through its debug handle (`await page.evaluate(() => globalThis.__app)`) rather than from pixels or timing.

The run writes one screenshot per check and `results.txt` to `proof/` next to the script, and exits with an error if any check fails. Each run replaces that folder. Push it to the ticket's `proof/` branch. Git ignores `.scratch/`, so add it there with `git add --force`.
