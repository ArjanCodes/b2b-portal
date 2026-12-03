---

name: portal-guidelines
description: Standard working guidelines for the B2B portal codebase. Use for any development work in this repo — writing or changing code, adding dependencies, restructuring files, tracking work in issues, and merging PRs.
---

# B2B portal working guidelines

Follow these whenever you work in this repo. `AGENTS.md` has the commands,
the structure and the conventions; this skill is about how the work goes.

## Work in a worktree

Several development jobs run at the same time, so each one gets its own
git worktree; nobody edits the main checkout directly.

- **Before changing any file**, get a worktree on a new branch from the
  latest `origin/main`, and do all the work there. Questions that only read
  the code need none.
  - **In T3 Code** (its `t3_*` tools are there): move the thread into one
    with `t3_worktree_handoff` (`startFromOrigin: true`), so T3's own run
    command starts the app from the same folder. A worktree made with
    `git worktree add` is unknown to T3: its run command then starts the
    main checkout, without the change. `t3_worktree_status` says whether
    the thread has one.
  - **Elsewhere:** `git fetch origin && git worktree add
    .claude/worktrees/<name> -b <branch> origin/main` (or `EnterWorktree`).
    Git ignores `.claude/worktrees/`.
- A new worktree has no `node_modules` and no Prisma client: run `pnpm
  install && pnpm db:generate` before building, testing or starting the
  sandbox there.
- Each worktree gets its own sandbox and e2e ports (README, "Sandbox").
  Never set a port variable, and never use a URL from another worktree.
- **When the PR is merged**, clean up: leave the worktree, remove it (`git
  worktree remove <path>`, the path `t3_worktree_status` or `git worktree
  list` gives), delete the branch locally and on GitHub (`git branch -D
  <branch>`, `git push origin --delete <branch>` if the merge didn't),
  `git worktree prune`, and `git pull` on `main` in the main checkout. Run
  `pnpm install` there too when the pull changed `pnpm-lock.yaml`, and
  `pnpm db:generate` when it changed `prisma/schema.prisma`.

## Code quality: the housekeeping skill

- The rules for simple, well-designed code (shortest solution, KISS, YAGNI,
  DRY, cohesion, coupling, unused code and dependencies, security, one
  consistent look in the UI) are in the `housekeeping` skill. Write code
  with them in mind from the start.
- **Before finishing any development work** (saying it's done, committing,
  opening a PR), run the housekeeping skill's short pass.
- Many of the repo's rules are enforced: the GritQL rules in `lint/` run
  in Biome (`pnpm lint`). When one fires, follow it rather than working
  around it; its message says what to use instead. A new rule that keeps
  coming up in review can become a rule there.

## Look at what you changed

A UI or flow change is checked in the running app, not only in tests: the
`sandbox` skill takes screenshots and clicks through flows. A PR with a
visible change carries before-and-after evidence (`file-pr` skill).

## Prefer existing dependencies

- Before adding a dependency, check `package.json`. The UI has shadcn/ui
  components in `src/components/ui/`, Radix underneath, `lucide-react`
  icons, `sonner` toasts, react-hook-form with zod for forms, and
  `@tanstack/react-table` for tables.
- Use an existing dependency (or the platform) when it can do the job
  reasonably. Only add a new one when nothing in place fits, and say why
  in your summary. knip fails on one nothing imports.
- The `stripe` and `@scaleway/sdk*` versions are pinned to what the fakes
  in `tests/fakes/` copy: an update comes with a fake update
  (`.github/dependabot.yml` leaves them out for that reason).

## Capture lessons as skills

- When you learn something during development that would make the work go
  better next time (a gotcha, a working command, a pattern that fits this
  codebase, a mistake to avoid), record it in a skill in `.agents/skills/`.
- Skills live only in `.agents/skills/` (the open Agent Skills format), so
  every coding agent can read them: `.claude/skills` is a symlink to that
  folder because Claude Code only looks there. Don't list the skills in
  `AGENTS.md`.
- A fact every task needs (a command, a convention) goes in `AGENTS.md`; a
  how-to for one kind of work goes in the skill for it. Add to an existing
  skill when it fits one (including this file); otherwise create a new
  skill with a focused name and a `description` saying when to use it.
- Keep entries short and concrete. Update or remove ones that turn out to
  be wrong.

## Tracking work in GitHub issues

Bugs, features and chores are tracked as issues on `ArjanCodes/b2b-portal`.
How to write and split them is in the `file-issue` skill.

- **Before starting work**, look for its issue (`gh issue list --search
  "<words>"`, or `--state all`). If there is none, open one, unless the
  change is trivial (a typo, a one-line fix). Link the issue to the thread
  (`link_issue`) when that tool is available.
- **Found something you won't fix now?** A bug the tests turned up that is
  out of scope, a follow-up, a "still to do" in a PR: open an issue for it
  instead of leaving it only in a PR description, and mention its number
  in the PR.
- **PRs close their issue:** put `Closes #N` in the PR description (one
  line per issue) so merging closes it.
- **The repository is private, the data is not ours.** Issues and PRs
  must not contain customer data: no real organization or learner names,
  email addresses, invoice details, tokens or API keys. Describe the case
  in general terms, or with the sandbox's personas.

## Merging PRs

- **The maintainer approves the work first.** When the work is done, say
  so and stop: the maintainer reviews it and tries it. Open a PR only when
  asked for one (`file-pr` skill). Never open a PR and merge it on your
  own.
- **Then merge it yourself once CI passes:** after opening a PR you were
  asked for, watch it and merge it as soon as all its CI jobs pass,
  without asking again. Failed checks get fixed, not merged. The merge
  deploys the devserver (`devserver.yaml`); that is expected, and the
  production release later copies that image. Don't use GitHub's
  auto-merge (`gh pr merge --auto`): `main` has no required status checks
  (branch protection needs a paid plan for this private repo), so it would
  merge before CI finishes.
- After merging a PR, clean up its worktree and branch and pull `main` in
  the main checkout (see "Work in a worktree") **before** settling or
  organizing the thread.
