<!-- only: foundation -->
**Set up first**

This is the foundation that new projects start from, not a project yet: it holds the rules for every language at once. When you start a project from it, follow `.claude/skills/set-up-project/SKILL.md` before anything else. It asks which languages the project uses and how many reviews a ticket gets, keeps only what matches, and removes this section. When you are changing the foundation itself, leave the setup alone, and mark what belongs to one language the way that file describes.

<!-- end only -->
**The project**

<Two or three sentences: what this is, who uses it, and what stage it is at.>

This file describes the structure the repository has and is growing into. Correct it in the same PR whenever what you build differs from what it says.

**Development process**

- Repository: <url>. Tickets live as Github issues; add every new ticket as a new issue. You can create tickets on your own.
- The session where a request arrives never does the work itself. It creates the ticket, gives it a short title (`ticketTitle`, and `ticketKebabTitle` in kebab case), starts a new agent session named `[ticketNumber] - {ticketTitle}`, and stays in the conversation with the human.
- The new session takes over the ticket: it assigns the ticket to itself and does everything below.
  - Size the ticket first. State Small, Medium or Large with a one-line reason, then proceed; nobody has to confirm. A `size:S`, `size:M` or `size:L` label overrides it. The size says how hard a mistake is to undo, not how much work the ticket is.
    - Small: docs, config, or a data-only change. Verified by running the change once.
    - Medium: everything else. If it goes wrong, the next deploy fixes it.
    - Large: the next deploy can't simply fix it, or the whole app rests on it. That is a change that makes stored data need migrating, that changes the messages between two parts of the app in a way one already running can't understand, or that adds or replaces a technology or service everything depends on. <Fill in: what else can't be undone in this project.>
    - An ADR doesn't depend on the size. A ticket of any size gets one when it makes a choice described in "Decisions".
    - Every ticket gets <independent reviews>, whatever its size. A Large ticket gets one more in the same round, by another reviewer who looks only at what can't be undone, like stored data and what is already running.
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
- Verification scripts and their output are working files, not part of the change. Keep them out of the PR.
<!-- only: typescript -->
  Write them as Playwright specs in `tests/e2e/scratch/` (gitignored), on the same config and fixtures as the real ones.
<!-- end only -->
<!-- only: ruby without typescript -->
  Write them as system specs in `spec/system/scratch/` (gitignored), on the same config and helpers as the real ones.
<!-- end only -->
- Proof is what a reviewer looks at: screenshots, a recording when the change is in how something moves, the scripts' pass/fail output. Push it to a branch named `proof/{ticketNumber}-{ticketKebabTitle}` that is never merged, and link it from the PR by commit SHA.
- Verification scripts are thrown away with the scratch folder. A check becomes a test in the suite, by moving up out of `scratch/`, only when it passes the filter in "Tests": it names a realistic regression it would catch.
- In scripts that drive the real app, assert on the app's state.
<!-- only: typescript -->
  Read it through the debug handle below.
<!-- end only -->
<!-- only: ruby without typescript -->
  Read it through the models: a system spec runs in the same process as the server. Derive expected values from records instead of hardcoding numbers.
<!-- end only -->
  Never assert on frame counts, pixel counts or wall-clock timing: those fail on a loaded machine and say nothing about the product. Anything timing-sensitive is tested headlessly, where time is under the test's control.
- The final message lists every verification that was run with its result, where the proof is, and what was not verified. Do not claim a check you did not run.

**Stack**

- Versions are pinned in `.tool-versions`, which asdf and CI both read.
<!-- only: typescript -->
- TypeScript (strict), pnpm, <bundler>, Vitest for tests, Playwright Test for anything that drives the real app.
- `engines` in `package.json` only says the oldest Node that works, and a machine's default can be older than the pinned one.
- One package: the root `package.json` holds every dependency and script of the TypeScript code.
<!-- end only -->
<!-- only: ruby -->
- Ruby, with RSpec for tests (not Minitest) and bundler-audit for the security notices of gems. Lint is RuboCop, with Rails' style plus the rules below.
<!-- end only -->
<!-- only: ruby without typescript -->
- Node is pinned only to run the scripts of the skills in `.claude/skills/`. The project has no Node packages.
<!-- end only -->
- Look for a library or a platform feature before hand-writing infrastructure.
- <Fill in: frameworks, and anything deliberately not used.>

**Repository layout**

```
<Fill in: one line per folder that has a rule attached to it.>
docs/decisions/                 Architecture decision records.
<!-- only: typescript -->
tests/e2e/                      Playwright specs. `scratch/` inside it is gitignored, for a ticket's own checks.
<!-- end only -->
<!-- only: ruby -->
spec/                           Mirrors the code. `spec/tools/` covers our own RuboCop cops.
tools/rubocop/                  Our own RuboCop cops.
<!-- end only -->
<!-- only: ruby without typescript -->
spec/system/                    Specs that drive the real app. `scratch/` inside it is gitignored, for a ticket's own checks.
<!-- end only -->
```

