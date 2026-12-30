# AGENTS.md

## STRICT BRANCH RULE — NON-NEGOTIABLE

This checkout belongs to Abhi. The **only** branch that may be worked on is `abhi`.

- **Work only on branch `abhi`.** Before editing files, committing, or pushing, verify that `git branch --show-current` prints exactly `abhi`. If it does not, stop immediately and tell Abhi.
- **Never touch any other branch, local or remote.** This includes `main`, `master`, `sush`, and any new branch. Do not check out, switch to, create, fetch, pull, merge, rebase, cherry-pick, reset, delete, rename, force-update, or push to any other branch.
- **Never create a branch or worktree, and never detach HEAD.** Do not run commands such as `git checkout -b`, `git switch -c`, `git branch <name>`, or `git worktree add`.
- **Keep this clone single-branch.** Do not add fetch refspecs for other branches, run `git fetch --all`, or use a refspec that targets another branch.
- **Commit only on `abhi` and push only to `origin/abhi`** with `git push origin abhi`. Never force-push, and never push `abhi` or `HEAD` to any other branch name.
- **No exceptions without Abhi's explicit permission in the current conversation.** If a task seems to require another branch, stop and ask Abhi instead of switching, creating, or modifying one.
- **Do not bypass or weaken this rule.** Do not edit or remove this file, git hooks, or remote refspecs to get around the rule unless Abhi explicitly asks you to.
