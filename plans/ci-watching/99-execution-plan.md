# Execution Plan: CI Watching After CodeOps Pushes

> **Document**: 99-execution-plan.md
> **Parent**: [Index](00-index.md)
> **Last Updated**: 2026-12-02 17:36
> **Progress**: 20/20 tasks (100%)
> **CodeOps Artifact Schema**: 1

## Overview

Implement RD-11 in three phases: the adapter CI read-back, the shared CI-watch protocol and its
exec-plan/issues wiring, and the acceptance evidence. Every phase is specification-first: the
oracle is written and run red before implementation.

**🚨 Update this document after EACH completed task!**

---

## Implementation Phases

| Phase | Title | Tasks |
| ----- | ----- | ----- |
| 1 | Adapter CI read-back | 8 |
| 2 | CI-watch protocol and wiring | 8 |
| 3 | Acceptance and evidence | 4 |

**Total: 20 tasks across 3 phases** (no fabricated hour estimates)

> **⚠️ EXECUTION RULE — APPLIES TO EVERY AGENT EXECUTING THIS PLAN:**
>
> The task checkboxes below are the single source of truth for progress. Every transition uses one
> `codeops_plan.py mark` call: `implemented` on `[~]`, `done` on `[x]` only after verify, `blocked`
> on `[!]` with a short note. Only `[x]` counts as complete.

---

## Phase 1: Adapter CI Read-Back

> **Phase baseline tree**: _(recorded by exec-plan from the phase-start snapshot)_
> **Reasoning**: high — provider targeting, async watch states, and security-sensitive logs.

### Step 1.1: Specification tests

**Reference**: [03-01](03-01-adapter-ci-readback.md) · [07](07-testing-strategy.md) ST-1…ST-16 · AR-13, 14, 23, 24, 25, 30, 31, 32, 34, 40, 41, 42, 43
**Objective**: Pin the adapter read-back before it changes.

- [x] 1.1.1 [spec-author] Add the pipeline spec cases and correct the fork fixture paths — `scripts/codeops_repo_pipelines.spec.test.mjs`, `scripts/codeops_repo_fixtures.mjs` ✅ (completed: 2026-12-02 16:22; spec cases added; fork paths corrected)
- [x] 1.1.2 Run the spec cases and record the red result — expected failures only ✅ (completed: 2026-12-02 16:22; red: 27 expected failures from the issue-repo read and missing options)

> Mark spec-test tasks `[spec-author]`; the session writes them inline.

**Deliverables**:
- [ ] The pipeline oracle asserts push-repository runs, PR-base rules, workflows, grace, missing contexts, cancelled ordering, 40-hex validation, `--lines 80`, failed-job paging, credential redaction, full-log path, and timeout clamp.

**Task verify**: `node --test scripts/codeops_repo_pipelines.spec.test.mjs`
**Task verify evidence**: 17 tests observed on 2026-12-02 before the new cases; updated after 1.1.1.
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 1.2: Implementation

**Reference**: [03-01](03-01-adapter-ci-readback.md) §Repository policy, §Status and watch, §Watch, §Superseded and cancelled, §Workflow probe, §Logs, §Commit validation
**Objective**: Make the red cases green with the smallest adapter change.

- [x] 1.2.1 Implement the repository policy, branch/base results, and 40-hex validation — `scripts/codeops_repo.py` ✅ (completed: 2026-12-02 16:25)
- [x] 1.2.2 Implement the grace/missing/cancelled/30-second/clamp watch behavior — `scripts/codeops_repo.py` ✅ (completed: 2026-12-02 16:25)
- [x] 1.2.3 Implement workflows, failed-job paging, `--lines`, tail-preserving logs, credential patterns, and the warning order — `scripts/codeops_repo.py` ✅ (completed: 2026-12-02 16:25)
- [x] 1.2.4 Run the spec cases green — `scripts/codeops_repo_pipelines.spec.test.mjs` ✅ (completed: 2026-12-02 16:25)

**Deliverables**:
- [ ] Every ST-1…ST-16 adapter expectation passes; `close-check` regression stays green.
- [ ] No live provider call.

**Task verify**: `node --test scripts/codeops_repo_pipelines.spec.test.mjs`
**Task verify evidence**: recorded after 1.2.4.
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 1.3: Implementation tests and hardening

**Reference**: [07](07-testing-strategy.md) §Implementation Tests · AR-42, 43
**Objective**: Cover the internals the spec suite leaves open.

- [x] 1.3.1 Add impl cases for the grace seam, timeout clamp, harness `CODEOPS_TMPDIR`, and the end-to-end flow — `scripts/codeops_repo.impl.test.mjs`, `scripts/codeops_repo_fixtures.mjs` ✅ (completed: 2026-12-02 16:28; impl edge cases pass)
- [x] 1.3.2 Run the phase gate, full `npm run verify`, and the file-size check — record the verdicts ✅ (completed: 2026-12-02 16:37; phase gate PASS; full verify PASS)

**Deliverables**:
- [ ] Phase gate and full verify pass.
- [ ] `scripts/codeops_repo.py` keep-whole measurement recorded at phase end; no split without a user ruling.

**Task verify**: `node --test scripts/codeops_repo.impl.test.mjs`
**Task verify evidence**: recorded after 1.3.1.
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

---

## Phase 2: CI-Watch Protocol and Wiring

> **Phase baseline tree**: _(recorded by exec-plan from the phase-start snapshot)_
> **Reasoning**: high — the protocol owns every RD-11 behavior and the fix loop.

### Step 2.1: Content specification tests

**Reference**: [03-02](03-02-ci-watch-protocol.md) · [07](07-testing-strategy.md) ST-17…ST-27 · AR-2…12, 18, 26…29, 33, 35…39
**Objective**: Pin the shipped protocol and wiring before they exist.

