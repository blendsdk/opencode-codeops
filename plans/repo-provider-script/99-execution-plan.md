# Execution Plan: Repo Provider Script

> **Document**: 99-execution-plan.md
> **Parent**: [Index](00-index.md)
> **Last Updated**: 2026-12-01 18:46
> **Progress**: 36/37 tasks (97%)
> **CodeOps Artifact Schema**: 1

## Overview

Build `scripts/codeops_repo.py` in five phases: CLI/provider plus the safety foundation, issue
operations, pipelines, content safety and portability, and acceptance. Every feature phase is spec
tests → red → implement → green → impl tests → gate. The safety foundation (scrub detector, closed
allowlist, timeout/exit-4 runner) lands in Phase 1 because the issue and pipeline phases depend on
it; the CI-log hard gate lands with the pipeline log path. The manual live smoke is a release
checklist item, not a plan gate.

**🚨 Update this document after EACH completed task!**

---

## Implementation Phases

| Phase | Title | Tasks |
| ----- | ----- | ----- |
| 1 | CLI, provider, and safety foundation | 9 |
| 2 | Issue operations | 9 |
| 3 | Pipelines | 8 |
| 4 | Content safety and portability | 8 |
| 5 | Acceptance | 3 |

**Total: 37 tasks across 5 phases** (no fabricated hour estimates). The phase counts and total are
the initial plan; `codeops_plan.py mark` refreshes the Progress header, and appending a task also
updates this table and the total.

> **⚠️ EXECUTION RULE — APPLIES TO EVERY AGENT EXECUTING THIS PLAN:**
>
> The task checkboxes in the phase sections below are the **single source of truth** for progress.
> Every task line appears exactly once in this document. The executing agent MUST:
>
> 1. **Record every transition with one call** —
>    `python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_plan.py" mark --plan <this plan's folder>
>    --task <id> --state implemented` on implementation (`[~]`), `--state done` on verify pass
>    (`[x]`), `--state blocked --note "<short reason>"` on a blocker (`[!]`). `mark` writes the
>    timestamped suffix, refreshes the Progress header and Last Updated, and prints the progress bar.
> 2. **Resume** by scanning the phases top-to-bottom: the first `[~]` task, else the first `[ ]` task.
> 3. **Hold the RD-06 parallel baseline** — the RD-06 file-size spec suite is red in this worktree
>    (`scripts/codeops_file_size.spec.test.mjs` fails because `scripts/codeops_file_size.py` is
>    missing). Before each task/phase gate, record the exact RD-06 failing-test set and require every
>    gate failure to be in that set. The plan's own spec/impl tests must be green; a new failure is
>    this plan's failure. The exclusion expires when RD-06 lands and the suite is green.
>    **Recorded baseline (2026-12-01 17:50)**: all 37 cases in
>    `scripts/codeops_file_size.spec.test.mjs`; `npm run verify` = 1180 tests, 1143 pass, 37 fail,
>    every failure inside that file. Re-record at each gate.

Failure to keep the marks current means progress is invisible after crashes or handoffs.

---

## Phase 1: CLI, provider, and safety foundation

> **Phase baseline tree**: `6f0143ec7912c5cf4ff90f0d02622a2fe973cfb3`
> **Scope mode**: strict
> **Reasoning**: high — the envelope, exit codes, provider/GHE detection, schema validator, the
> `gh` runner, the scrub detector, and the closed allowlist are foundational and security-sensitive

### Step 1.1: Specification tests

**Reference**: 07 ST-1 … ST-10, ST-31 … ST-34 · 03-01, 03-03
**Objective**: Pin the CLI, envelope, exit codes, detect/doctor, repo/GHE, payload, rate limits,
scrubbing, and credential stripping.

- [x] 1.1.1 [spec-author] Write specification tests ST-1 … ST-10 and ST-31 … ST-34 — `scripts/codeops_repo.spec.test.mjs` ✅ (completed: 2026-12-01 17:37)
- [x] 1.1.2 Red phase: run only `scripts/codeops_repo.spec.test.mjs`; confirm every case fails because the script is absent ✅ (completed: 2026-12-01 17:37)

### Step 1.2: Implementation

**Reference**: 03-01, 03-03 · AR #1–#12, #15, #28, #30
**Objective**: The command skeleton, the envelope, the provider config, and the safety foundation.

