# Findings: CI Watching After CodeOps Pushes

> **Document**: 05-findings.md
> **Parent**: [Index](00-index.md)

## Review findings

| Finding | Phase | Severity | Area | Ruling |
|---------|-------|----------|------|--------|
| RV-101 | 1 | MEDIUM | missing-context | fixed |
| RV-102 | 1 | LOW | excerpt-tail | fixed |
| RV-103 | 1 | LOW | stale-warning | fixed |
| RV-104 | 1 | LOW | grace-bound | fixed |
| RV-105 | 1 | LOW | log-bound | fixed |
| RV-106 | 1 | LOW | pr-read-warning | fixed |
| RV-107 | 1 | LOW | impl-evidence | fixed |
| RV-201 | 2 | MAJOR | plan-end-order | fixed |
| RV-202 | 2 | MAJOR | ask-phase-push | fixed |
| RV-203 | 2 | MAJOR | fix-task-mark | fixed |
| RV-204 | 2 | MAJOR | summary-grammar | fixed |
| RV-205 | 2 | MAJOR | required-set | fixed |
| RV-206 | 2 | MAJOR | integration-off | fixed |
| RV-207 | 2 | MINOR | sha-length | fixed |
| RV-208 | 2 | MINOR | atomic-output | fixed |
| RV-209 | 2 | MINOR | cross-references | fixed |
| RV-210 | 2 | MINOR | review-cap | fixed |
| RV-211 | 2 | MINOR | mini-plan-handover | fixed |
| RV-212 | 2 | MINOR | infra-patterns | fixed |
| RV-213 | 2 | MINOR | oracle-coverage | fixed |
| AR-301 | 3 | MAJOR | plan-end-hooks | fixed |
| AR-302 | 3 | MINOR | auto-commit-wording | fixed |
| AR-303 | 3 | MEDIUM | missing-context-wait | fixed |
| AR-304 | 3 | MEDIUM | zero-workflow-probe | fixed |
| AR-305 | 3 | MEDIUM | feature-base-branch | fixed |
| AR-306 | 3 | MEDIUM | evidence-unreadable | fixed |
| AR-307 | 3 | MINOR | oracle-gaps | fixed |
| AR-308 | 3 | LOW | sha-poll-exactness | fixed |
| AR-309 | 3 | LOW | roadmap-premature | fixed |

**Phase 1.** RV-101 recomputed `missing` after the job-name fallback, so a failed required job is no
longer reported as `not triggered`. RV-102 takes the newest excerpt lines when the total cap binds.
RV-103 moves the missing-context warning to the returning status/watch result, so a later success
cannot carry a stale warning. RV-104 rejects a grace longer than the timeout. RV-105 slices the raw
log tail before control stripping and scrubbing. RV-106 warns when the PR association or branch-head
read fails and the rules source falls back. RV-107 adds the grace, clamp, supersession, and
cancellation impl cases. All fixes are covered by the adapter spec/impl suites and the phase gate.

**Phase 2.** RV-201/202 define the plan-end watch target as the last pushed code SHA; the
end-of-plan ledger/docs commit is bookkeeping and is not watched. RV-203 restores the normal
two-stage mark: the fix is marked `[x]` after local verification, then committed/pushed; an
unpushed fix pauses with the row red. RV-204 adds the plain paused red, uncertain, and
security-held summary lines. RV-205 adds the required-set and run-selection rules, including the
lone-cancelled-run infrastructure case. RV-206 separates the absent-section hint from
`enabled: false` and forbids adapter calls when integration is off. RV-207 accepts 40–64 hex in the
ledger. RV-208 writes the watcher result through a `.tmp` file and renames it only on success.
RV-209 adds the missing consumer links. RV-210 treats the fix re-review as a new diff, not a third
pass over the original. RV-211 hands mini-plan watch rows to an escalated full plan. RV-212
requires provider/runner context before classifying a status code as infrastructure. RV-213 adds
the resume, integration-off, summary, security, and exact-seven-state oracle cases.

