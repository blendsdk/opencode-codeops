# Execution Plan: Issue Capture During Work

> **Document**: 99-execution-plan.md
> **Parent**: [Index](00-index.md)
> **Last Updated**: 2026-12-02 03:48
> **Progress**: 27/27 tasks (100%)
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

> **Phase baseline tree**: `036c872f29fb033489b6fac93047dccbb2847f41`
> **Expected modifications**: `_shared/issue-capture.md`, `scripts/issue-capture-content.spec.test.mjs`, `scripts/issue-capture-content.impl.test.mjs`, `codeops/test-map/content.json`, `codeops/file-size-decisions.md`, `skills/exec-plan/SKILL.md`, `skills/preflight/SKILL.md`, `skills/assess-file-size/SKILL.md` (one protocol-link line each), `plans/issue-capture/**`
> **Scope mode**: strict
> **Reasoning**: high — fingerprints, dedupe, state, security, and dashboard identity are correctness- and security-sensitive

### Step 1.1: Specification tests

**Reference**: 07 ST-1 … ST-12 · 03-01
**Objective**: Pin the protocol contract before the protocol exists.

- [x] 1.1.1 [spec-author] Write ST-1 … ST-12 — `scripts/issue-capture-content.spec.test.mjs` ✅ (completed: 2026-12-02 01:59; ST-1…12 written (12 groups, 36 cases); suite loads)
- [x] 1.1.2 Red phase: run only that file; confirm every protocol case fails because the document is absent ✅ (completed: 2026-12-02 01:59; red confirmed: 35 fail, 1 negative guard passes; protocol absent)

### Step 1.2: Implementation

**Reference**: 03-01 · AR #1, #2, #3, #4, #5, #6, #7, #8, #9, #13, #14, #19, #20
**Objective**: The shared protocol and its test-map registration.

- [x] 1.2.1 Write `_shared/issue-capture.md` — capture gate, candidate model, qualification, hand-off template with FR-5 priority labels and FR-7 repository templates, fingerprints, dedupe with FR-13 close and the regression chain, batch, auto-create, dashboard marker/label, security (row-less), summaries, state table (03-01) ✅ (completed: 2026-12-02 02:00; protocol + 3 link lines; 36/36 spec cases pass)
- [x] 1.2.2 Register the spec content test in `codeops/test-map/content.json`; run `node bin/codeops-test.mjs check --strict` ✅ (completed: 2026-12-02 02:05; content map registered; check --strict ok; full gate PASS (full-on-path))
- [x] 1.2.3 Green phase: ST-1 … ST-12 pass (run the spec file directly if the impl file is not registered yet) ✅ (completed: 2026-12-02 02:05; green: 36/36 spec cases pass)

### Step 1.3: Implementation tests and hardening

**Reference**: 07 §Implementation · 03-01
**Objective**: Cross-file drift, links, command inventory, and state vocabulary.

- [x] 1.3.1 Write implementation tests — `scripts/issue-capture-content.impl.test.mjs` (link targets, command inventory, state vocabulary, summary strings); register the impl file in `codeops/test-map/content.json` when it exists; run `check --strict` again ✅ (completed: 2026-12-02 02:08; impl suite 43/43; map check ok; full gate PASS)
- [x] 1.3.2 Phase gate verification ✅ (completed: 2026-12-02 02:10; phase gate npm run verify PASS)

**Deliverables**:
- `_shared/issue-capture.md`; the content map entry; the two content suites
- All verification passing

