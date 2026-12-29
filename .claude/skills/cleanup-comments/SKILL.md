---
name: cleanup-comments
description: Clean up code comments so they follow the "Comments" section of AGENTS.md. Deletes the ones that explain nothing unexpected and rewrites the rest in plain prose. Use when the user asks to clean up, review or rewrite comments. Not for general refactoring.
---

Clean up the comments in the code the user names. Behavior stays exactly the same.

## 1. Pick the scope

- Files, folders or features the user names.
- "everything": every source file git tracks.
- Nothing named: the files this branch changed, compared to the branch its PR targets, plus any
  uncommitted changes.

Leave these alone:

- Comments a tool reads, shebangs and licenses. A reason written next to one counts as a comment.
<!-- only: typescript -->
  In TypeScript those are `eslint-disable`, `@ts-expect-error`, `prettier-ignore`,
  `@vitest-environment` and `/// <reference>`.
<!-- end only -->
<!-- only: ruby -->
  In Ruby those are `rubocop:disable` and `frozen_string_literal`.
<!-- end only -->
- Section markers AGENTS.md asks for, such as `---- Helpers ----` in tests.
- Generated and vendored files, and migrations that are already merged.

## 2. Read the rules

Read the "Comments" section of AGENTS.md now, even if you think you remember it. It decides what
earns a comment and how one should sound. This file doesn't repeat it. Doc comments (`/** */`) follow
the same rules and keep their form.

## 3. Decide on each comment

Read the code around the comment first. Then ask what a competent reader would get wrong without
it, and take the first answer that fits:

1. **Nothing**, or only what the name already says. Delete it.
2. **Something a better name would tell them.** If the name is private to the file, rename it and
   delete the comment. If it's used elsewhere, keep the comment and report the rename.
3. **How a convoluted process works.** If a small refactor inside the file would make it obvious,
   report it. Don't refactor here. Rewrite the comment so it says what makes the code convoluted.
4. **Something unexpected.** Keep it, and rewrite it if it doesn't sound like the rules ask. Leave a
   comment that already does as it is. Move it if it isn't directly above the line it explains.

Before you delete a long comment, look for the one surprising fact inside it. Often a paragraph
should become a sentence. A rewrite that comes out longer than the original is usually explaining
too much.

Never lose or invent a reason. A rewrite says only what the old comment, the code or the git history
confirms. When a comment's reason matters and you can't tell whether it's still true, leave it and
report it. When a comment contradicts the code, leave it as it is and report it as a possible bug.

## 4. Check

- Read the whole diff. Every change is a comment or a rename you can name.
- Read each rewritten comment as if you'd never seen the code. If it sounds odd, rewrite it.
<!-- only: typescript -->
- Run `pnpm check`.
<!-- end only -->
<!-- only: ruby -->
- Run `bin/check-ruby`.
<!-- end only -->

## 5. Report

Say how many comments you deleted, rewrote and kept. Show three or four of the
rewrites as before and after, and point to the diff for the rest. List every deletion that held a
reason, so the user can object. Then list what you left for them: renames
and refactors to consider, comments you couldn't confirm, and possible bugs.

Don't commit unless the user or the ticket asked for it.
