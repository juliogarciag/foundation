<!-- only: foundation -->
# Foundation

What my projects start from: the rules agents work by (`AGENTS.md`), the lint that enforces them, CI, and a few skills. It covers TypeScript and Ruby.

To start a project, copy or clone this repository, point `origin` at the new one, and tell your agent to set the project up. It follows `.claude/skills/set-up-project/SKILL.md`, which asks which languages the project uses and how many reviews a ticket gets, and keeps only what matches. Or run it yourself:

```
node .claude/skills/set-up-project/set-up-project.ts --languages typescript,ruby --reviews 1
```

<!-- end only -->
TODO: Readme for this project
