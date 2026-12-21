# Commit Modes (Reference)

How the exec-plan skill handles commits. SKILL.md links here. Read this before the first commit
decision.

**By default, the skill NEVER commits or pushes automatically.** The user should always have the
chance to review changes before they hit the repository. Files are always saved to disk
regardless of commit mode, so no work is ever lost — only the git operation is gated.

Commit using the `git-commit` skill (commit only) or the `git-commit` skill in push mode (commit + push), or a normal git commit.

---

## The three modes

| Mode | Flag | Behavior |
|------|------|----------|
| **Ask (default)** | *(no flag)* or `--ask-commit` | After each verified task, ask the user whether/how to commit. |
| **No-commit** | `--no-commit` | Never commit, never ask. Pure implementation. The user handles git. |
| **Auto-commit** | `--auto-commit` | Automatically commit + push via the `git-commit` skill in push mode after each verified task. No prompts. |

The commit step is only triggered when ALL of these are true:

1. ✅ The task/session is successfully complete.
2. ✅ All verification passes.
3. ✅ The execution plan shows the task at `[x]` (verified complete — the two-stage marks are in
   [execution-protocol.md](execution-protocol.md); a `[~]` task is never committed).

**Never commit** when verification is failing, a task is still `[~]` (implemented but not
verified), or the mode is `--no-commit`.

**Quality-loop interaction (profile-gated).** When the repo's quality profile activates the
post-phase quality step (see [execution-protocol.md](execution-protocol.md)), fixes accepted
from review findings are committed as **follow-up commits** under the same rules as task
commits. Registry writes from the phase-end file-size check are follow-up commits under the same
rules as review fixes. A 🔴 CRITICAL / 🟠 MAJOR finding pauses execution for the user's ruling in EVERY
mode — auto-commit automates the git operation, never the ruling.

---

## Issue batch timing

Capture is independent of the git mode: the tracker approval batch is not the commit prompt. At a
phase end, show the batch in ask-commit and no-commit; in auto-commit, candidates wait for the plan
end and the final verify. Per the shared issue-capture protocol:

| Mode | Phase end | Plan end | TODO rewrite |
|------|-----------|----------|--------------|
| ask-commit | Show the batch; approval is independent of the git prompt | Show the batch | Follow-up commit; ask |
| no-commit | Show the batch | Show the batch | Write the rewrite; no commit |
| auto-commit | No prompt; candidates wait | One batch after the final verify; all task commits are already done | Follow-up commit and push |

In `--auto-commit` there is **no end-of-plan commit of code**; a ledger-only outcome follow-up is
not watched. The batch never blocks execution. A `TODO`/`FIXME` rewrite is a follow-up commit under
the active mode: ask in ask-commit, commit and push in auto-commit, and no git operation in
no-commit.

The close ledger is written before the plan-end batch. Its outcomes follow the same commit mode:
the end-of-plan commit in ask-commit, the outcome follow-up in auto-commit, and an uncommitted
ledger in no-commit.

## CI watch timing

CI watching is independent of the issue batch and follows the active mode. The owner rules are
in [`_shared/ci-watch.md`](../../_shared/ci-watch.md).

| Mode | Phase end | Plan end |
|------|-----------|----------|
| ask-commit | Watch the last SHA pushed in the phase, even if later tasks are commit-only; no push → no watch | Finish pending rows; status-check the last pushed code SHA; the end-of-plan ledger/docs commit is not watched |
| no-commit | No watch | No watch |
| auto-commit | Watch the last pushed HEAD after the quality/fix commits | Finish pending rows; there is no new end-of-plan code commit; a ledger-only outcome follow-up is not watched |

A red (ours) pause works like the quality-gate pause in every mode; auto-commit never bypasses it.
The fix task is marked `[x]` after local verification and then committed/pushed: commit-only or
skip in ask-commit leaves the fix unpushed, keeps the row red, and pauses. The issue batch waits for the plan end in auto-commit and is shown at the phase end after
the CI watch in ask/no-commit.

