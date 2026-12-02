# Testing Strategy: CI Watching After CodeOps Pushes

> **Document**: 07-testing-strategy.md
> **Parent**: [Index](00-index.md)

## Testing Overview

### Coverage Goals

| Code type | Target |
| --------- | ------ |
| Adapter contract (pipeline read-back) | 90% of the changed branches |
| Protocol and skill content | Every FR-1…FR-12 rule and AC-1…AC-11 distinction pinned |
| Ledger/summary parsing | Every state and qualifier |
| Security | Every new redaction and temp-file rule |

No live tracker or CI call is made. The adapter suites drive the real script against fake `gh`/`git`
executables; the content suite reads the shipped Markdown.

## Test Slices & Groups

| Slice | Tier | Test Files | Sources | Depends On | Gate |
| ----- | ---- | ---------- | ------- | ---------- | ---- |
| `scripts.tooling` | task | `scripts/codeops_repo_pipelines.spec.test.mjs`, `scripts/codeops_repo.impl.test.mjs`, `scripts/codeops_repo_fixtures.mjs` | `scripts/codeops_repo.py` | `shared.schemas` | task |
| `content.guidance` | task | `scripts/ci-watch-content.spec.test.mjs` | `_shared/ci-watch.md`, `skills/exec-plan/**`, `skills/issues/**`, `_shared/issue-capture.md` | `shared.schemas` | task |
| full | release | `npm run verify` | all | all task groups | release |

Every slice has a task-tier test and a full-gate acceptance path. The content suite is registered in
`codeops/test-map/content.json`.

## Specification Test Cases

| # | Input / Scenario | Expected Output / Behavior | Source |
|---|------------------|----------------------------|--------|
| ST-1 | Fork `org/proj` + `me/fork`; `pipeline status --commit <40-hex>` with a PR base `develop` | Runs/check-runs/statuses read `/repos/me/fork/...`; rules/protection read `/repos/org/proj/...`; result `repository: me/fork`, `rulesRepository: org/proj`, `branch: develop`, `baseBranch: develop` | FR-2, AR-13, AR-23 |
| ST-2 | Same fork, direct push to `feature/x`, no PR | Rules/protection read `/repos/me/fork/...`; `branch: feature/x`; `baseBranch: main` | FR-2, AR-23 |
| ST-3 | `close-check` with a merged PR | Checks still read the issue repository; the close proof is unchanged | RD-10 FR-7, AR-23 |
| ST-4 | `pipeline workflows` with two workflows, one disabled | `total: 2`; both names/states returned; a disabled-only repository is still `not triggered`, not `no CI` | FR-3, AR-31 |
| ST-5 | `pipeline workflows` with zero workflows | `total: 0`; the protocol says `no CI` | FR-3, AR-31 |
| ST-6 | `pipeline watch --grace 2`; first poll has no runs, second has a green run | The watch waits and returns `success`, not `none` | FR-3, AR-14 |
| ST-7 | `pipeline watch --grace 2`; required `build` is missing, another run is `in_progress`, then `build` appears | The watch waits and returns the settled state, not an early `none` | FR-3, FR-7, AR-24 |
| ST-8 | Required `build` never appears; all triggered runs terminal after the grace | Result `state: none`, `missing: ["build"]`; the protocol says `not triggered`; no `Fix CI:` task | FR-3, FR-7, AR-24 |
| ST-9 | Runs `ci/test` failure (older) and success (newer) for the same commit | The newer success wins; a warning names the superseded run; state `success` | FR-2, AR-25 |
| ST-10 | Runs `ci/a` cancelled and `ci/b` in progress | State `running`, not `cancelled`; the watch does not stop early | FR-2, FR-4, AR-25 |
| ST-11 | A failed run contains a cancelled job | `pipeline logs --failed` includes the cancelled job; the platform-cancellation pattern is visible | FR-7, FR-11, AR-25 |
| ST-12 | `pipeline watch --timeout 31` | `invalid-input`; no provider call | FR-4, AR-42 |
| ST-13 | `pipeline status --commit main` | `invalid-input`; no provider call | Security, AR-30 |
| ST-14 | `pipeline logs --lines 80` on a 5,000-line job | At most 80 lines returned; `truncated: true`; the full log path is under `$CODEOPS_TMPDIR`; the file is 0600 | FR-11, AC-9, AR-40, AR-43 |
| ST-15 | A log with `Authorization: Bearer <padded-base64>` | The value is redacted; `secretTypes` includes `authorization-header`; the warning is present; the full log does not contain the value | FR-11, AC-11, AR-41 |
| ST-16 | A job listing of 150 jobs with the failed job on page 2 | The failed job is selected; the result is not silently empty | FR-11, AR-34 |
| ST-17 | Activation: `repo.enabled`, an exec-plan push, phase/plan/mini-plan points, no push/no-commit/trivial/standalone | Every activation rule, the three watch points, the end-of-plan bookkeeping exclusion, and the no-watch cases are present | FR-1, AR-2, AR-27 |
| ST-18 | Lifecycle and ledger: one watcher per SHA, background output, 30 s/60 polls/30 min, four columns, seven states, resume | The bounded lifecycle, atomic `.tmp` handshake, ledger grammar, and summary qualifiers are present | FR-4, FR-5, FR-6, AR-5, AR-26 |
| ST-19 | Zero runs: 2-minute grace, workflow probe, unreadable probe, default-branch limitation, evidence-unreadable uncertainty | `no CI` vs `not triggered` is distinguished; unreadable or partial evidence is uncertain; no run is invented | FR-3, AR-4, AR-31 |
| ST-20 | Attribution: required-set modes, infrastructure → unrelated → ours, base evidence, flaky, no re-run | The ordered rules and the infrastructure patterns are present; a bare status code is not infrastructure | FR-2, FR-7, AC-5, AC-6, AC-8, AR-23, AR-25, AR-33 |
| ST-21 | Ours: one `Fix CI:` task, local verify then push, one new watch, second red pause, scope escalation | The one-fix bound, task ids, commit-mode outcomes, and pause conditions are present | FR-8, AC-7, AR-9, AR-28, AR-35, AR-36, AR-38 |
| ST-22 | Unrelated and infrastructure outcomes | One `bug` candidate with base evidence and a fenced 20-line excerpt; infrastructure is a warning only | FR-9, FR-10, AR-10, AR-39 |
| ST-23 | Resume and timeout | One status check for a `watching`/`timed out` row; no new 30-minute watch; execution continues | FR-5, FR-6, AC-3, AC-4, AR-7 |
| ST-24 | Integration disabled with pending rows | Rows stay `watching`; summary `not watched — integration off`; no adapter call | FR-5, AR-26 |
| ST-25 | Wiring and close proof | Every owner/consumer link resolves; a green watch is supporting evidence but `close-check` remains the proof | FR-1…FR-12, AC-1…AC-11 |
| ST-26 | Summary rendering for every result, including paused and security-held outcomes | The full `CI:` line set, including plain `red (ours)` and `attribution uncertain`, is present | FR-12, AR-12 |
| ST-27 | Security scan of the shipped protocol | No raw log/eval/shell interpolation; no pipeline re-run/trigger; full log is temp-only and deleted | AC-11, AR-37 |