**Phase 3 acceptance.** AR-301 moves the plan-end CI watch and close-ledger write before the
end-of-plan commit, so the commit carries them; the ledger-only outcome follow-up is not watched.
AR-302 corrects the auto-commit wording. AR-303 aligns the missing-context wait with the adapter:
a missing context waits while another triggered run is active, then the 2-minute grace applies.
AR-304 records the default-branch workflow-probe limitation and keeps `no CI` for an empty probe,
with an unreadable probe as `not triggered`. AR-305 resolves the base branch from the push
repository API so a feature-branch checkout does not compare against itself. AR-306 flags an
unreadable check-run/status source as `evidenceUnreadable`; a missing context then pauses as
uncertain. AR-307 adds the zero-workflow, feature-branch, missing-plus-running, unreadable-evidence,
guarded-pattern, ledger-parse, and paused-summary cases, and removes the dead helper. AR-308 aligns
the 40–64 hex contract and records the initial status read outside the 60 polls. AR-309 clears the
premature roadmap check until 3.1.4.

## Acceptance evidence

| AC | Evidence |
|----|----------|
| AC-1 | `scripts/ci-watch-content.spec.test.mjs` ST-17/ST-25; `skills/exec-plan/SKILL.md` watch points and `--no-commit` rule; `commit-modes.md` no-watch row; adapter status/watch tests. Residual: no live green CI run. |
| AC-2 | `scripts/codeops_repo_pipelines.spec.test.mjs` workflow/grace/missing/zero-workflow cases; `_shared/ci-watch.md` §Zero runs; content ST-19. The default-branch workflow-probe limitation is recorded; no live disabled-workflow repository. |
| AC-3 | `_shared/ci-watch.md` §Lifecycle/§Ledger `timed out`; adapter timeout case; content ST-18/ST-23. Residual: the 30-minute wall-clock path is not run live. |
| AC-4 | `_shared/ci-watch.md` §Lifecycle resume rule; content ST-18; exec-plan SKILL/execution-protocol watch points. Residual: no live session boundary. |
| AC-5 | `_shared/ci-watch.md` §Attribution patterns and `red (infrastructure)`; adapter cancelled-job case; content ST-20/ST-22. Residual: no live runner-shutdown log. |
| AC-6 | `_shared/ci-watch.md` §Attribution unrelated rule; adapter PR-base and feature-branch `baseBranch` cases; `_shared/issue-capture.md` CI candidate paragraph; content ST-20/ST-22. Residual: no live base-branch run. |
| AC-7 | `_shared/ci-watch.md` §Ours; `skills/exec-plan/SKILL.md` fix rule; `commit-modes.md` fix push; content ST-21. Residual: no live red/fix/re-watch cycle. |
| AC-8 | `scripts/codeops_repo_pipelines.spec.test.mjs` `required: unknown` case; `_shared/ci-watch.md` summary `required checks unknown`; content ST-24. |
| AC-9 | `scripts/codeops_repo_pipelines.spec.test.mjs` `--lines 80` and 5,000-line log case; `scripts/codeops_repo.impl.test.mjs` full-log path/mode case; content ST-23. |
| AC-10 | `_shared/ci-watch.md` security rule; the adapter allowlist has no re-run/trigger endpoint; content ST-23. |
| AC-11 | `scripts/codeops_repo_pipelines.spec.test.mjs` authorization-bearer redaction; impl credential/path cases; `_shared/ci-watch.md` §Security; content ST-23. The adapter accepts 40–64 hex so SHA-256 repositories are usable; the ledger records the same full id. |

The residual limits are recorded: no live tracker or CI call is made by any test. The executable
halves are the adapter spec/impl suites and the shipped content oracles; a live CI run would need
credentials and a deterministic repository and is intentionally outside the automated gate.