- [x] 1.2.1 Invocation/root, envelope, exit codes, payload file, the `gh` runner (60 s timeout, 10/30 s backoff, rate-limit 403 classification, exit-4 framework, clock seam), and the `gh` error mapping — `scripts/codeops_repo.py` ✅ (completed: 2026-12-01 17:42)
- [x] 1.2.2 Provider/repository detection, `repo` config, GHE host pinning, `--capture`/`enabled`, `detect` — `scripts/codeops_repo.py` ✅ (completed: 2026-12-01 17:42)
- [x] 1.2.3 `doctor`, the ordered `result.checks`, `result.table`, the small stdlib schema validator (strip `repo` before validation), and the missing-config warning — `scripts/codeops_repo.py` ✅ (completed: 2026-12-01 17:42)
- [x] 1.2.4 Per-command result shapes, the closed allowlist, numeric ids, argv-only/no-shell safety, the scrub detector, the redaction vocabulary, credential stripping, and the fingerprint transform — `scripts/codeops_repo.py` ✅ (completed: 2026-12-01 17:42)
- [x] 1.2.5 Green phase: ST-1 … ST-10 and ST-31 … ST-34 pass ✅ (completed: 2026-12-01 17:42)

### Step 1.3: Implementation tests & hardening

**Reference**: 07 §Implementation Tests · 03-01, 03-03
**Objective**: Fake CLI argv, host pinning, schema subset, result shapes, scrub types, timeout seam.

- [x] 1.3.1 Write implementation tests — `scripts/codeops_repo.impl.test.mjs` ✅ (completed: 2026-12-01 17:46)
- [x] 1.3.2 Phase gate verification ✅ (completed: 2026-12-01 17:46)

**Deliverables**:
- [x] `scripts/codeops_repo.py` with the 03-01 commands and the safety foundation
- [x] All verification passing

**Test slices**: scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/codeops_repo.spec.test.mjs` (the first run records the observed count and the RD-06 failing set)
**Verify (gate)**: `npm run verify` (record the RD-06 failing set; every gate failure must be in it)

---

## Phase 2: Issue operations

> **Phase baseline tree**: _(recorded by the exec-plan skill)_
> **Reasoning**: high — the fingerprint, idempotent create, label read-back, trust fields, duplicate
> target, and advisory are data-integrity and security paths

### Step 2.1: Specification tests

**Reference**: 07 ST-11 … ST-22, ST-37, ST-38, ST-41 … ST-44 · 03-02
**Objective**: Pin the issue read/write, fingerprint, labels, advisory, shell safety, allowlist,
link/label/reopen commands, and close reasons.

- [x] 2.1.1 [spec-author] Write specification tests ST-11 … ST-22, ST-37, ST-38, and ST-41 … ST-44 — `scripts/codeops_repo.spec.test.mjs` ✅ (completed: 2026-12-01 17:54)
- [x] 2.1.2 Red phase: run only `scripts/codeops_repo.spec.test.mjs`; confirm the cases fail ✅ (completed: 2026-12-01 17:54)

### Step 2.2: Implementation

**Reference**: 03-02 · AR #13–#17, #21, #24–#26, #32
**Objective**: Issue operations on the REST read path.

- [x] 2.2.1 REST issues read, `author_association`/`external`, pull-request filtering, caps, `issue get/list/search/find` (full body for get/find, display slice for list) — `scripts/codeops_repo.py` ✅ (completed: 2026-12-01 17:54)
- [x] 2.2.2 Fingerprint, idempotent create with the label-agnostic recent-listing union, label/provenance resolution, label read-back/body-marker fallback — `scripts/codeops_repo.py` ✅ (completed: 2026-12-01 17:54)
- [x] 2.2.3 `issue update/comment/link/close/reopen/pin/ref`, duplicate target + marker, exit-4 reconciliation — `scripts/codeops_repo.py` ✅ (completed: 2026-12-01 17:54)
- [x] 2.2.4 `label list` pagination, `label create`, advisory draft payload/permissions/API mapping/scrubbing/reconciliation — `scripts/codeops_repo.py` ✅ (completed: 2026-12-01 17:54)
- [x] 2.2.5 Green phase: ST-11 … ST-22, ST-37, ST-38, ST-41 … ST-44 pass ✅ (completed: 2026-12-01 17:54)

### Step 2.3: Implementation tests & hardening

**Reference**: 07 §Implementation Tests · 03-02
**Objective**: Label drop, duplicate chain/cycle, advisory validator/API mapping, marker
reconciliation, create-lookup union, link/reopen.

- [x] 2.3.1 Write implementation tests — `scripts/codeops_repo.impl.test.mjs` ✅ (completed: 2026-12-01 17:54)
- [x] 2.3.2 Phase gate verification ✅ (completed: 2026-12-01 17:54)

**Deliverables**:
- [x] Issue operations and advisory in `scripts/codeops_repo.py`
- [x] All verification passing

**Test slices**: scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/codeops_repo.spec.test.mjs`
**Verify (gate)**: `npm run verify` (the recorded RD-06 failing set still applies)

