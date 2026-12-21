**The project**

<Two or three sentences: what this is, who uses it, and what stage it is at.>

This file describes the structure the repository has and is growing into. Correct it in the same PR whenever what you build differs from what it says.

**Development process**

- Repository: <url>. Tickets live as Github issues; add every new ticket as a new issue. You can create tickets on your own.
- The session where a request arrives never does the work itself. It creates the ticket, gives it a short title (`ticketTitle`, and `ticketKebabTitle` in kebab case), starts a new agent session named `[ticketNumber] - {ticketTitle}`, and stays in the conversation with the human.
- The new session takes over the ticket: it assigns the ticket to itself and does everything below.
  - Size the ticket first. State Small, Medium or Large with a one-line reason, then proceed; nobody has to confirm. A `size:S`, `size:M` or `size:L` label overrides it. When a ticket fits no tier, pick the next one up.
    - Small: docs, config, or a data-only change. 1 independent review. Verified by running the change once.
    - Medium: <Fill in: what an ordinary feature looks like in this architecture>. 2 independent reviews.
    - Large: <Fill in: core, a change to how modules talk to each other, new architecture, anything needing an ADR>. 3 independent reviews and an ADR.
    - A security pass is added to any tier when the change adds a dependency or reads anything from outside the app: storage, the URL, a file, the network.
  - Review rounds are capped: apply must-fix findings and re-review once. If the second round still finds a must-fix, fix it and say so in the PR; there is no third round. Should-fix findings go into one unreviewed follow-up commit or into a ticket.
  - A ticket whose result is only findings reports them in its final message and proposes tickets. It gets no worktree, branch or PR.
  - Work in a git worktree named `{ticketNumber}-{ticketKebabTitle}` with a branch of the same name, cut from `origin/main` after a fetch. A ticket that needs an unmerged ticket's code merges that branch into its own (never a rebase).
  - Every PR's base is `main`, and tickets aim for one PR each. The PR body is `.github/pull_request_template.md` filled in, leading with a plain summary of what changed and why.
  - Once the PR is open, turn on the app's Auto-fix for it (not auto-merge), so you are woken when the PR conflicts with `main`, when CI fails, or when a review comment arrives. When woken, handle what woke you: merge `origin/main` after a fetch (never a rebase), fix what failed, or apply or answer the human's review comment. Then run the checks again, verify again what the change touches, and push. Auto-fix never merges: you merge only once a human has approved.
  - When the PR is ready, the result is ready to try without being asked: a dev server running from the worktree on a pinned port, with the URL and the proof in the final message.
  - Once a human has approved the PR, you merge it.
  - Once the PR is merged or closed, stop every process you started for the ticket (the dev server left for the human, watchers, test servers) by its PID, and check that nothing is still listening on the ticket's ports, so the session can be archived. The worktree stays; `/clean-worktrees` removes it.
- Sessions share one machine. Stop only the processes you started, by their PID; never `pkill` or `killall` by name, which takes down other sessions' servers. Reviewers and other read-only agents stop what they started and nothing else.
- Before each commit, read `git status` for files a tool generated (test reports, build output, caches). They go in `.gitignore`, never in a commit.

**Done means verified, with proof**

- The work is done only when it has been verified in its entirety from the perspective of its highest-level user. For a user-facing change that means driving the real app, equal in scope to an end-to-end test. Passing unit tests is not that.
- Decide what you will verify before you build, and write it in the ticket as a checklist.
- Verification scripts and their output are working files, not part of the change. Keep them out of the PR: write them as Playwright specs in `tests/e2e/scratch/` (gitignored), on the same config and fixtures as the real ones.
- Proof is what a reviewer looks at: screenshots, a recording when the change is in how something moves, the scripts' pass/fail output. Push it to a branch named `proof/{ticketNumber}-{ticketKebabTitle}` that is never merged, and link it from the PR by commit SHA.
- Verification scripts are thrown away with the scratch folder. A check becomes a test in the suite, by moving up into `tests/e2e/`, only when it passes the filter in "Tests": it names a realistic regression it would catch.
- In scripts that drive the real app, assert on the app's state, read through the debug handle below. Never assert on frame counts, pixel counts or wall-clock timing: those fail on a loaded machine and say nothing about the product. Anything timing-sensitive is tested headlessly, where time is under the test's control.
- The final message lists every verification that was run with its result, where the proof is, and what was not verified. Do not claim a check you did not run.

