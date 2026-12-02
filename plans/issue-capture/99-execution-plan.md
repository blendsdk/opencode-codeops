# Execution Plan: Issue Capture During Work

> **Document**: 99-execution-plan.md
> **Parent**: [Index](00-index.md)
> **Last Updated**: 2026-12-02
> **Progress**: 0/27 tasks (0%)
> **CodeOps Artifact Schema**: 1

## Overview

Write the shared capture protocol, wire the three capture points, add the content and adapter
composition tests, then run acceptance. Every phase is spec tests → red → implement → green → impl
tests → gate.

**🚨 Update this document after EACH completed task!**

---

## Implementation Phases

| Phase | Title | Tasks |
| ----- | ----- | ----- |
| 1 | Capture protocol and content tests | 7 |
| 2 | Exec-plan integration | 6 |
| 3 | Preflight and split integration | 6 |
| 4 | Adapter composition and release note | 5 |
| 5 | Acceptance | 3 |

**Total: 27 tasks across 5 phases** (no fabricated hour estimates). The phase counts and total are
the initial plan; `codeops_plan.py mark` refreshes the Progress header.

> **⚠️ EXECUTION RULE — APPLIES TO EVERY AGENT EXECUTING THIS PLAN:**
>
> The task checkboxes in the phase sections below are the **single source of truth** for progress.
> Every task line appears exactly once. Record every transition with one call:
> `python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_plan.py" mark --plan <this plan's folder> --task
> <id> --state implemented|done|blocked [--note "<reason>"]`.
> Resume by scanning top-to-bottom: the first `[~]` task first, else the first `[ ]` task.

---

## Phase 1: Capture protocol and content tests

