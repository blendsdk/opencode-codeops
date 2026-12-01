# Execution Plan: Repo Provider Script

> **Document**: 99-execution-plan.md
> **Parent**: [Index](00-index.md)
> **Last Updated**: 2026-12-01 16:30
> **Progress**: 0/37 tasks (0%)
> **CodeOps Artifact Schema**: 1

## Overview

Build `scripts/codeops_repo.py` in five phases: CLI/provider, issue operations, pipelines, content
safety, and acceptance. Every feature phase is spec tests → red → implement → green → impl tests →
gate. The manual live smoke is a release checklist item, not a plan gate.

**🚨 Update this document after EACH completed task!**

---

## Implementation Phases

| Phase | Title | Tasks |
| ----- | ----- | ----- |
| 1 | CLI and provider | 9 |
| 2 | Issue operations | 9 |
| 3 | Pipelines | 8 |
| 4 | Content safety | 8 |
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
>
> Failure to keep the marks current means progress is invisible after crashes or handoffs.

---

## Phase 1: CLI and provider

> **Phase baseline tree**: _(recorded by the exec-plan skill)_
> **Reasoning**: high — the envelope, exit codes, provider/GHE detection, and the schema validator are foundational and security-sensitive

### Step 1.1: Specification tests

**Reference**: 07 ST-1 … ST-10 · 03-01
**Objective**: Pin the CLI, envelope, exit codes, detect/doctor, repo/GHE, and payload.

- [ ] 1.1.1 [spec-author] Write specification tests ST-1 … ST-10 — `scripts/codeops_repo.spec.test.mjs`
- [ ] 1.1.2 Red phase: run only `scripts/codeops_repo.spec.test.mjs`; confirm every case fails because the script is absent

### Step 1.2: Implementation

**Reference**: 03-01 · AR #1–#12
**Objective**: The command skeleton, the envelope, and the provider config.

- [ ] 1.2.1 Invocation/root, envelope, exit codes, payload file, and the `gh` error mapping — `scripts/codeops_repo.py`
- [ ] 1.2.2 Provider/repository detection, `repo` config, GHE host pinning, `--capture`/`enabled`, `detect` — `scripts/codeops_repo.py`
- [ ] 1.2.3 `doctor`, the ordered `result.checks`, `result.table`, and the small stdlib schema validator — `scripts/codeops_repo.py`
- [ ] 1.2.4 Per-command result shapes, the allowlist skeleton, and argv-only safety — `scripts/codeops_repo.py`
- [ ] 1.2.5 Green phase: ST-1 … ST-10 pass

### Step 1.3: Implementation tests & hardening

**Reference**: 07 §Implementation Tests · 03-01
**Objective**: Fake CLI argv, host pinning, schema subset, result shapes.

- [ ] 1.3.1 Write implementation tests — `scripts/codeops_repo.impl.test.mjs`
- [ ] 1.3.2 Phase gate verification

**Deliverables**:
- [ ] `scripts/codeops_repo.py` with the 03-01 commands
- [ ] All verification passing