**Stack**

- TypeScript (strict), pnpm, <bundler>, Vitest for tests, Playwright Test for anything that drives the real app.
- Node is pinned in `.tool-versions`, which asdf and CI both read. `engines` only says the oldest version that works, and a machine's default can be older than that.
- One package: the root `package.json` holds every dependency and script.
- Look for a library or a platform feature before hand-writing infrastructure.
- <Fill in: frameworks, and anything deliberately not used.>

**Repository layout**

```
<Fill in: one line per folder that has a rule attached to it.>
docs/decisions/                 Architecture decision records.
tests/e2e/                      Playwright specs. `scratch/` inside it is gitignored, for a ticket's own checks.
```

**Architecture rules (non-negotiable)**

<Fill in. Write each rule so that it ends by naming what enforces it: the lint rule, the tsconfig setting, or "reviews check". A rule nothing enforces is a wish.>

Two rules every project needs in some form:

- Say which shared files a feature may touch, one line each. Everything else a feature adds lives in its own folder, so parallel agents rarely edit the same file.
- Dev builds expose one debug handle (`window.__app` or the equivalent) that lets a script read the app's state and derive expected values from it instead of hardcoding numbers. It is stripped from production builds. Add to it when a check needs something new, and list the addition here.

**Naming**

A name is read on one line of a diff by someone who cannot jump to where it is declared. The line a name stands on must be enough to know what kind of thing it is and whose it is. Lint enforces the first five.

- Every function's name starts with a verb from the `VERBS` list in `eslint.config.js`: `getUser`, `buildQuery`, `isExpired`. A new verb is added there in the PR that needs it. `get` reads what is already there, `find` may return nothing, `build` and `make` put something together from arguments, `create` makes something that lives on and keeps state, `is`/`has`/`can`/`should` answer yes or no. Where a framework fixes a key (`handler`, a route's name), pass a named function to it (`handler: showHome`) rather than writing an inline method under that key.
- A boolean's name says it is one: `isReady`, `hasLoaded`, never `ready` or `loaded`.
- A parameter is named, never destructured, and its fields are read through it: `formatUser(user)` and `user.name`. Playwright specs are the exception: Playwright hands fixtures over by destructuring (`async ({ page }) => ...`), so lint allows it in `tests/e2e/`.
- A name is a technical term, not part of a sentence: no articles or pronouns in it.
- A name is never a bare preposition: `position`, `start` and `end`, `min` and `max`, not `at`, `from`, `to`.
- Prefer the usual word of the trade to a description in plain English.
- Name a function by what the caller gets, not by how it works inside. If you cannot, it is probably doing two things: split it.
- Spell names out: `pendingRequests`, not `pending`; `translation`, not `t`.
- Code that is not product code has a very explicit name that shows why it is not product code: `exposeDebugState`, not `exposeState`, for a function that only exists so tests and debugging scripts can read the app's state.

**Conditions**

1. An `if` or a ternary tests one thing: a name, a call or a single comparison. Parts joined with `&&` or `||` go into a boolean constant first, whose name says what they mean together (lint).
2. Name the positive case and negate the name, not the parts.
3. When there is an `else`, the `if` tests the positive case (lint).
4. A branch that ends the function returns; what follows is not nested in an `else` (lint).
5. A chain of ternaries becomes a function with one `return` per case.

**Comments**

Code has no comments unless something in it would surprise a competent reader. Before writing one, try a better name or a refactor. Reviews check. These earn a comment:

- A magic constant, when no name can carry everything there is to know about the value.
- A counterintuitive situation. Open with what normally happens, then say what happens here and why.
- An unclear use of an interface. Say briefly what each case is for, not what the syntax does.
- A rule from outside the code, like a tax law, that someone could break by tidying up.
- A convoluted process that can't be refactored. Say why it can't.

