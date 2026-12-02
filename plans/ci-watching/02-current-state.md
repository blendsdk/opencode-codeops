# Current State: CI Watching After CodeOps Pushes

> **Document**: 02-current-state.md
> **Parent**: [Index](00-index.md)

## Existing Implementation

### What Exists

- `scripts/codeops_repo.py` is the single provider adapter. It has `pipeline list`, `status`,
  `watch`, and `logs`, a required-check resolver, a scrubbing choke point, and one JSON envelope.
- `pipeline watch` polls until the required runs settle or a timeout passes. It stops immediately
  when the aggregate state is not `queued`/`running`.
- `pipeline logs --failed` writes one scrubbed full log under `$CODEOPS_TMPDIR` and returns the last
  200 lines per failed job.
- `scripts/codeops_repo_pipelines.spec.test.mjs` is the pipeline oracle; `forkFixture()` gives the
  tests an issue repository (`org/proj`) and a push repository (`me/fork`), but the pipeline mocks
  answer only for `org/proj`.
- `skills/exec-plan/` owns the per-task loop, the phase-end quality step, the findings ledger, the
  issue batch, and the commit modes. It has no CI watch point, no `## CI watches` section, and no
  `CI:` summary line.
- `skills/issues/SKILL.md` owns pending closes and calls `close-check`; it does not mention a green
  watch row.
- `_shared/issue-capture.md` owns the candidate/batch protocol and the `## Issue closes` ledger. It
  already has the `unrelated CI failure = bug` rule and the security-candidate path.

### Relevant Files

| File | Purpose | Changes Needed |
|------|---------|----------------|
| `scripts/codeops_repo.py` | Provider adapter | Push-repository runs; rules/base repository; `pipeline workflows`; `--grace`; `--lines`; `missing`/`branch`/`baseBranch`/`rulesRepository`; 30 s poll; timeout clamp; superseded/cancelled handling; 40-hex validation; failed-job paging; credential patterns; full-log tail |
| `scripts/codeops_repo_pipelines.spec.test.mjs` | Pipeline oracle | Correct the mocked repository to `me/fork`; add workflows, grace, missing, cancelled, validation, `--lines`, credential cases |
| `scripts/codeops_repo.impl.test.mjs` | Adapter impl cases | Push targeting, timeout clamp, harness env, full-flow |
| `scripts/codeops_repo_fixtures.mjs` | Fake CLI harness | Honor a passed `CODEOPS_TMPDIR`; pipeline mock paths |
| `skills/exec-plan/SKILL.md` | Execution skill | CI watching section, watch points, ledger, summary |
| `skills/exec-plan/execution-protocol.md` | Phase/plan sequence | CI watch points, session wrap-up, error handling |
| `skills/exec-plan/commit-modes.md` | Commit modes | Watch timing per mode and the fix-push rule |
| `skills/issues/SKILL.md` | Pending closes | Green watch evidence and the not-green states |
| `_shared/issue-capture.md` | Candidate/close protocol | CI failure candidate evidence and close-proof integration |
| `_shared/ci-watch.md` | New shared protocol | Owns FR-1…FR-12 |
| `scripts/ci-watch-content.spec.test.mjs` | New content oracle | Pins the protocol, wiring, ledger, attribution, security, and summary |
| `codeops/test-map/content.json` | Test map | Register the content suite |
| `README.md`, `CHANGELOG.md`, `plans/00-roadmap.md` | Release surface | Mention CI watching; mark RD-11 |

### Code Analysis

`_pipeline_status` resolves the required set and the aggregate state, then returns the runs, the
required mode, and a truncation flag. It uses `context.issue_repository` for the runs, check-runs,
statuses, and jobs, although RD-07 FR-4 says pipeline commands use the push repository. The
`forkFixture` tests pass because every fake response is keyed to `org/proj`; the defect is latent.

`_resolve_branch` returns one branch for the required set: a PR base when one exists, else the
branch head, else the push default. It does not return the base branch used for attribution, so the
caller cannot reliably find "the base branch's latest run". `_required_set` reads rules and
protection from the issue repository.

`_aggregate_state` ranks `cancelled` above `running` and `queued`, so a cancelled sibling can end a
watch while a required run is still progressing. `_fetch_runs` does not collapse duplicate names,
so an older failed run can mask a newer success for the same context.

`command_pipeline_logs` reads only the first jobs page, selects `FAILED_CONCLUSIONS` (which excludes
`cancelled`), and returns 200 lines per job. `_write_private_file` writes under
`$CODEOPS_TMPDIR` with mode 0600 but has no cleanup; the caller owns deletion. `run()` in the
fixture harness accepts only `cwd`/`noGh`, so the existing log test's `CODEOPS_TMPDIR` option is
ignored and AC-9's path assertion is weak.

`command_pipeline_watch` uses a 10-second poll, accepts any positive timeout, and returns on any
state that is not `queued`/`running`; a zero-run state or a missing required context ends the watch
before the 2-minute grace. `_validate_ref` accepts branch names for `--commit`.

## File-size verdicts