## Ask-commit mode (default) — prompt protocol

After each task completes and verification passes, ask the user:

> "Task X.X.X complete, verification passing. How would you like to proceed?"

Offer these options:

1. **Commit and push** — commit + push via the `git-commit` skill in push mode, then continue to the next task.
2. **Commit only (no push)** — commit via the `git-commit` skill, then continue to the next task.
3. **Skip, continue to next task** — no commit; ask again after the next task.
4. **Skip all, commit at the end** — no commit, and **stop asking** for the rest of the plan.
   At plan completion, present the end-of-plan commit prompt below.

If the user picks option 4, remember the preference and don't prompt again until the plan is done.

### End-of-plan commit reminder (ask mode)

When all tasks are complete and there are uncommitted changes, ask:

> "All tasks complete. You have uncommitted changes. How would you like to proceed?"

1. **Commit and push** — commit + push all changes via the `git-commit` skill in push mode.
2. **Commit only (no push)** — commit all changes via the `git-commit` skill.
3. **Don't commit** — leave changes uncommitted; the user handles git manually.

---

## No-commit mode

When `--no-commit` is specified:

- ✅ Implement tasks, run verification, update the execution plan — everything as normal.
- ✅ No git operations whatsoever (no staging, commits, or pushes).
- ✅ No commit prompts.
- ✅ Session summaries note `Commit mode: no-commit — no commits made`.
- ✅ At plan completion, one informational note: "Plan complete. Commit mode was no-commit —
  changes are uncommitted."

---

## Auto-commit mode

When `--auto-commit` is specified:

- ✅ After each verified task, automatically commit + push via the `git-commit` skill in push mode.
- ✅ No prompts — fully automated. **Exception:** a quality-gate pause (🔴/🟠 finding from the
  post-phase quality step) still stops for the user's ruling; auto-commit resumes after it.
- ✅ Follow the commit message format below.
- ✅ End-of-plan: changes are already committed per-task — no additional commit action needed.


## Deliver plan execution rule

For a deliver plan, Steps with `**Red verify**` and `[spec-author]` / `[red-phase]` tasks use the
deliver plan execution rule: both evidence tasks are marked complete without committing; the
slice's green task runs `Task verify` green, promotes `[x]`, and commits the spec and implementation
together. Red verify observes expected failures only (a red-phase evidence pass, not a green test
run) and records them.

**Candidate batch override.** For a command-line deliver run, in `--auto-commit`, no batch
question is asked, nothing is filed or auto-created, and candidates stay pending in the plan/report
ledger and are listed in the report. The TUI batch remains unchanged.

**Parking commit exception.** While a task is `[~]`/blocked or the worktree has uncommitted `[~]`
leftovers, deliver may commit and push only deliver-owned plan/register/question artifacts; it must
never stage implementation files or mark a task verified, must preserve hooks, and the pushed commit
contains no code change. This is an explicit owner exception to "never commit while `[~]`"; normal
commit gating otherwise stays unchanged.

---

## Commit message format

When committing (ask mode approved, or auto-commit), use this message format. The Conventional
Commits **type comes from the task's nature** — `feat` for new capability, `fix` for a bugfix,
`test` for test-only tasks, `docs` for documentation, `refactor`/`chore` for restructuring and
plumbing — never a hardcoded `feat` for everything:

```
[type]([scope]): [task description]

- [Specific change 1]
- [Specific change 2]
- Verification: passing

Ref: plans/[feature-name]/99-execution-plan.md
Task: [X.X.X]
Refs: #12
```

`Refs: #12` lists the issues the change references (one line, comma-separated). Use the adapter's
`issue ref` output, so a fork uses `Refs: owner/repo#12`. Use `Refs`, never a closing keyword; a
closing keyword would bypass the merge/close gate.

the `git-commit` skill handles staging, the message file, and the commit/push for you. If you
commit with a plain `git commit` instead, write the message above to a file and pass it with
`-F` rather than cramming it into `-m`.