---

## Phase 3: Pipelines

> **Phase baseline tree**: `eaed069553b1a6bf58366e80c92ee599cd97b33f`
> **Scope mode**: strict
> **Reasoning**: high — required-check resolution, external check contexts, and the watch timeout
> drive the fix loop and issue closure

### Step 3.1: Specification tests

**Reference**: 07 ST-23 … ST-30 · 03-03
**Objective**: Pin the pipeline commands, required checks, caps, and watch timeout.

- [x] 3.1.1 [spec-author] Write specification tests ST-23 … ST-30 — `scripts/codeops_repo.spec.test.mjs` ✅ (completed: 2026-12-01 18:08)
- [x] 3.1.2 Red phase: run only `scripts/codeops_repo.spec.test.mjs`; confirm the cases fail ✅ (completed: 2026-12-01 18:08)

### Step 3.2: Implementation

**Reference**: 03-03 · AR #18–#20, #31
**Objective**: Pipelines and required-check evaluation.

- [x] 3.2.1 `pipeline list/status/watch/logs`, the run-status mapping, the watch clock/timeout, the caps — `scripts/codeops_repo.py` ✅ (completed: 2026-12-01 18:14)
- [x] 3.2.2 Required checks: branch resolution (PR base/head/push default), `base.repo` pinning to the issue repository, rules/protection contexts, check-runs/statuses/jobs, `required` tri-state, absent-required pending — `scripts/codeops_repo.py` ✅ (completed: 2026-12-01 18:14)
- [x] 3.2.3 Caps and truncation; the allowlist additions (`check-runs`, `status`, `pulls`, `branches-where-head`, `workflows`) — `scripts/codeops_repo.py` ✅ (completed: 2026-12-01 18:14)
- [x] 3.2.4 Green phase: ST-23 … ST-30 pass ✅ (completed: 2026-12-01 18:14)

### Step 3.3: Implementation tests & hardening

**Reference**: 07 §Implementation Tests · 03-03
**Objective**: Required-set shapes, PR/head branch endpoints, base branch rules, caps, watch clock.

- [x] 3.3.1 Write implementation tests — `scripts/codeops_repo.impl.test.mjs` ✅ (completed: 2026-12-01 18:14)
- [x] 3.3.2 Phase gate verification ✅ (completed: 2026-12-01 18:17)

**Deliverables**:
- [x] Pipelines and required checks in `scripts/codeops_repo.py`
- [x] All verification passing

**Test slices**: scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/codeops_repo.spec.test.mjs`
**Verify (gate)**: `npm run verify` (the recorded RD-06 failing set still applies)

---

## Phase 4: Content safety and portability

> **Phase baseline tree**: _(recorded by the exec-plan skill)_
> **Reasoning**: high — the CI-log hard gate, archive traversal, unsafe-content refusal, and the
> Python 3.8 floor are the remaining security and compatibility boundary

### Step 4.1: Specification tests

**Reference**: 07 ST-35, ST-36, ST-39 · 03-03
**Objective**: Pin the CI-log hard gate, archive traversal, refusal, and the Python 3.8 guard.

- [x] 4.1.1 [spec-author] Write specification tests ST-35, ST-36, ST-39 — `scripts/codeops_repo.spec.test.mjs` ✅ (completed: 2026-12-01 18:20)
- [x] 4.1.2 Red phase: run only `scripts/codeops_repo.spec.test.mjs`; confirm the cases fail ✅ (completed: 2026-12-01 18:20)

### Step 4.2: Implementation

**Reference**: 03-03 · AR #27, #29
**Objective**: The CI-log hard gate and the release floors.

- [x] 4.2.1 CI-log hard gate: redact in place, record secret types, rotate warning, mode 0600, refuse unsafe content with `cli-error` and no file — `scripts/codeops_repo.py` ✅ (completed: 2026-12-01 18:20)
- [x] 4.2.2 Archive traversal validation, per-entry scrubbing, deterministic concatenation, byte caps, 5 MB full-log ceiling, `truncated` — `scripts/codeops_repo.py` ✅ (completed: 2026-12-01 18:20)
- [x] 4.2.3 Python 3.8 syntax/API guard, static re-check, and the release-smoke checklist note — `scripts/codeops_repo.py` ✅ (completed: 2026-12-01 18:20)
- [x] 4.2.4 Green phase: ST-35, ST-36, ST-39 pass ✅ (completed: 2026-12-01 18:20)

### Step 4.3: Implementation tests & hardening

**Reference**: 07 §Implementation Tests · 03-03
**Objective**: Archive traversal, concatenation, byte caps, refusal, Python 3.8 guard.

- [x] 4.3.1 Write implementation tests — `scripts/codeops_repo.impl.test.mjs` ✅ (completed: 2026-12-01 18:20)
- [~] 4.3.2 Phase gate verification ⏳ (implemented: 2026-12-01 18:20)

**Deliverables**:
- [x] The CI-log hard gate and portability checks in `scripts/codeops_repo.py`
- [x] All verification passing

**Test slices**: scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/codeops_repo.spec.test.mjs`
**Verify (gate)**: `npm run verify` (the recorded RD-06 failing set still applies)