> **Phase baseline tree**: _(recorded by the exec-plan skill before the phase's first task)_
> **Reasoning**: high — fingerprints, dedupe, state, security, and dashboard identity are correctness- and security-sensitive

### Step 1.1: Specification tests

**Reference**: 07 ST-1 … ST-12 · 03-01
**Objective**: Pin the protocol contract before the protocol exists.

- [ ] 1.1.1 [spec-author] Write ST-1 … ST-12 — `scripts/issue-capture-content.spec.test.mjs`
- [ ] 1.1.2 Red phase: run only that file; confirm every protocol case fails because the document is absent

### Step 1.2: Implementation

**Reference**: 03-01 · AR #1, #2, #3, #4, #5, #6, #7, #8, #9, #13, #14, #19, #20
**Objective**: The shared protocol and its test-map registration.

- [ ] 1.2.1 Write `_shared/issue-capture.md` — candidate model, qualification, template, fingerprints, dedupe, batch, auto-create, dashboard, security, summaries, state table (03-01)
- [ ] 1.2.2 Register both content test files in `codeops/test-map/content.json`; run `node bin/codeops-test.mjs check --strict`
- [ ] 1.2.3 Green phase: ST-1 … ST-12 pass

### Step 1.3: Implementation tests and hardening

**Reference**: 07 §Implementation · 03-01
**Objective**: Cross-file drift, links, command inventory, and state vocabulary.

- [ ] 1.3.1 Write implementation tests — `scripts/issue-capture-content.impl.test.mjs` (link targets, command inventory, state vocabulary, summary strings)
- [ ] 1.3.2 Phase gate verification

**Deliverables**:
- `_shared/issue-capture.md`; the content map entry; the two content suites
- All verification passing

**Test slices**: content.guidance, scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/issue-capture-content.spec.test.mjs --include scripts/codeops_repo.spec.test.mjs`
**Verify (gate)**: `npm run verify`

---

## Phase 2: Exec-plan integration

> **Phase baseline tree**: _(recorded by the exec-plan skill before the phase's first task)_
> **Reasoning**: medium — the capture points, ledger, and commit-mode timing on finished protocols

### Step 2.1: Specification tests

**Reference**: 07 ST-13, ST-14 · 03-02
**Objective**: Pin the capture points and the batch timing.

- [ ] 2.1.1 [spec-author] Append ST-13 and ST-14 to `scripts/issue-capture-content.spec.test.mjs`
- [ ] 2.1.2 Red phase: confirm the new cases fail

### Step 2.2: Implementation

**Reference**: 03-02 · AR #2, #12, #13, #14, #18
**Objective**: Capture points, ledger sections, TODO rewrite, summaries, and mode timing.

- [ ] 2.2.1 Edit the exec-plan skills — `skills/exec-plan/SKILL.md`, `.opencode/skills/exec-plan/execution-protocol.md`, `.opencode/skills/exec-plan/commit-modes.md` (03-02)
- [ ] 2.2.2 Green phase: ST-13 and ST-14 pass

### Step 2.3: Implementation tests and hardening

- [ ] 2.3.1 Append implementation tests: the phase order, the three mode timings, the summary strings, the TODO form
- [ ] 2.3.2 Phase gate verification

**Deliverables**:
- Exec-plan capture points, ledger, batch timing, TODO rewrite, summary lines
- All verification passing

**Test slices**: content.guidance, scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/issue-capture-content.spec.test.mjs --include scripts/codeops_repo.spec.test.mjs`
**Verify (gate)**: `npm run verify`

---

## Phase 3: Preflight and split integration

> **Phase baseline tree**: _(recorded by the exec-plan skill before the phase's first task)_
> **Reasoning**: medium — two capture points on existing skill text

### Step 3.1: Specification tests

**Reference**: 07 ST-15, ST-16 · 03-03
**Objective**: Pin the preflight qualification/re-scan rule and the split offer.

- [ ] 3.1.1 [spec-author] Append ST-15 and ST-16 to `scripts/issue-capture-content.spec.test.mjs`
- [ ] 3.1.2 Red phase: confirm the new cases fail

### Step 3.2: Implementation

**Reference**: 03-03 · AR #15, #16
**Objective**: Preflight capture/report sections and the standalone split offer.

- [ ] 3.2.1 Edit `skills/preflight/SKILL.md`, `skills/preflight/report-format.md`, `skills/assess-file-size/SKILL.md` (03-03)
- [ ] 3.2.2 Green phase: ST-15 and ST-16 pass

### Step 3.3: Implementation tests and hardening

- [ ] 3.3.1 Append implementation tests: the kind map, the report placement, the re-scan stability, the split gate
- [ ] 3.3.2 Phase gate verification

**Deliverables**:
- Preflight and split capture wired and tested
- All verification passing

**Test slices**: content.guidance, scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/issue-capture-content.spec.test.mjs --include scripts/codeops_repo.spec.test.mjs`
**Verify (gate)**: `npm run verify`

---

## Phase 4: Adapter composition and release note

> **Phase baseline tree**: _(recorded by the exec-plan skill before the phase's first task)_
> **Reasoning**: medium — composition tests on the existing harness and a release note

### Step 4.1: Adapter composition tests

**Reference**: 07 ST-17 … ST-21 · 03-01
**Objective**: Prove the protocol's command usage against the fake `gh` harness.

- [ ] 4.1.1 Add ST-17 … ST-21 to `scripts/codeops_repo.spec.test.mjs` (dashboard identity/update, create labels, trust fields, fork ref, full-body fingerprint)
- [ ] 4.1.2 Run the adapter suite; record the count

### Step 4.2: Release note and map

- [ ] 4.2.1 Add the issue-capture feature entry to `CHANGELOG.md` (no new command/schema)
- [ ] 4.2.2 Run `node bin/codeops-test.mjs check --strict`

### Step 4.3: Gate

- [ ] 4.3.1 Phase gate verification

**Deliverables**:
- Adapter composition coverage; CHANGELOG entry; map check
- All verification passing

**Test slices**: content.guidance, scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/issue-capture-content.spec.test.mjs --include scripts/codeops_repo.spec.test.mjs`
**Verify (gate)**: `npm run verify`

---

## Phase 5: Acceptance

> **Phase baseline tree**: _(recorded by the exec-plan skill before the phase's first task)_
> **Reasoning**: medium — the AC evidence table, the plan-file measurement, and the plan gate

- [ ] 5.1.1 Run the RD-09 acceptance: content + adapter suites, the AC-1…AC-14 evidence table, and a manual protocol review; record the outcomes
- [ ] 5.1.2 Measure the plan's own files against the Phase 1 baseline; judge every `assess` file; record keep-whole; report a split verdict for the user's ruling
- [ ] 5.1.3 Plan gate: `npm run verify` and `node bin/codeops-test.mjs check --strict`

**Deliverables**:
- RD-09 AC-1…AC-14 and the plan-local criteria met
- The plan's own files measured and judged
- All verification passing

**Verify (gate)**: `npm run verify`

---

## Dependencies

```
Phase 1 (protocol)
    ↓
Phase 2 (exec-plan)
    ↓
Phase 3 (preflight/split)
    ↓
Phase 4 (composition + docs)
    ↓
Phase 5 (acceptance)
```

Within each phase, Step N.1 precedes N.2 precedes N.3; tasks within a step run in order.

---

## Success Criteria

**Feature is complete when:**

1. ✅ All phases completed
2. ✅ All verification passing (`npm run verify`)
3. ✅ No warnings/errors
4. ✅ No dead code
5. ✅ Security hardened — security candidates immediate and private, no public disclosure, trusted matches only, scrubbed drafts, no secret in a persisted summary
6. ✅ Documentation updated (protocol, skills, CHANGELOG)
7. ✅ Code reviewed (post-phase reviews; the specialist check is recorded as None)
8. ✅ The plan's own new files measured against the plan-start baseline
9. ✅ Post-completion project re-analysis (handled by the exec-plan skill)