## Test Categories

### Specification Tests

| Test File | ST Cases Covered | Component |
|-----------|------------------|-----------|
| `scripts/codeops_repo_pipelines.spec.test.mjs` | ST-1…ST-16 | Adapter |
| `scripts/codeops_repo_close.spec.test.mjs` | ST-3 | Close proof regression |
| `scripts/ci-watch-content.spec.test.mjs` | ST-17…ST-27 | Protocol and wiring |

### Implementation Tests

| Test File | Description | Priority |
|-----------|-------------|----------|
| `scripts/codeops_repo.impl.test.mjs` | Grace seams, timeout clamp, full-flow, harness env, log path | High |

### Integration / End-to-End

The adapter spec drives the real CLI end to end through the fake harness. The content suite scans
the shipped files and the cross-references. No live provider E2E is added; a live CI run is not
deterministic and would need credentials. The RD acceptance mapping records this as a residual
limit.

## Test Data

### Fixtures Needed

- `forkFixture()` (issue `org/proj`, push `me/fork`) and `pipelineGh()` keyed to the push
  repository for runs/logs/workflows, with PR/rules responses on the right repository.
- A 40-hex commit constant for every pipeline `--commit`.
- Run fixtures for superseded, cancelled, missing-context, and grace cases.
- Job/log fixtures for pagination, 5,000-line logs, and a padded bearer token.
- Markdown fixtures for the content suite (the real shipped files).

### Mock Requirements

- Fake `gh` answers every API path; fake `git` answers detection.
- No network, no real `gh`, no live tracker mutation.

## Verification Checklist

- [ ] All specification test cases (ST-*) defined with concrete input/output pairs
- [ ] Every ST case traces to a requirement, spec doc, or AR entry
- [ ] Specification tests written BEFORE implementation
- [ ] Specification tests verified to FAIL before implementation (red phase)
- [ ] All specification tests pass after implementation (green phase)
- [ ] Implementation tests written for edge cases and internals
- [ ] All unit / integration / E2E tests pass
- [ ] No regressions in existing tests
- [ ] `npm run verify` passes; `codeops-test.mjs check --strict` reports `map ok`

## Verification Commands

| Gate | Command | Observed evidence |
|------|---------|-------------------|
| Task | `node bin/codeops-test.mjs run --gate task --baseline HEAD --include <spec-file>` | Recorded per task after the spec file exists |
| Phase | `node bin/codeops-test.mjs run --gate phase --baseline HEAD` | Phase gate log |
| Full | `npm run verify` | Full log; version parity |
| Map | `node bin/codeops-test.mjs check --strict` | `map ok` |

The adapter baseline today is 17 pipeline spec tests; the content suite starts at zero and must
grow to cover ST-17…ST-27.