| Path | Lines | Verdict | Reason / AR |
|------|-------|---------|-------------|
| `scripts/codeops_repo.py` | 3,909 | keep-whole | One provider adapter with one envelope, one allowlist, and one scrub choke point; the user declined a split during RD-10 and the recorded reason carries forward. AR-21. |
| `scripts/codeops_repo_pipelines.spec.test.mjs` | 581 | keep-whole | One pipeline-command oracle; the cases share the fake CLI harness and the same required-run contract. AR-21. |
| `scripts/codeops_repo.impl.test.mjs` | 779 | keep-whole | One adapter implementation suite sharing the same fake CLI harness. AR-21. |
| `scripts/codeops_repo_fixtures.mjs` | 668 | under threshold | Shared test harness; no verdict. |
| `scripts/codeops_plan.py` | 651 | not touched | The watch ledger is read directly; no reader is added. AR-17, AR-21. |
| `skills/**`, `_shared/**` | — | excluded (docs-config) | Markdown protocols and skills are documentation, not source. |

New `scripts/ci-watch-content.spec.test.mjs` is created with one concern and measured at phase end.

## Gaps Identified

### Gap 1: Pipeline reads use the wrong repository for a fork

**Current Behavior:** Runs, check-runs, statuses, jobs, and logs query the issue repository. A fork
push is watched upstream and reports zero runs.
**Required Behavior:** FR-2 watches the pushed HEAD of the push repository.
**Fix Required:** AR-13, AR-23; `03-01 §Repository policy`.

### Gap 2: Required rules and base evidence are ambiguous

**Current Behavior:** `_required_set` always reads the issue repository; `_resolve_branch` returns
one branch and no base branch.
**Required Behavior:** Rules come from the PR base repository when a PR exists, otherwise the push
repository; `baseBranch` is exposed for attribution.
**Fix Required:** AR-23; `03-01 §Branch resolution`.

### Gap 3: The watcher stops before the grace and masks running runs

**Current Behavior:** `watch` returns immediately on `none`; a missing required context looks like a
failure; cancelled ranks above running.
**Required Behavior:** 2-minute grace, `missing` separate from failure, running/queued before
cancelled, 30 s poll, 30-minute clamp.
**Fix Required:** AR-14, AR-24, AR-25, AR-32, AR-42; `03-01 §Watch`.

### Gap 4: No workflow probe, no 40-hex validation, no `--lines`

**Current Behavior:** The allowlisted workflows endpoint is unused; `--commit` accepts a branch;
logs return 200 lines and the first jobs page only.
**Required Behavior:** `pipeline workflows`, 40–64 hex commits, `--lines 80`, all failed-job pages,
tail-preserving full logs.
**Fix Required:** AR-30, AR-31, AR-34, AR-40; `03-01`.

### Gap 5: CI log handling is not AC-9/AC-11 complete

**Current Behavior:** Padded bearer tokens evade the entropy exemption; the rotate warning is
emitted after the file write; the test harness ignores `CODEOPS_TMPDIR`.
**Required Behavior:** Authorization patterns redacted, warning before write, full log path
asserted under the session temp root, deleted after use.
**Fix Required:** AR-37, AR-41, AR-43; `03-01 §Logs`.

### Gap 6: exec-plan has no watch point or ledger

**Current Behavior:** No `## CI watches`, no watch point, no `CI:` summary line, no fix/candidate
handling.
**Required Behavior:** FR-1…FR-12 wired into the phase/plan/mini-plan sequence and the three commit
modes.
**Fix Required:** AR-2…AR-12; `03-02`.

### Gap 7: The close loop does not mention green CI evidence

**Current Behavior:** `close-check` proves the merge and checks, but the issues skill does not say
a green watch row is supporting evidence or that a timed-out/no-CI row is not green.
**Required Behavior:** RD-10 integration; `close-check` remains the proof.
**Fix Required:** AR-18; `03-02 §Close integration`.

## Dependencies

### Internal Dependencies

- `scripts/codeops_repo.py` pipeline read-back before the protocol tests.
- `_shared/ci-watch.md` before the exec-plan/issues wiring tests.
- The content suite before the test-map registration and acceptance evidence.
- `codeops/test-map/content.json` before the final phase gate.

### External Dependencies

- The fake `gh`/`git` harness; no live tracker or CI call.
- Python 3.8+ and Node 24 (project standard).

## Risks and Concerns

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Fork base-run comparison is limited to the push repository's base branch | Medium | Medium | Return `baseBranch`; a missing/different base run is `uncertain` and pauses, never a false fix |
| A background watcher dies across a session boundary | Medium | Medium | `watching` row plus a checkpoint status check; one row per SHA |
| A cancelled sibling masks a running required run | Medium | High | Aggregate running/queued before cancelled; test it |
| A padded bearer token enters a committed artifact | Low | High | Authorization patterns, `--lines 80`, fenced 20-line excerpt, private security path |
| The pipeline spec oracle locks in the issue-repository defect | High | High | Correct the oracle with the RD-07 FR-4 evidence; the fix is a necessary correction |
| The adapter grows past the size signal | Medium | Low | Keep-whole rationale; phase-end measurement; a split is a follow-up plan |