**Architecture rules (non-negotiable)**

<Fill in. Write each rule so that it ends by naming what enforces it: the lint rule, a compiler setting, or "reviews check". A rule nothing enforces is a wish.>

Rules every project needs in some form:

- Say which shared files a feature may touch, one line each. Everything else a feature adds lives in its own folder, so parallel agents rarely edit the same file.
<!-- only: typescript -->
- Dev builds expose one debug handle (`window.__app` or the equivalent) that lets a script read the app's state and derive expected values from it instead of hardcoding numbers. It is stripped from production builds. Add to it when a check needs something new, and list the addition here.
<!-- end only -->

**Naming**

A name is read on one line of a diff by someone who cannot jump to where it is declared. The line a name stands on must be enough to know what kind of thing it is and whose it is.

In every language:

- A name is a technical term, not part of a sentence: no articles or pronouns in it.
- Code that is not product code has a very explicit name that shows why it is not: `exposeDebugState`, not `exposeState`, for a function that only exists so tests and debugging scripts can read the app's state.
- Prefer the usual word of the trade to a description in plain English.
- Name a function by what the caller gets, not by how it works inside. If you cannot, it is probably doing two things: split it.
- Spell names out: `pendingRequests`, not `pending`; `translation`, not `t`.
- No single-word name that needs its context: a name says whose it is, `price_key`, not `key`. A framework's own names (`show`, `valid?`) and complete words of the domain are fine. Reviews check.
- A name is true today: it says what the thing holds or does now. A change that makes a name untrue renames it in the same PR. Reviews check.
- A verb means the same everywhere. `get` reads what is already there, `find` may return nothing, `build` and `make` put something together from arguments, `create` makes something that lives on and keeps state. A new verb is added to lint's list in the PR that needs it. Reviews check the meaning.
- The same thing has the same name everywhere. Reviews check.
- Reviews check names: a reviewer reads each new name on its own line and says what they think it is, before reading its code.
<!-- only: typescript -->

In TypeScript, lint enforces these:

- Every function's name starts with a verb from the `VERBS` list in `eslint.config.js`: `getUser`, `buildQuery`, `isExpired`. `is`/`has`/`can`/`should` answer yes or no. Where a framework fixes a key (`handler`, a route's name), pass a named function to it (`handler: showHome`) rather than writing an inline method under that key.
- A boolean's name says it is one: `isReady`, `hasLoaded`, never `ready` or `loaded`.
- A parameter is named, never destructured, and its fields are read through it: `formatUser(user)` and `user.name`. Playwright specs are the exception: Playwright hands fixtures over by destructuring (`async ({ page }) => ...`), so lint allows it in `tests/e2e/`.
- A name is never a bare preposition: `position`, `start` and `end`, `min` and `max`, not `at`, `from`, `to`.
<!-- end only -->
<!-- only: ruby -->

In Ruby, follow Rails' conventions first:

- A method that answers yes or no ends in `?`, without `is_` or `has_`: `expired?` (lint). One that raises on failure or changes its receiver ends in `!`.
- A noun is something an object knows, stored or worked out: `time_zone`, `price_key`, not `build_price_key`. A verb is something it does. What follows from the constructor's arguments alone is a noun, not a method that is handed values the object could work out, and it is loaded once (`@time_zone ||= …`) when working it out again would cost something or could give another answer.
- A method that asks an outside source or the database, or that changes something, starts with a verb: `fetch_exchange_rate`, `save_order`. `fetch` asks an outside source, or a cache in front of it. The exception is a noun that keeps what such a method gave: `exchange_rate` is `@exchange_rate ||= fetch_exchange_rate`. Reviews check, because lint can't tell what a method does.
- A method that takes arguments starts with a verb from `Verbs` in `.rubocop.yml`: `find_order(customer, date)` (lint). Names that Ruby or Rails decide are listed in `AllowedNames` there.
- Lint rejects a private instance method named with one word, and the words in `BareWords` in `.rubocop.yml` for methods, variables, parameters and attributes.
<!-- end only -->

**Conditions**

1. An `if` or a ternary tests one thing: a name, a call or a single comparison. Parts joined with `&&` or `||` go into a named boolean first, whose name says what they mean together (lint). That is a constant, a local or a predicate method.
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

<!-- only: typescript -->
```ts
// Bad: describes the syntax
// `127.0.0.1` accepts connections from this machine only; `undefined` accepts them from any.

// Good: says what we want and why
// In development we only listen on the loopback address, so nobody else on the network can
// reach this machine. In production we accept outside connections, because our host's proxy
// needs to reach the app.
```
<!-- end only -->
<!-- only: ruby without typescript -->
```ruby
# Bad: describes the syntax
# Binds to 127.0.0.1 unless the environment is production, then binds to 0.0.0.0.

# Good: says what we want and why
# In development we only listen on the loopback address, so nobody else on the network can
# reach this machine. In production we accept outside connections, because our host's proxy
# needs to reach the app.
```
<!-- end only -->