**Test slices**: scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/codeops_repo.spec.test.mjs` (the first run records the observed count)
**Verify (gate)**: `npm run verify`

---

## Phase 2: Issue operations

> **Phase baseline tree**: _(recorded by the exec-plan skill)_
> **Reasoning**: high — the fingerprint, idempotent create, label read-back, trust fields, and duplicate target are data-integrity paths

### Step 2.1: Specification tests

**Reference**: 07 ST-11 … ST-22 · 03-02
**Objective**: Pin the issue read/write, fingerprint, labels, and advisory.

- [ ] 2.1.1 [spec-author] Write specification tests ST-11 … ST-22 — `scripts/codeops_repo.spec.test.mjs`
- [ ] 2.1.2 Red phase: run only `scripts/codeops_repo.spec.test.mjs`; confirm the cases fail

### Step 2.2: Implementation

**Reference**: 03-02 · AR #13–#17, #21, #24–#26, #32
**Objective**: Issue operations on the REST read path.

- [ ] 2.2.1 REST issues read, `author_association`/`external`, pull-request filtering, caps, `issue get/list/search/find` — `scripts/codeops_repo.py`
- [ ] 2.2.2 Fingerprint, idempotent create, label/provenance resolution, label read-back/body-marker fallback — `scripts/codeops_repo.py`
- [ ] 2.2.3 `issue update/comment/link/close/reopen/pin/ref`, duplicate target + marker, exit-4 reconciliation — `scripts/codeops_repo.py`
- [ ] 2.2.4 `label list` pagination, `label create`, advisory draft payload/permissions/scrubbing — `scripts/codeops_repo.py`
- [ ] 2.2.5 Green phase: ST-11 … ST-22 pass

### Step 2.3: Implementation tests & hardening

**Reference**: 07 §Implementation Tests · 03-02
**Objective**: Label drop, duplicate chain/cycle, advisory validator, marker reconciliation.

- [ ] 2.3.1 Write implementation tests — `scripts/codeops_repo.impl.test.mjs`
- [ ] 2.3.2 Phase gate verification

**Deliverables**:
- [ ] Issue operations and advisory in `scripts/codeops_repo.py`
- [ ] All verification passing

**Test slices**: scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/codeops_repo.spec.test.mjs`
**Verify (gate)**: `npm run verify`

---

## Phase 3: Pipelines

> **Phase baseline tree**: _(recorded by the exec-plan skill)_
> **Reasoning**: high — required-check resolution, external check contexts, and the watch timeout drive the fix loop and issue closure

### Step 3.1: Specification tests

**Reference**: 07 ST-23 … ST-30 · 03-03
**Objective**: Pin the pipeline commands, required checks, caps, and watch timeout.

- [ ] 3.1.1 [spec-author] Write specification tests ST-23 … ST-30 — `scripts/codeops_repo.spec.test.mjs`
- [ ] 3.1.2 Red phase: run only `scripts/codeops_repo.spec.test.mjs`; confirm the cases fail

### Step 3.2: Implementation

**Reference**: 03-03 · AR #18–#20, #31
**Objective**: Pipelines and required-check evaluation.

- [ ] 3.2.1 `pipeline list/status/watch/logs`, the run-status mapping, the watch timeout, the caps — `scripts/codeops_repo.py`
- [ ] 3.2.2 Required checks: branch resolution (PR base/head/push default), rules/protection contexts, check-runs/statuses/jobs, `required` tri-state, absent-required pending — `scripts/codeops_repo.py`
- [ ] 3.2.3 Caps and truncation; the allowlist additions (`check-runs`, `status`, `workflows`) — `scripts/codeops_repo.py`
- [ ] 3.2.4 Green phase: ST-23 … ST-30 pass

### Step 3.3: Implementation tests & hardening

**Reference**: 07 §Implementation Tests · 03-03
**Objective**: Required-set shapes, base-branch rules, caps, watch timeout.

- [ ] 3.3.1 Write implementation tests — `scripts/codeops_repo.impl.test.mjs`
- [ ] 3.3.2 Phase gate verification

**Deliverables**:
- [ ] Pipelines and required checks in `scripts/codeops_repo.py`
- [ ] All verification passing

