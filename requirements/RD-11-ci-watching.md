# RD-11: CI Watching After CodeOps Pushes

> **Document**: RD-11-ci-watching.md
> **Status**: Review
> **Created**: 2026-12-01
> **Project**: opencode-codeops
> **Depends On**: RD-07, RD-09
> **CodeOps Artifact Schema**: 1

---

## Feature Overview

exec-plan verifies each task locally, but the repository's CI is the final word: a different OS,
a clean checkout, a dependency the local machine happens to have. When CodeOps pushes and nobody
looks at CI, a red build is discovered later by someone else — exactly the "fixing afterwards" the
user wants to eliminate.

After exec-plan pushes, CodeOps now watches the CI runs for the pushed commit. A failure caused by
the plan's own change is fixed immediately as part of the phase; a failure that already exists on
the base branch becomes a `bug` issue candidate; an infrastructure failure (runner lost, network,
quota) is reported as a warning. Watching is bounded in time, survives a session that ends, and
never waits forever on a repository without CI.

---

## Functional Requirements

### Must Have

- [ ] **FR-1 — When.** Only when the `repo` section is enabled (RD-08) and exec-plan itself pushed:
      at each phase end and at plan end in full plans, and at the end of a mini-plan. Trivial tasks
      and standalone `git-commit` pushes are not watched. No push, no watch. (AR #39, AR #97, AR #107)
- [ ] **FR-2 — What is watched.** The runs for the pushed HEAD commit of the push repository (RD-07
      FR-4), read back from the remote after the push. Earlier runs that were superseded or
      cancelled are ignored. The required set comes from RD-07 FR-15: required checks when rules
      define them; otherwise every run the commit triggered; `unknown` when rules cannot be read,
      watched like "every run" with a warning. (AR #61, AR #78, AR #91, AR #108)
- [ ] **FR-3 — Zero runs.** When no run has appeared 2 minutes after the push, CodeOps checks
      whether the repository has workflows: none → "no CI configured" in the summary; some →
      "CI not triggered for <sha>". It never waits longer for runs that do not exist. (AR #108)
- [ ] **FR-4 — The watcher.** One watcher per pushed commit runs `codeops_repo.py pipeline watch`
      as a background shell when the host supports background commands, otherwise it is checked once
      at the next phase end. It polls every 30 seconds, stops hard after 30 minutes, writes its
      output under the session temp directory, and is stopped when the session ends. (AR #63, AR #109)
- [ ] **FR-5 — Pending watches survive.** Each watch is recorded in a `## CI watches` section of the
      plan's `05-findings.md` (`| Commit | Phase | Started | State |`, states `watching`, `green`,
      `red (ours)`, `red (unrelated)`, `red (infrastructure)`, `timed out`, `no CI`). A resumed
      session, or plan end, finishes every `watching` row with a status check. (AR #109)
- [ ] **FR-6 — Timeout.** A watch that reaches 30 minutes is recorded `timed out`, the summary says
      so, and the commit is checked again at the next phase end (or at plan end); execution
      continues. (AR #39, AR #109)
- [ ] **FR-7 — Attribution.** For each failed required run, in this order: (1) the failed step's log
      matches an infrastructure pattern (runner lost or out of space, network or DNS failure,
      registry/service unavailable, rate or quota exceeded, job cancelled by the platform) →
      **infrastructure**; (2) the same job fails the same way on the base branch's latest run →
      **unrelated**; (3) otherwise → **ours**. A flaky failure counts as ours unless step 2 shows it
      on the base branch; CodeOps never re-runs a pipeline. (AR #62, AR #77, AR #110)
- [ ] **FR-8 — Ours.** A failure from the plan's change stops forward progress (no next phase, no
      further push on top of red) and becomes a fix task in the current phase as a necessary
      correction (`<phase>.<n> Fix CI: <job> — <one-line cause>`), implemented, verified locally,
      committed and pushed under the active mode, and watched again. CodeOps pauses for the user
      only when the attribution is uncertain, the fix fails or would leave the phase's scope, or CI is
      still red after that one fix attempt. In `--auto-commit` mode this pause works like the quality
      gate's. (AR #39, AR #110, AR #121)
- [ ] **FR-9 — Unrelated.** An unrelated failure becomes a `bug` issue candidate (RD-09) with the job
      name, the base-branch run as evidence, and a trimmed log excerpt; work continues. (AR #39,
      AR #49, AR #110)
- [ ] **FR-10 — Infrastructure.** An infrastructure failure is a warning in the summary with the run
      link; no candidate, no fix task. (AR #62, AR #77)
- [ ] **FR-11 — Logs.** Failed logs come from `pipeline logs --failed` (full log to the temp
      directory, last 200 lines per failed job returned); the user sees at most the last 80 lines of
      each failed step. A credential found in a log triggers a warning to rotate it. (AR #110,
      AR #111, AR #115)
- [ ] **FR-12 — Summary.** Phase and plan summaries state the watched commit and its result
      (`green`, `red (ours) → fixed in <sha>`, `red (unrelated) → IC-n`, `infrastructure`,
      `timed out`, `no CI`, `not triggered`, `required checks unknown`). (AR #99)

### Should Have

- None.

### Won't Have (Out of Scope)

- Re-running or triggering pipelines (AR #44).
- Check-run annotations as fix input (AR #79).
- Watching pushes outside exec-plan full plans and mini-plans (AR #107).

---

## Technical Requirements

### Watch lifecycle (M)

```
push (exec-plan) → record "watching" row → background watch (or next-phase check)
  ├─ no runs after 2 min → "no CI" | "not triggered"
  ├─ all required green → "green"
  ├─ red → attribute (infrastructure → unrelated → ours)
  │     ├─ ours → fix task → push → new watch (one attempt; else pause)
  │     ├─ unrelated → bug candidate
  │     └─ infrastructure → warning
  └─ 30 min → "timed out" → re-check at next phase end / plan end
```

### Wiring (M)

- `skills/exec-plan/execution-protocol.md` and `commit-modes.md` — watch points per mode, the fix-task
  path, the pause conditions, the ledger section, summary lines.
- A shared protocol document, `_shared/ci-watch.md`, owns FR-1 … FR-12; exec-plan links to it. (AR #128)

---

## Integration Points

### With RD-07
- `pipeline list`, `status`, `watch`, `logs`; required-check resolution; caps.

### With RD-09
- Unrelated failures become `bug` candidates; summary lines.

### With RD-10
- Closing an implemented issue requires green required checks from this watch (or a fresh status).

---

## Scope Decisions

| Decision | Options Considered | Chosen | Rationale | AR Ref |
|----------|-------------------|--------|-----------|--------|
| When | Every push / phase end | Phase end and plan end, after exec-plan pushes | Bounded cost | AR #39, AR #107 |
| Which runs | Every SHA / HEAD | Pushed HEAD, superseded ignored | The pushed state is what matters | AR #108 |
| Required set | All / required | Required checks, all when none, unknown when unreadable | Match the repo's policy | AR #61, AR #78, AR #91 |
| Waiting | Foreground / background | Background when supported, else next phase end | Don't block work | AR #63 |
| Persistence | None / ledger | `## CI watches` in the ledger | Survive session end | AR #109 |
| Attribution | Heuristic / ordered | Infrastructure → unrelated → ours | Deterministic | AR #62, AR #110 |
| Red from ours | Pause / fix | One automatic fix, then pause | Few interruptions, bounded loop | AR #110, AR #121 |
| Unrelated red | Ignore / candidate | `bug` candidate | Capture while fresh | AR #39 |
| Annotations | Use / skip | Skip | User choice | AR #79 |
| Logs | Full / capped | Capped, full log in temp dir | Context and cost | AR #111 |

---

## Security Considerations

- **Data sensitivity**: CI logs may contain secrets; full logs stay in the session temp directory,
  excerpts are scrubbed before they enter a candidate, and a detected credential triggers a rotate
  warning.
- **Input validation**: commit SHAs are 40-hex; run ids positive integers.
- **Authentication & authorization**: read access suffices for watching; the fix path uses the
  normal commit and push rules of the active mode.
- **Injection risks**: log text is data (RD-10 FR-9) and never reaches a shell (RD-07 FR-23).
- **Encryption needs**: N/A.
- **Rate limiting**: one poll every 30 seconds per watched commit, at most 60 polls.
- **Infrastructure**: N/A; no service or daemon beyond the bounded background shell.

---

## Acceptance Criteria

1. [ ] With integration enabled and `--auto-commit`, a phase whose push triggers a green run records
       a `green` row and the summary says `green`; with `--no-commit`, no watch row exists.
2. [ ] A push whose commit triggers no run for 2 minutes and a repository with no workflows yields
       `no CI`; with workflows present, `not triggered`; neither waits beyond the grace period.
3. [ ] A watch still running at 30 minutes is recorded `timed out`, execution continues, and the next
       phase end performs a status check of that commit.
4. [ ] Ending the session during a watch leaves a `watching` row; resuming finishes it with a status
       check and updates the row.
5. [ ] A failed run whose log contains "The runner has received a shutdown signal" is
       `red (infrastructure)` with no candidate and no fix task.
6. [ ] A failed job that also fails the same way on the base branch's latest run is
       `red (unrelated)` and produces one `bug` candidate citing the base-branch run.
7. [ ] A failed job that passes on the base branch is `red (ours)`: a `Fix CI:` task is added to the
       current phase, no next phase starts, and after the fix push a new watch starts; if CI is red
       again, CodeOps pauses for the user.
8. [ ] With branch rules unreadable, the summary says `required checks unknown` and every triggered
       run is watched.
9. [ ] The user-facing excerpt of a 5,000-line failed step is at most 80 lines and the full log is
       under the session temp directory.
10. [ ] No pipeline re-run or trigger call is ever made.
11. [ ] Security requirements verified (scrubbed excerpts, temp-only full logs, no shell use of log
        text).
