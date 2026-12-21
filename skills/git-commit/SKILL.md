---
name: git-commit
description: >-
  Use when the user wants repository changes verified and committed with a Conventional Commit
  message, optionally pushed — commit my changes, git commit, commit and push, prepare a CodeOps
  checkpoint. Not for GitHub issues (use issues).
---

# Guarded Git commit

## Authority

A request to commit authorizes a local commit only. Push only when the user explicitly asks to push or has already granted continuing push authority for this repository. Never amend published history, force-push, reset, or bypass hooks without separate explicit authorization.

## Protocol

1. Resolve the repository root and inspect `git status --short`, staged/unstaged diffs, and recent commit style.
2. If clean, report `nothing to commit` and stop.
3. Inspect every untracked file. Stop and ask before staging likely secrets, credentials, build output, large binaries, or unrelated scratch files.
4. Resolve the authoritative verification command from `AGENTS.md`, CodeOps plan Verify lines, or project manifests. For a normal commit, a validated scoped `**Task verify**` command or the map's `task` gate may replace the full command; record the command and scope in the verification note. Run the full gate for a release, merge, or push commit, and whenever the staged diff touches shared, configuration, manifest, or test infrastructure. Never bypass hooks. Capture logs only under a validated `$CODEOPS_TMPDIR`; without it, report optional capture unavailable and run verification without a file-backed log. On failure, report the failure tail and do not stage or commit. The gate rules are in [_shared/test-selection.md](../../_shared/test-selection.md).
5. Stage deliberately by explicit paths or coherent groups. Avoid `git add .` when the working directory may be a monorepo subtree or unrelated changes exist.
6. Review `git diff --cached --check`, the staged stat, and the staged diff. Ensure the commit contains one coherent purpose and preserves unrelated user changes.
7. Write a Conventional Commit message to a temporary file under the validated `$CODEOPS_TMPDIR` and commit with `git commit -F`. Without ready scratch, report this file-backed step unavailable; do not substitute another root. Never use an inline multiline message.
8. If a commit hook modifies files, inspect and restage only relevant changes, then retry once. Never use `--no-verify` automatically.
9. For push mode, fetch/rebase only when appropriate for the branch policy. Stop on conflicts; never resolve ambiguous conflicts automatically. Push normally, never with force.
10. Report the resulting commit, verification, and push state.
11. Delete the temporary verification log and commit-message file, then report `Cleanup: done` or name what was kept and why.

## Message shape

```text
type(scope): imperative summary

- concrete behavior or artifact changed
- important invariant or compatibility note
- verification performed

Ref: plans/<plan>/99-execution-plan.md   (when a plan owns the change)
Refs: #12                                (issue references, when any)
```

Use `feat`, `fix`, `refactor`, `test`, `docs`, or `chore` unless repository guidance defines another convention.
Use the adapter's `issue ref` output in `Refs` (`Refs: #12`, or `Refs: owner/repo#12` on a fork),
never a closing keyword; a closing keyword would bypass the merge/close gate.


## Deliver parking exception

For a deliver parking push whose staged paths are only the deliver-owned plan/register/question
artifacts (never implementation files), verify the staged allowlist and artifact-only scope, record
that verification, and allow the push without running the working-tree code gate against
uncommitted `[~]` leftovers; hooks still run, and a hook failure stops. Normal push commits keep the
full-gate rule. Keep `Refs: #12` / `Refs: owner/repo#N` as the trailer wording; never use a closing
keyword.

---

> **Workspace hygiene (non-negotiable):** put every temporary artifact this run creates in
> the validated `$CODEOPS_TMPDIR` in the owning worktree's `codeops/tmp/<runtime-id>/`.
> Without ready runtime scratch, warn, continue output-only work and report file-backed steps
> unavailable; do not select an OS-temp fallback. Delete them
> all before reporting completion. Never delete user files, versioned artifacts, worktrees, or
> another session's temporary files. Full rules:
> [_shared/workspace-hygiene.md](../../_shared/workspace-hygiene.md).