**Test slices**: scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/codeops_repo.spec.test.mjs`
**Verify (gate)**: `npm run verify`

---

## Phase 4: Content safety

> **Phase baseline tree**: _(recorded by the exec-plan skill)_
> **Reasoning**: high — scrubbing, credential stripping, the log hard gate, the allowlist, and rate-limit classification are the security boundary

### Step 4.1: Specification tests

**Reference**: 07 ST-31 … ST-40 · 03-03
**Objective**: Pin the scrub detector, credentials, logs, rate limits, exit 4, and portability.

- [ ] 4.1.1 [spec-author] Write specification tests ST-31 … ST-40 — `scripts/codeops_repo.spec.test.mjs`
- [ ] 4.1.2 Red phase: run only `scripts/codeops_repo.spec.test.mjs`; confirm the cases fail

### Step 4.2: Implementation

**Reference**: 03-03 · AR #15, #23, #27, #29–#32
**Objective**: The safety choke point and the release floors.

- [ ] 4.2.1 Scrub detector, redacted `scrub` output, credential stripping, fingerprint-over-scrubbed — `scripts/codeops_repo.py`
- [ ] 4.2.2 Closed allowlist, numeric ids, argv-only/no-shell, the static guard — `scripts/codeops_repo.py`
- [ ] 4.2.3 CI log hard gate, byte/cap ceilings, `Retry-After`/clock seam, rate-limit 403 vs permission/SAML, exit-4 reconciliation — `scripts/codeops_repo.py`
- [ ] 4.2.4 Green phase: ST-31 … ST-40 pass

### Step 4.3: Implementation tests & hardening

**Reference**: 07 §Implementation Tests · 03-03
**Objective**: Entropy boundary, archive traversal, clock seam, Python 3.8 guard.

- [ ] 4.3.1 Write implementation tests — `scripts/codeops_repo.impl.test.mjs`
- [ ] 4.3.2 Phase gate verification

**Deliverables**:
- [ ] The safety choke point in `scripts/codeops_repo.py`
- [ ] All verification passing

**Test slices**: scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/codeops_repo.spec.test.mjs`
**Verify (gate)**: `npm run verify`

---

## Phase 5: Acceptance

> **Phase baseline tree**: _(recorded by the exec-plan skill)_
> **Reasoning**: medium — the release smoke and the documentation close-out

### Step 5.1: Acceptance

**Reference**: 07 §End-to-End · RD-07 AC 1–16 · 01 Acceptance Criteria
**Objective**: Prove the script against the fake CLI suite and the release checklist.

- [ ] 5.1.1 Run the mocked full flow in a scratch git repository; record the create/idempotent/required/scrub outcomes; record the manual live smoke checklist item for the release (not a plan gate)
- [ ] 5.1.2 Add the README provider note and the `gh` prerequisite update — `README.md` (AR #33)
- [ ] 5.1.3 Plan gate: `npm run verify` and `node bin/codeops-test.mjs check --strict` (the worktree's RD-06 red-phase spec suite is the parallel baseline, not this plan's failure)

**Deliverables**:
- [ ] RD-07 acceptance criteria 1–16 and the plan-local criteria met
- [ ] README provider note and the release checklist item
- [ ] All verification passing

**Verify (gate)**: `npm run verify`

---

## Dependencies

```
Phase 1 (CLI/provider)
    ↓
Phase 2 (issues — needs the envelope and allowlist)
    ↓
Phase 3 (pipelines — needs the issue trust/caps path)
    ↓
Phase 4 (safety — the choke point and the release floors)
    ↓
Phase 5 (acceptance)
```

Within each phase, Step N.1 precedes N.2 precedes N.3; tasks within a step run in order.

---

## Success Criteria

**Feature is complete when:**

1. ✅ All phases completed
2. ✅ All verification passing (`npm run verify`; the RD-06 parallel baseline recorded separately)
3. ✅ No warnings/errors
4. ✅ No dead code — no unused parameters, functions, classes, or modules
5. ✅ Security hardened — argv-only, credential stripping, scrubbed outbound text, the log hard gate, the closed allowlist, input bounds
6. ✅ Documentation updated (README provider note and `gh` prerequisite)
7. ✅ Code reviewed (post-phase reviews; no specialist criterion is met)
8. ✅ The plan's `00-ambiguity-register.md` is `GATE PASSED`; the auto-design ledger and the challenger are recorded
9. ✅ The manual live smoke checklist is recorded for the release
10. ✅ Post-completion project re-analysis (handled by the exec-plan skill)