A comment sits directly above the line it explains: the constant, check or call itself, not the method or class around it. When a value needs explaining, give it a named constant and put the comment above that.

Write it the way you'd tell a teammate: full sentences, "we", one idea at a time. Leave out semicolons, dashes, references to other documents, and names of vendors or features the reader doesn't need. If it sounds odd read aloud, rewrite it.

```ts
// Bad: describes the syntax
// `127.0.0.1` accepts connections from this machine only; `undefined` accepts them from any.

// Good: says what we want and why
// In development we only listen on the loopback address, so nobody else on the network can
// reach this machine. In production we accept outside connections, because our host's proxy
// needs to reach the app.
```

**Functions and exports**

- A function with four or more arguments takes an options object with named fields.
- Anything exported only for tests goes through a single `export const __testing__ = { ... }` at the bottom of the module. Lint rejects using it outside `*.test.ts`, by name or through a namespace import.

**Tests**

Tests have an ongoing cost: they are maintained, they run on every check, and they slow down every change they pin. So every test answers one question: what realistic regression would it catch? A test without an answer is not written, and one that loses its answer is deleted. The filter applies to every test, including those already in the suite.

- Test behavior, not implementation: what a caller gets back (a value, a status, the data that was written), never the markup a component happens to produce or which internal functions were called.
- Spend tests where logic is tricky: edge cases, and the different states the domain can be in. Code that is obviously right by reading it usually needs none.
- Unit tests sit next to the code as `*.test.ts`, run headless and need no database or other service.
- A test that needs one is an integration test, named `*.integration.test.ts`, next to the code it tests. `pnpm test:integration` runs these, apart from `pnpm check`, so their cost never blocks the other checks.
- End-to-end tests are Playwright specs in `tests/e2e/`, few of them, for what only the real app shows. The first ticket that needs a spec, scratch or kept, adds `@playwright/test`, its config, a fixture that fails a spec on uncaught browser errors, and a `pnpm test:e2e` command that leaves `scratch/` out.
- Mock as little as possible, and only just above an external network call. A mock is a `vi.fn()` with a value set per test; a mock with logic in it reimplements the code under test.
- A test file reads top-down: imports, `describe` blocks, then fixtures and helpers under a `// ---- Helpers ----` comment.
- `*.test.ts` is marked `linguist-generated` in `.gitattributes`, so a PR shows the product code first.

**Commands**

```
pnpm install
pnpm dev          # PORT=<n> pnpm dev pins the port
pnpm test
pnpm test:integration  # not part of pnpm check
pnpm typecheck
pnpm lint
pnpm format
pnpm check        # everything CI runs
```

Before opening a PR, `pnpm install && pnpm check` must pass, and so must `pnpm test:integration` when the PR touches code that has integration tests. Layout is Prettier's; every `if`, `else` and loop has braces (lint).

- A new kind of generated file goes in `.gitignore` and `.prettierignore` before anything runs `prettier --write .`, which would otherwise reformat it.
- `pnpm knip` fails on files and exports nothing imports. Code that lands before whatever will use it is listed as an entry in `knip.jsonc`, one file per line and never by glob, so new files are checked from the start. Whoever first imports a file removes its line.

**Worktrees and ports**

- Each ticket's worktree lives under `.worktrees/` (gitignored) and needs its own `pnpm install`. `/clean-worktrees` removes the ones whose PR and ticket are finished.
- Nothing hardcodes a port. Pick one per ticket that no other session is likely to use (for example `5200 + ticketNumber`), and use different ports for verification scripts than for the server left running for the human.
- Put the exact `PORT=<n> pnpm dev` line in the final message so the human can restart it.

**Decisions**

Significant architectural choices are recorded in `docs/decisions/` as numbered ADRs: context, decision, consequences. Add one when you make a choice the next agent would otherwise have to rediscover. Never edit an accepted one; supersede it.