**Test slices**: content.guidance, scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/issue-capture-content.spec.test.mjs --include scripts/codeops_repo.spec.test.mjs`
**Verify (gate)**: `npm run verify`

---

## Phase 2: Exec-plan integration

> **Phase baseline tree**: `c167b71dd9e0717cdc9572a5fcc6bfec69c3229b`
> **Expected modifications**: `skills/exec-plan/SKILL.md`, `skills/exec-plan/execution-protocol.md`, `skills/exec-plan/commit-modes.md`, `scripts/issue-capture-content.spec.test.mjs`, `scripts/issue-capture-content.impl.test.mjs`, `.opencode/skills/**` (installer refresh), `codeops/file-size-decisions.md`, `plans/issue-capture/**`
> **Scope mode**: strict
> **Reasoning**: medium — the capture points, ledger, and commit-mode timing on finished protocols

### Step 2.1: Specification tests

**Reference**: 07 ST-13, ST-14 · 03-02
**Objective**: Pin the capture points and the batch timing.

- [x] 2.1.1 [spec-author] Append ST-13 and ST-14 to `scripts/issue-capture-content.spec.test.mjs` ✅ (completed: 2026-12-02 02:31; ST-13/14 appended (6 cases))
- [x] 2.1.2 Red phase: confirm the new cases fail ✅ (completed: 2026-12-02 02:31; red: 6 new cases fail; 42 existing pass)

### Step 2.2: Implementation

**Reference**: 03-02 · AR #2, #12, #13, #14, #18
**Objective**: Capture points, ledger sections, TODO rewrite, summaries, and mode timing.

- [x] 2.2.1 Edit the exec-plan skills — `skills/exec-plan/SKILL.md`, `skills/exec-plan/execution-protocol.md`, `skills/exec-plan/commit-modes.md`; refresh `.opencode/` only through the installer (03-02) ✅ (completed: 2026-12-02 02:32; 3 exec-plan skill sources + installer refresh)
- [x] 2.2.2 Green phase: ST-13 and ST-14 pass ✅ (completed: 2026-12-02 02:32; green: ST-13/14 pass; spec 48/48)

### Step 2.3: Implementation tests and hardening

- [x] 2.3.1 Append implementation tests: the phase order, the three mode timings (no end-of-plan commit in auto), the `repo.enabled`/`--capture` gate, the summary strings, the TODO form ✅ (completed: 2026-12-02 02:36; cross-file impl suite 61/61; task gate PASS)
- [x] 2.3.2 Phase gate verification ✅ (completed: 2026-12-02 02:39; phase gate npm run verify PASS (1476 tests))

**Deliverables**:
- Exec-plan capture points, ledger, batch timing, TODO rewrite, summary lines
- All verification passing

**Test slices**: content.guidance, scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/issue-capture-content.spec.test.mjs --include scripts/codeops_repo.spec.test.mjs`
**Verify (gate)**: `npm run verify`

---

## Phase 3: Preflight and split integration

> **Phase baseline tree**: `4d95631788877bff89ba7a7c3be99ae227b2ea84`
> **Expected modifications**: `skills/preflight/SKILL.md`, `skills/preflight/report-format.md`, `skills/assess-file-size/SKILL.md`, `scripts/issue-capture-content.spec.test.mjs`, `scripts/issue-capture-content.impl.test.mjs`, `.opencode/skills/**` (installer refresh), `codeops/file-size-decisions.md`, `plans/issue-capture/**`
> **Scope mode**: strict
> **Reasoning**: medium — two capture points on existing skill text

### Step 3.1: Specification tests

**Reference**: 07 ST-15, ST-16 · 03-03
**Objective**: Pin the preflight qualification/re-scan rule and the split offer.

- [x] 3.1.1 [spec-author] Append ST-15 and ST-16 to `scripts/issue-capture-content.spec.test.mjs` ✅ (completed: 2026-12-02 02:52; ST-15/16 appended (8 cases))
- [x] 3.1.2 Red phase: confirm the new cases fail ✅ (completed: 2026-12-02 02:52; red: 8 new cases fail; 49 existing pass)

### Step 3.2: Implementation

**Reference**: 03-03 · AR #15, #16
**Objective**: Preflight capture/report sections and the standalone split offer.

- [x] 3.2.1 Edit `skills/preflight/SKILL.md`, `skills/preflight/report-format.md`, `skills/assess-file-size/SKILL.md` (03-03) ✅ (completed: 2026-12-02 02:53; preflight + report + split skill sources; installer refresh)
- [x] 3.2.2 Green phase: ST-15 and ST-16 pass ✅ (completed: 2026-12-02 02:53; green: ST-15/16 pass; spec 57/57)

### Step 3.3: Implementation tests and hardening

- [x] 3.3.1 Append implementation tests: the kind map, the `repo.enabled` gate, the report placement, the security row-less/unknown-visibility/no-SECURITY.md rules, the re-scan stability, the split gate ✅ (completed: 2026-12-02 02:56; preflight/split impl suite 74/74; task gate PASS)
- [x] 3.3.2 Phase gate verification ✅ (completed: 2026-12-02 02:58; phase gate npm run verify PASS (1489 tests))

**Deliverables**:
- Preflight and split capture wired and tested
- All verification passing

**Test slices**: content.guidance, scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/issue-capture-content.spec.test.mjs --include scripts/codeops_repo.spec.test.mjs`
**Verify (gate)**: `npm run verify`

---

## Phase 4: Adapter composition and release note

> **Phase baseline tree**: `08648790dc0d9a78397d7daacb7f199559b46f6f`
> **Expected modifications**: `scripts/codeops_repo.spec.test.mjs`, `CHANGELOG.md`, `codeops/file-size-decisions.md`, `plans/issue-capture/**`
> **Scope mode**: strict
> **Reasoning**: medium — composition tests on the existing harness and a release note

### Step 4.1: Adapter composition tests

**Reference**: 07 ST-17 … ST-21 · 03-01
**Objective**: Prove the protocol's command usage against the fake `gh` harness.

- [x] 4.1.1 Add ST-17 … ST-21 to `scripts/codeops_repo.spec.test.mjs` (dashboard marker/label scan + fingerprint fallback, create labels incl. priority, trust fields/injection, fork ref, full-body fingerprint, close `--duplicate-of`) ✅ (completed: 2026-12-02 03:21; ST-17…21 added)
- [x] 4.1.2 Run the adapter suite; record the count ✅ (completed: 2026-12-02 03:21; adapter suite 108/108 pass)

### Step 4.2: Release note and map

- [x] 4.2.1 Add the issue-capture feature entry to `CHANGELOG.md` (no new command/schema) ✅ (completed: 2026-12-02 03:21; Unreleased issue-capture feature entry)
- [x] 4.2.2 Run `node bin/codeops-test.mjs check --strict` ✅ (completed: 2026-12-02 03:21; map check --strict ok)

### Step 4.3: Gate

- [x] 4.3.1 Phase gate verification ✅ (completed: 2026-12-02 03:23; phase gate npm run verify PASS (1495 tests))

**Deliverables**:
- Adapter composition coverage; CHANGELOG entry; map check
- All verification passing

**Test slices**: content.guidance, scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/issue-capture-content.spec.test.mjs --include scripts/codeops_repo.spec.test.mjs`
**Verify (gate)**: `npm run verify`

---

## Phase 5: Acceptance

> **Phase baseline tree**: `c625bcecc0cc3d65b5d2f8f01261995f91704050`
> **Expected modifications**: `plans/issue-capture/**`, `codeops/file-size-decisions.md`, `.opencode/skills/**` (installer refresh), `CHANGELOG.md`
> **Scope mode**: strict
> **Reasoning**: medium — the AC evidence table, the plan-file measurement, and the plan gate

- [x] 5.1.1 Run the RD-09 acceptance: content + adapter suites, the AC-1…AC-14 evidence table, and a manual protocol review. Include AC-1 (integration off), AC-12 (marker+label dashboard lookup, fingerprint fallback), AC-13 (no display cap; every candidate), FR-5/FR-7/FR-13 coverage, the security row-less placeholder, and the data-not-instructions rule; record the outcomes ✅ (completed: 2026-12-02 03:46; AC-1…14 evidence table recorded; manual protocol review)
- [x] 5.1.2 Measure the plan's own files against the Phase 1 baseline; judge every `assess` file; record keep-whole; report a split verdict for the user's ruling ✅ (completed: 2026-12-02 03:46; plan files measured; spec/impl keep-whole; adapter spec split deferred to follow-up)
- [x] 5.1.3 Plan gate: `npm run verify` and `node bin/codeops-test.mjs check --strict` ✅ (completed: 2026-12-02 03:48; plan gate npm run verify PASS (1495 tests); map ok)

**Deliverables**:
- RD-09 AC-1…AC-14 and the plan-local criteria met
- The plan's own files measured and judged
- All verification passing

**Verify (gate)**: `npm run verify`

---

## Acceptance Evidence

> **Date**: 2026-12-02
> **Plan gate**: `npm run verify` PASS (1495/1495); `node bin/codeops-test.mjs check --strict` = `map ok`
> **Content suites**: 75/75; **Adapter suite**: 108/108
> **Manual review**: protocol sections, security row-less rule, dashboard identity, no-display-cap batch, FR-5/FR-7/FR-13 coverage, and the data-not-instructions rule re-read against 03-01.

### RD-09 acceptance criteria

| AC | Evidence | Outcome |
|----|----------|---------|
| AC-1 | Content ST-1/ST-13/ST-15/ST-16 gates; the adapter's `require_capture` exit-3 case | ✅ |
| AC-2 | Content ST-2 qualification and ST-3 hand-off template; manual protocol review | ✅ |
| AC-3 | Content ST-10 candidate table; adapter scrubbing suite; ST-12 error handling | ✅ |
| AC-4 | Content ST-9 security rules; adapter advisory suite; manual security review | ✅ |
| AC-5 | Content ST-5 dedupe (open, completed, not planned, duplicate, null, chain); adapter find/create/close cases | ✅ |
| AC-6 | Content ST-6 batch and ST-14 mode timing; manual protocol review | ✅ |
| AC-7 | Content ST-6 declined/deferred rules; manual protocol review | ✅ |
| AC-8 | Content ST-7 auto-create opt-in, private visibility, fail-closed public | ✅ |
| AC-9 | Content ST-10/ST-12 exit-3 handling; adapter provider-skip case | ✅ |
| AC-10 | Content ST-10 exit-4 idempotent retry; adapter timed-out create retry case | ✅ |
| AC-11 | Content ST-2 TODO/FIXME candidate and exact `issue ref` rewrite | ✅ |
| AC-12 | Content ST-8 dashboard rules; adapter ST-17 marker/label scan, `labels=codeops`/`state=all`, fingerprint fallback | ✅ |
| AC-13 | Content ST-6 no display cap; every candidate; lookup rounds of 20; manual review | ✅ |
| AC-14 | Content ST-9/ST-12 security rules; adapter scrub/trust/body-file cases; ST-19 injection case | ✅ |

### Plan-local criteria

| # | Criterion | Evidence | Outcome |
|---|-----------|----------|---------|
| 1 | Protocol owns FR-2…21; every skill links; no restatement | ST-1; impl link drift | ✅ |
| 2 | Ledger columns and base states; security row-less placeholder | ST-10; ST-9; impl bans | ✅ |
| 3 | Fingerprint algorithm, three vectors, path rule, scrubbed parity | ST-4 (adapter-computed vectors); impl state vocabulary | ✅ |
| 4 | Dedupe states, trusted matches, regression chain, concurrent close | ST-5; adapter close/find cases | ✅ |
| 5 | Continuous batch, no cap, lookup rounds, close action, security separate, defer | ST-6; manual review | ✅ |
| 6 | Dashboard marker + label, fallback, regenerate, excludes self/security, pin/recreate approval | ST-8; adapter ST-17 | ✅ |
| 7 | Capture points gated, `--capture`, explicit create exempt, mode timing | ST-13/ST-14/ST-15/ST-16 | ✅ |
| 8 | TODO/FIXME exact `issue ref` and follow-up commit | ST-2; manual review | ✅ |
| 9 | Fixed summaries; no security title/evidence | ST-11; impl summary drift | ✅ |
| 10 | FR-5 priority labels and FR-7 repository templates wired and tested | ST-3; adapter ST-18 | ✅ |
| 11 | Content and adapter suites pass; `npm run verify`; plan files measured | 75/75 + 108/108; 1495/1495; file-size section | ✅ |

### File-size measurement (Phase 1 baseline)

| Path | Status | Lines | Verdict |
|------|--------|-------|---------|
| `scripts/issue-capture-content.spec.test.mjs` | current | 1,079 | keep-whole (row 1,041) |
| `scripts/issue-capture-content.impl.test.mjs` | current | 449 | keep-whole (row 366) |
| `scripts/codeops_repo.spec.test.mjs` | assess | 3,173 | **split proposed** — a `*.spec.test.*` oracle, so no record during the plan; a follow-up mini-plan is offered at plan end for the user's ruling |
| `scripts/discovery-content.spec.test.mjs` | under-threshold | 189 | none |
| `_shared/issue-capture.md`, `skills/**`, `CHANGELOG.md`, `codeops/test-map/**`, `plans/**` | excluded | — | none (docs/config) |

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
5. ✅ Security hardened — security candidates immediate, private, row-less, no public disclosure, unknown visibility fails closed, trusted matches only, tracker text treated as data, scrubbed drafts, no secret in a persisted summary
6. ✅ Requirement coverage — FR-5 priority labels, FR-7 repository templates, FR-13 concurrent close, the marker+label dashboard lookup, and the no-display-cap batch are implemented and tested
7. ✅ Documentation updated (protocol, skills, CHANGELOG); only tracked `skills/` sources are edited and the `.opencode/` install is refreshed through the installer
8. ✅ Code reviewed (post-phase reviews; the specialist check is recorded as None)
9. ✅ The plan's own new files measured against the plan-start baseline
10. ✅ Post-completion project re-analysis (handled by the exec-plan skill)
