---
name: clean-worktrees
description: Remove git worktrees under .worktrees/ whose PR and ticket are finished, or that have neither and are old, to free disk space.
argument-hint: [age-days]
disable-model-invocation: true
---

Clean up finished worktrees of this repository. `clean-worktrees.ts`, next to this file, makes every
decision. Run it from the repository root, and don't second-guess its verdicts or remove anything
yourself.

1. Preview. `$ARGUMENTS` is an optional number of days (default 7) after which a worktree with no
   PR and no ticket counts as finished. Run:

   `node .claude/skills/clean-worktrees/clean-worktrees.ts --age-days <days>`

   Show the human its output as is. If it exits with an error or lists nothing to remove, stop there.

2. Ask once with AskUserQuestion: `Remove these N worktrees? <slugs>. Their ignored files
   (node_modules, .env) are deleted for good; branches stay. Close any editor open on them first.`
   Mention any worktree whose reason says `on no remote`. Options: `Remove all` and `Cancel`.
   Anything but `Remove all` ends the run. The script only sees processes started inside a
   worktree, not an editor opened on it from elsewhere, which is why the question asks.

3. Remove. Run the command the preview printed after `To remove them:`, unchanged. The script decides
   each worktree again and skips any that changed since the preview. Show its output.

How it decides: a worktree is finished when its PR (a PR whose branch has the worktree's name) is
merged or closed and contains the worktree's HEAD, and its ticket (the issue numbered by the start
of the name) is closed. A worktree with neither is finished after the given age. Anything it can't
check, any uncommitted file, a process running inside, or a lock keeps the worktree. It never uses
`--force` and never deletes a branch. To bring one back: `git worktree add .worktrees/<slug> <slug>`,
then install its dependencies.