**Functions and exports**

<!-- only: typescript -->
- In TypeScript, a function with four or more arguments takes an options object with named fields.
- Anything exported only for tests goes through a single `export const __testing__ = { ... }` at the bottom of the module. Lint rejects using it outside `*.test.ts`, by name or through a namespace import.
<!-- end only -->
<!-- only: ruby -->
- In Ruby, a method with four or more arguments takes keyword arguments (lint).
- A private method is tested through the public one that uses it.
<!-- end only -->

**Tests**

Tests have an ongoing cost: they are maintained, they run on every check, and they slow down every change they pin. So every test answers one question: what realistic regression would it catch? A test without an answer is not written, and one that loses its answer is deleted. The filter applies to every test, including those already in the suite.

- Test behavior, not implementation: what a caller gets back (a value, a status, the data that was written), never the markup a component happens to produce or which internal functions were called.
- Spend tests where logic is tricky: edge cases, and the different states the domain can be in. Code that is obviously right by reading it usually needs none.
<!-- only: typescript -->
- Unit tests sit next to the code as `*.test.ts`, run headless and need no database or other service.
- A test that needs one is an integration test, named `*.integration.test.ts`, next to the code it tests. `pnpm test:integration` runs these, apart from `pnpm check`, so their cost never blocks the other checks.
- End-to-end tests are Playwright specs in `tests/e2e/`, few of them, for what only the real app shows. The first ticket that needs a spec, scratch or kept, adds `@playwright/test`, its config, a fixture that fails a spec on uncaught browser errors, and a `pnpm test:e2e` command that leaves `scratch/` out.
<!-- end only -->
<!-- only: ruby -->
- Ruby specs live in `spec/`, which mirrors the code. They may use the database, and prefer request specs to controller specs.
<!-- end only -->
<!-- only: ruby without typescript -->
- End-to-end tests are system specs in `spec/system/`, few of them, for what only the real app shows. The first ticket that needs one, scratch or kept, adds the gems that drive a browser, their config, and a check that fails a spec on uncaught browser errors. `bin/check-ruby` leaves `scratch/` out: run one of those by its file's path.
<!-- end only -->
- Mock as little as possible, and only just above an external network call. A mock is a test double with a value set per test; a mock with logic in it reimplements the code under test.
- A test file reads top-down: imports, `describe` blocks, then fixtures and helpers under a `---- Helpers ----` comment.
- Tests and specs are marked `linguist-generated` in `.gitattributes`, so a PR shows the product code first.

**Commands**

```
<!-- only: typescript -->
pnpm install
pnpm dev          # PORT=<n> pnpm dev pins the port
pnpm test
pnpm test:integration  # not part of pnpm check
pnpm typecheck
pnpm lint
pnpm format
pnpm check        # every TypeScript check that CI runs
<!-- end only -->
<!-- only: ruby -->
bundle install
bundle exec rspec
bundle exec rubocop    # -a to autocorrect
bin/check-ruby    # every Ruby check that CI runs
<!-- end only -->
```

Before opening a PR, everything CI runs must pass.

<!-- only: typescript -->
- `pnpm install && pnpm check` must pass, and so must `pnpm test:integration` when the PR touches code that has integration tests. Layout is Prettier's; every `if`, `else` and loop has braces (lint).
- A new kind of generated file goes in `.gitignore` and `.prettierignore` before anything runs `prettier --write .`, which would otherwise reformat it.
- `pnpm knip` fails on files and exports nothing imports. Code that lands before whatever will use it is listed as an entry in `knip.jsonc`, one file per line and never by glob, so new files are checked from the start. Whoever first imports a file removes its line.
<!-- end only -->
<!-- only: ruby -->
- `bundle install && bin/check-ruby` must pass. Layout is RuboCop's.
<!-- end only -->

**Worktrees and ports**

- Each ticket's worktree lives under `.worktrees/` (gitignored) and needs its own install of the dependencies. `/clean-worktrees` removes the ones whose PR and ticket are finished.
- Nothing hardcodes a port. Pick one per ticket that no other session is likely to use (for example `5200 + ticketNumber`), and use different ports for verification scripts than for the server left running for the human.
- Put the exact command that starts the server, port included, in the final message so the human can restart it.

**Decisions**

Significant architectural choices are recorded in `docs/decisions/` as numbered ADRs: context, decision, consequences. Add one when you make a choice the next agent would otherwise have to rediscover. Never edit an accepted one; supersede it.