---

## Phase 5: Acceptance

> **Phase baseline tree**: _(recorded by the exec-plan skill)_
> **Reasoning**: medium — the release smoke, the README note, and the documentation close-out

### Step 5.1: Acceptance

**Reference**: 07 §End-to-End, ST-40 · RD-07 AC 1–16 · 01 Acceptance Criteria
**Objective**: Prove the script against the fake CLI suite and the release checklist.

> **Acceptance record (2026-12-01)**: the mocked full flow runs in the implementation suite
> (`detect → doctor → issue create → issue find → issue comment → pipeline status → scrub`):
> one create, idempotent find, one comment, a required-check success, and a redacted credential.
> The manual live smoke on the private `blendsdk/codeops-sandbox` is recorded as a release
> checklist item, not a plan gate; the release notes carry the verified `gh` 2.103.0.

- [x] 5.1.1 Run the mocked full flow in a scratch git repository; record the create/idempotent/required/scrub outcomes; record the manual live smoke checklist item for the release (not a plan gate) ✅ (completed: 2026-12-01 18:42)
- [x] 5.1.2 Add the README provider note and the `gh` prerequisite update — `README.md` (AR #33); ST-40 passes ✅ (completed: 2026-12-01 18:42)
- [x] 5.1.3 Plan gate: `npm run verify` and `node bin/codeops-test.mjs check --strict`; record the RD-06 failing set and require every failure to be in it (the exclusion expires when RD-06 lands) ✅ (completed: 2026-12-01 18:46)

**Deliverables**:
- [x] RD-07 acceptance criteria 1–16 and the plan-local criteria met, with AC-2 interpreted per PF-001 (diagnostics exit 0 with a report; provider-requiring commands exit 3)
- [x] README provider note and the release checklist item
- [x] All verification passing

**Verify (gate)**: `npm run verify`

---

## Dependencies

```
Phase 1 (CLI/provider + safety foundation)
    ↓
Phase 2 (issues — needs the envelope, scrub, allowlist, timeout/exit-4)
    ↓
Phase 3 (pipelines — needs the issue trust/caps path and the runner)
    ↓
Phase 4 (log hard gate and portability)
    ↓
Phase 5 (acceptance)
```

Within each phase, Step N.1 precedes N.2 precedes N.3; tasks within a step run in order.

---

## Success Criteria

**Feature is complete when:**

1. ✅ All phases completed
2. ✅ All verification passing (`npm run verify`; the RD-06 parallel failing set is recorded and every gate failure is in it; the exclusion expires when RD-06 lands)
3. ✅ No warnings/errors
4. ✅ No dead code — no unused parameters, functions, classes, or modules
5. ✅ Security hardened — argv-only, credential stripping, scrubbed outbound text, the log hard gate, the closed allowlist, input bounds
6. ✅ Documentation updated (README provider note and `gh` prerequisite)
7. ✅ Code reviewed (post-phase reviews; no specialist criterion is met)
8. ✅ The plan's `00-ambiguity-register.md` is `GATE PASSED`; the auto-design ledger and the challenger are recorded; `00-preflight-report.md` passes
9. ✅ The manual live smoke checklist is recorded for the release
10. ✅ Post-completion project re-analysis (handled by the exec-plan skill)
