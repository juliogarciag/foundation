---
name: set-up-project
description: Turn a fresh copy of the foundation into a project. Asks which languages it uses and how many reviews a ticket gets, and keeps only the rules, lint and CI that match. Use once, before any other work, in a project started from the foundation.
argument-hint: [languages] [reviews]
---

Set up a project that was just started from the foundation. `set-up-project.ts`, next to this file,
does the editing. It needs Node 22.18 or later and no packages.

1. Get two answers. Use what the human already said, and ask for the rest in one question:
   - **Languages**: TypeScript, Ruby, or both.
   - **Reviews**: how many independent reviews every ticket gets, from 1 to 3. Recommend 1. Whatever
     the answer, a Large ticket gets one more, which looks only at what can't be undone.

2. Check that `origin` is the new project's repository, or that there is none yet. The script stops
   when it's still the foundation's.

3. Run it from the repository root, with the answers:

   `node .claude/skills/set-up-project/set-up-project.ts --languages typescript,ruby --reviews 1`

   It keeps the blocks and files of those languages, writes the number of reviews in AGENTS.md, and
   deletes itself with this folder. On an error it has changed nothing.

4. Install and check what is left: `pnpm install && pnpm check` for TypeScript,
   `bundle install && bin/check-ruby` for Ruby.

5. The script lists the placeholders left to fill in. Fill in the ones the human's words answer, and
   ask about the rest or leave them for the ticket that decides them. Don't make anything up.

## Changing the foundation

A line that belongs to one language goes between two marker lines, written as a comment of that
file: `<!-- only: ruby -->` and `<!-- end only -->` in Markdown, `# only: ruby` and `# end only`
elsewhere. A marker says `typescript`, `ruby`, or one of them `without` the other. `foundation`
marks what no project keeps. Blocks can't be nested. A file that belongs to one language whole is
listed in `LANGUAGE_FILES` in the script. The test next to it sets up every combination.
