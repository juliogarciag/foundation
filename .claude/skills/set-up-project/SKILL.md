---
name: set-up-project
description: Turn a fresh copy of the foundation into a project. Asks which language the backend uses and how many reviews a ticket gets, and keeps only the rules, lint and CI that match. Use once, before any other work, in a project started from the foundation.
argument-hint: [backend] [reviews]
---

Set up a project that was just started from the foundation. `set-up-project.ts`, next to this file,
does the editing. It needs Node 22.18 or later and no packages.

1. Get two answers. Use what the human already said, and ask for the rest in one question:
   - **Backend**: "Which language do you want to use for the backend: Ruby or TypeScript?" The frontend
     is TypeScript and the end-to-end tests are Playwright's either way.
   - **Reviews**: how many independent reviews every ticket gets, from 1 to 3. Recommend 1. Whatever
     the answer, a Large ticket gets one more, which looks only at what can't be undone.

2. Check that `origin` is the new project's repository, or that there is none yet. The script stops
   when it's still the foundation's.

3. Run it from the repository root, with the answers:

   `node .claude/skills/set-up-project/set-up-project.ts --backend ruby --reviews 1`

   It keeps the blocks and files of that backend, writes the number of reviews in AGENTS.md, and
   deletes itself with this folder. On an error it has changed nothing.

4. Install and check what is left: `pnpm install && pnpm check`, and with a Ruby backend also
   `bundle install && bin/check-ruby`.

5. The script lists the placeholders left to fill in. Fill in the ones the human's words answer, and
   ask about the rest or leave them for the ticket that decides them. Don't make anything up.

## Changing the foundation

Everything is kept for every project unless it's marked. A line that belongs to one backend goes
between two marker lines, written as a comment of that file: `<!-- only: ruby backend -->` and
`<!-- end only -->` in Markdown, `# only: ruby backend` and `# end only` elsewhere. A marker says
`ruby backend`, `typescript backend`, or `foundation` for what no project keeps. Blocks can't be
nested. A file that only a Ruby backend needs is listed in `BACKEND_FILES` in the script. The test
next to it sets up both backends.