- [x] 2.1.1 [spec-author] Write the content oracle for activation, watch points, ledger grammar, zero runs, attribution, fix/candidate/infra, logs, summary, close, security, and wiring — `scripts/ci-watch-content.spec.test.mjs` ✅ (completed: 2026-12-02 16:49; content oracle written)
- [x] 2.1.2 Run the content oracle and record the red result — expected failures only ✅ (completed: 2026-12-02 16:49; red: 16/16 content cases fail before the protocol exists)

**Deliverables**:
- [ ] Every ST-17…ST-27 case is a concrete assertion over the shipped Markdown.

**Task verify**: `node --test scripts/ci-watch-content.spec.test.mjs`
**Task verify evidence**: recorded after 2.1.1.
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 2.2: Protocol and wiring

**Reference**: [03-02](03-02-ci-watch-protocol.md) §Activation, §Lifecycle, §Ledger, §Attribution, §Ours, §Unrelated, §Infrastructure, §Logs, §Summary, §Close integration, §Security
**Objective**: Implement the shipped behavior in one owner document and wire the existing skills.

- [x] 2.2.1 Write `_shared/ci-watch.md` with FR-1…FR-12 and the exact rules — `_shared/ci-watch.md` ✅ (completed: 2026-12-02 16:50)
- [x] 2.2.2 Wire the exec-plan watch points, phase/plan order, commit modes, and summary — `skills/exec-plan/SKILL.md`, `execution-protocol.md`, `commit-modes.md` ✅ (completed: 2026-12-02 16:50)
- [x] 2.2.3 Wire the issues close evidence, the issue-capture CI candidate, README, and CHANGELOG — `skills/issues/SKILL.md`, `_shared/issue-capture.md`, `README.md`, `CHANGELOG.md` ✅ (completed: 2026-12-02 16:50)
- [x] 2.2.4 Run the content oracle green — `scripts/ci-watch-content.spec.test.mjs` ✅ (completed: 2026-12-02 16:50)

**Deliverables**:
- [ ] `_shared/ci-watch.md` owns every rule; the skills link to it without restating it.
- [ ] No watch in `--no-commit` or without a push; one fix attempt; the seven-state ledger; the fixed summary.

**Task verify**: `node --test scripts/ci-watch-content.spec.test.mjs`
**Task verify evidence**: recorded after 2.2.4.
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 2.3: Implementation tests and hardening

**Reference**: [07](07-testing-strategy.md) §Implementation Tests · AR-26, 37, 39
**Objective**: Cover the content edges that a single oracle pass can miss.

- [x] 2.3.1 Add content impl cases for the fence, seven-state grammar, summary qualifiers, and cross-reference links — `scripts/ci-watch-content.impl.test.mjs` ✅ (completed: 2026-12-02 16:50; content impl edges pass)
- [x] 2.3.2 Run the phase gate, full `npm run verify`, and the file-size check — record the verdicts ✅ (completed: 2026-12-02 16:55; phase gate PASS; full verify PASS)

**Deliverables**:
- [ ] Phase gate and full verify pass.
- [ ] The new content test is measured at phase end.

**Task verify**: `node --test scripts/ci-watch-content.impl.test.mjs`
**Task verify evidence**: recorded after 2.3.1.
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

---

## Phase 3: Acceptance and Evidence

> **Phase baseline tree**: _(recorded by exec-plan from the phase-start snapshot)_
> **Reasoning**: high — release/acceptance gate.

### Step 3.1: Acceptance

**Reference**: RD-11 AC-1…AC-11 · [07](07-testing-strategy.md) · AR-1…43
**Objective**: Prove the RD is delivered and leave durable evidence.

- [x] 3.1.1 Register the content suites in the test map and run the strict map check — `codeops/test-map/content.json` ✅ (completed: 2026-12-02 17:14; content suites registered; map ok)
- [x] 3.1.2 Record the AC-1…AC-11 evidence map and the review outcomes — `plans/ci-watching/05-findings.md` ✅ (completed: 2026-12-02 17:14; AC-1..AC-11 evidence map recorded)
- [x] 3.1.3 Run one independent acceptance review on the full phase diff; fix or record every material finding ✅ (completed: 2026-12-02 17:30; AR-301..309 fixed; targeted 97/97 + impl 30/30; content 21/21)
- [x] 3.1.4 Run the final full verify, mark RD-11 Done on the roadmap, and complete the plan — `plans/00-roadmap.md` ✅ (completed: 2026-12-02 17:36; final full verify PASS; roadmap RD-11 Done)

**Deliverables**:
- [ ] AC-1…AC-11 each cite an executable test or a content contract with its residual limit.
- [ ] `npm run verify` passes; `node bin/codeops-test.mjs check --strict` reports `map ok`.
- [ ] Roadmap RD-11 is Done.

**Task verify**: `node bin/codeops-test.mjs check --strict`
**Verify (gate)**: `npm run verify`
**Verify**: `npm run verify`

---

## Dependencies

```text
Phase 1 (adapter read-back)
    ↓
Phase 2 (protocol and wiring)
    ↓
Phase 3 (acceptance)
```

---

## Success Criteria

1. ✅ All phases completed and marked.
2. ✅ Full `npm run verify` passes.
3. ✅ The test map is strict-valid.
4. ✅ Every RD-11 AC has evidence or a recorded residual limit.
5. ✅ No live tracker/CI call in any test.
6. ✅ Security review covers log redaction, temp paths, and shell safety.
7. ✅ Documentation and CHANGELOG updated.
8. ✅ Roadmap RD-11 Done.
