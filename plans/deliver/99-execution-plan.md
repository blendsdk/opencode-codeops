# Execution Plan: deliver — Take a Tracker Issue Through CodeOps

> **Document**: 99-execution-plan.md
> **Parent**: [Index](00-index.md)
> **Last Updated**: 2026-12-21 15:40
> **Progress**: 0/51 tasks (0%)
> **CodeOps Artifact Schema**: 1

## Overview

Implement RD-13 across six phases: adapter reads + `pr create` + comment dedupe; deterministic
deliver/workspace helpers and plan discovery; `/deliver` command and plugin registration; the
deliver skill; coordinated skill/shared wiring and docs; final acceptance. Every feature phase
follows the mandatory specification-first ordering `spec tests → red → implement → green → impl
tests → verify`.

**🚨 Update this document after EACH completed task!**

**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Task verify evidence**: the docs-only authoring diff selected no groups; include smoke
`--include scripts/codeops_repo.spec.test.mjs` ran `scripts.tooling` and passed (2026-12-21); full
verify passed on the prior tree with 1,758 tests and version `5.2.0`.
**Phase verify**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Gate verify**: `npm run verify`

## Implementation Phases

| Phase | Title | Tasks |
|-------|-------|-------|
| 1 | Adapter deliver extensions and comment safety | 9 |
| 2 | Deterministic deliver helpers and plan discovery | 12 |
| 3 | `/deliver` command and plugin registration | 7 |
| 4 | Deliver skill and protocol | 8 |
| 5 | Skill wiring, shared contracts, and docs | 12 |
| 6 | Acceptance and evidence | 3 |

**Total: 51 tasks across 6 phases** (no fabricated hour estimates)

> **⚠️ EXECUTION RULE — APPLIES TO EVERY AGENT EXECUTING THIS PLAN:**
>
> The task checkboxes in the phase sections below are the **single source of truth** for progress.
> Every task line appears exactly once in this document. The executing agent MUST:
>
> 1. Record every transition with one call:
>    `python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_plan.py" mark --plan <this plan's folder>
>    --task <id> --state implemented` on implementation (`[~]`), `--state done` on verify pass
>    (`[x]`), or `--state blocked --note "<short reason>"` on a blocker (`[!]`). Never batch or
>    hand-edit updates.
> 2. Resume by scanning the phase sections top-to-bottom: the first `[~]` task is resumed first,
>    else the first `[ ]` task.
> 3. Before a task leaves `[~]`, run the task verify; before a phase leaves, run the phase gate;
>    before plan completion, run `npm run verify`.

---

## Phase 1: Adapter Deliver Extensions and Comment Safety

> **Phase baseline tree**: _(recorded by exec-plan from the temporary-index snapshot of committed, staged, unstaged, and untracked phase-start state)_
> **Reasoning**: high — provider mutation, allowlist, ref/head validation, and security-sensitive comment dedupe.

### Step 1.1: Specification Tests

**Reference**: [03-01](03-01-adapter-deliver-extensions.md) §Architecture · [07](07-testing-strategy.md) ST-1…ST-16 · AR-22, AR-25
**Objective**: Pin the read extensions, `pr create`, and own-account comment dedupe before code.

- [ ] 1.1.1 [spec-author] Create `scripts/codeops_repo_deliver.spec.test.mjs` from ST-1…ST-16 — `scripts/codeops_repo_deliver.spec.test.mjs`
- [ ] 1.1.2 Extend the fake harness minimally for `/user`, default branch, `pr create`, `git rev-parse HEAD`, and login/comment author fixtures — `scripts/codeops_repo_fixtures.mjs`
- [ ] 1.1.3 Run the new adapter spec file and record expected red failures — no implementation edits

**Deliverables**:
- Spec cases traceable to ST-1…ST-16
- Red-phase evidence

**Test slices**: `scripts.tooling` (task)
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 1.2: Implementation

**Reference**: [03-01](03-01-adapter-deliver-extensions.md) §Implementation Details, §Error Handling
**Objective**: Make the adapter specification green with the smallest existing-pattern changes.

- [ ] 1.2.1 Add `/user` and branch allowlist entries, additive `detect` fields + `--strict`, `branch get`, shared `require_repo_enabled`, and `--repo` handling in `_gh_command` — `scripts/codeops_repo.py`
- [ ] 1.2.2 Add `pr create` payload validation, scrubbing, head/base/PR checks, argv-only `gh pr create`, URL result, timeout/consent handling — `scripts/codeops_repo.py`
- [ ] 1.2.3 Scope `_ensure_comment` dedupe to the running account and update affected comment fixtures/cases — `scripts/codeops_repo.py`, `scripts/codeops_repo_issues.spec.test.mjs`, `scripts/codeops_repo_fixtures.mjs`
- [ ] 1.2.4 Run the adapter spec file green — no test expectation edits

**Deliverables**:
- Adapter reads, branch read, `pr create`, own-account dedupe
- ST-1…ST-16 passing

**Test slices**: `scripts.tooling` (task)
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 1.3: Implementation Tests and Hardening

**Reference**: [07](07-testing-strategy.md) §Implementation Tests · AR-22, AR-25
**Objective**: Cover edges, attempt counts, cleanup, and forged-comment suppression.

- [ ] 1.3.1 Create `scripts/codeops_repo_deliver.impl.test.mjs` for allowlist/path edges, one-read counts, temp cleanup, malformed responses, scrub edges, and forged dedupe — `scripts/codeops_repo_deliver.impl.test.mjs`
- [ ] 1.3.2 Run the phase gate, full verify, and file-size check; record evidence — `scripts/codeops_repo.py`, `scripts/codeops_repo_fixtures.mjs`

**Deliverables**:
- Implementation tests and phase gate evidence
- File-size verdicts recorded when the measure helper reports `assess`

**Test slices**: `scripts.tooling` (task)
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

---

## Phase 2: Deterministic Deliver Helpers and Plan Discovery

> **Phase baseline tree**: _(recorded by exec-plan from the phase-start snapshot)_
> **Reasoning**: xhigh — trusted answer selection, persisted v1 state, and rerun/preflight predicates are security- and recovery-sensitive.

### Step 2.1: Specification Tests

**Reference**: [03-02](03-02-deterministic-deliver-helpers.md) · [07](07-testing-strategy.md) ST-17…ST-36 · AR-10, AR-11, AR-13, AR-14, AR-17, AR-18, AR-20, AR-21, AR-23, AR-24, AR-27, AR-29
**Objective**: Pin the protocol/state helper, workspace helper, and plan-helper extension before code.

- [ ] 2.1.1 [spec-author] Create `scripts/codeops_deliver.spec.test.mjs` from ST-17…ST-27 — `scripts/codeops_deliver.spec.test.mjs`
- [ ] 2.1.2 [spec-author] Create `scripts/codeops_deliver_workspace.spec.test.mjs` from ST-28…ST-33 — `scripts/codeops_deliver_workspace.spec.test.mjs`
- [ ] 2.1.3 [spec-author] Create `scripts/codeops_plan_deliver.spec.test.mjs` from ST-34…ST-36 — `scripts/codeops_plan_deliver.spec.test.mjs`
- [ ] 2.1.4 Run the three spec files and record expected red failures — no implementation edits

**Deliverables**:
- Three spec suites traceable to ST-17…ST-36
- Red-phase evidence

**Test slices**: `scripts.tooling` (task)
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 2.2: Implementation

**Reference**: [03-02](03-02-deterministic-deliver-helpers.md) §`codeops_deliver.py` CLI, §Workspace CLI, §`codeops_plan.py` Extension
**Objective**: Implement the deterministic helpers with closed errors and no-write refusals.

- [ ] 2.2.1 Implement register init/park, body hash, questions-comment rendering, table escaping/bounds, and security-question refusal in `scripts/codeops_deliver.py`
- [ ] 2.2.2 Implement `resolve-answers` trust/order/grammar/body-hash/scrub/cheap-exit/re-park in `scripts/codeops_deliver.py`
- [ ] 2.2.3 Implement `classify-question`, `report` (reason catalog), `plan-digest`, `preflight-state`, and `stage` in `scripts/codeops_deliver.py`
- [ ] 2.2.4 Create `scripts/codeops_deliver_workspace.py` with `check` and `restore`
- [ ] 2.2.5 Extend `scripts/codeops_plan.py` with `deliver-plan` discovery and `mark --state open`
- [ ] 2.2.6 Run the three spec files green — no test expectation edits

**Deliverables**:
- Protocol/state helper, workspace helper, plan-helper extension
- ST-17…ST-36 passing

**Test slices**: `scripts.tooling` (task)
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 2.3: Implementation Tests and Hardening

**Reference**: [07](07-testing-strategy.md) §Implementation Tests · AR-10, AR-17, AR-21, AR-29
**Objective**: Cover malformed inputs, escaping round-trips, attack markers, path escapes, and
real-git edge cases.

- [ ] 2.3.1 Create `scripts/codeops_deliver.impl.test.mjs`, `scripts/codeops_deliver_workspace.impl.test.mjs`, and `scripts/codeops_plan_deliver.impl.test.mjs` for edge and no-write cases
- [ ] 2.3.2 Run the phase gate, full verify, and file-size check; record evidence (measure `scripts/codeops_plan.py` if it crosses the threshold)

**Deliverables**:
- Implementation tests and phase gate evidence
- File-size verdicts recorded as required

**Test slices**: `scripts.tooling` (task)
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

---

## Phase 3: `/deliver` Command and Plugin Registration

> **Phase baseline tree**: _(recorded by exec-plan from the phase-start snapshot)_
> **Reasoning**: medium — a small command helper matching the existing `/enhance` pattern.

### Step 3.1: Specification Tests

**Reference**: [03-03](03-03-deliver-command-and-plugin.md) · [07](07-testing-strategy.md) ST-37…ST-39 · AR-29
**Objective**: Pin parsing, exact submission/usage text, and feature-detected registration before code.

- [ ] 3.1.1 [spec-author] Create `plugin/deliver-command.spec.test.mjs` from ST-37…ST-39 — `plugin/deliver-command.spec.test.mjs`
- [ ] 3.1.2 Run the new command spec and record expected red failures — no implementation edits

**Deliverables**:
- Command/plugin spec oracle
- Red-phase evidence

**Test slices**: `plugin.runtime` (task)
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 3.2: Implementation

**Reference**: [03-03](03-03-deliver-command-and-plugin.md) §Parsing precedence, §Submission and usage reply, §Plugin registration
**Objective**: Implement `/deliver` and register it safely.

- [ ] 3.2.1 Create `bin/lib/deliver-command.mjs` and `bin/lib/deliver-command.d.mts` with parser, usage reply, builder, and guarded registration — `bin/lib/deliver-command.mjs`, `bin/lib/deliver-command.d.mts`
- [ ] 3.2.2 Register `/deliver` in `plugin/index.ts` with one content-free warning and update the enhance plugin test for both commands — `plugin/index.ts`, `plugin/enhance-command.spec.test.mjs`
- [ ] 3.2.3 Run the command spec file green — no test expectation edits

**Deliverables**:
- `/deliver` module, declaration, registration
- ST-37…ST-39 passing

**Test slices**: `plugin.runtime` (task)
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 3.3: Implementation Tests and Hardening

**Reference**: [07](07-testing-strategy.md) §Implementation Tests · AR-29
**Objective**: Cover parser edge text and host failure behavior.

- [ ] 3.3.1 Create `plugin/deliver-command.impl.test.mjs` for whitespace, leading-zero, multiline follow-up, and exact reply text — `plugin/deliver-command.impl.test.mjs`
- [ ] 3.3.2 Run the phase gate and full verify; record evidence — no code changes

**Deliverables**:
- Implementation tests and phase gate evidence

**Test slices**: `plugin.runtime` (task)
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

---

## Phase 4: Deliver Skill and Protocol

> **Phase baseline tree**: _(recorded by exec-plan from the phase-start snapshot)_
> **Reasoning**: high — the skill owns the coordination and security stop boundaries across several skills.

### Step 4.1: Content Specification Tests

**Reference**: [03-04](03-04-deliver-skill.md) · [07](07-testing-strategy.md) ST-40…ST-47 · AR-4…AR-9, AR-13…AR-18, AR-21, AR-23, AR-24, AR-26, AR-27
**Objective**: Pin the skill's trigger, sections, commands, and safety rules before the skill exists.

- [ ] 4.1.1 [spec-author] Register `scripts/deliver-skill-content.spec.test.mjs` in the content map and create the content oracle from ST-40…ST-47 — `scripts/deliver-skill-content.spec.test.mjs`, `codeops/test-map/content.json`
- [ ] 4.1.2 Run the content spec and record expected red failures — no skill file yet

**Deliverables**:
- Skill content oracle and map registration
- Red-phase evidence

**Test slices**: `content.guidance` (task; map change triggers full gate)
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 4.2: Implementation

**Reference**: [03-04](03-04-deliver-skill.md) §Detailed flow, §Error Handling
**Objective**: Write the coordinating skill without restating owned rules.

- [ ] 4.2.1 Create `skills/deliver/SKILL.md` with frontmatter, entry/authority, mode/questions, intake, and workspace sections — `skills/deliver/SKILL.md`
- [ ] 4.2.2 Add planning, preflight, execution, parking, and answers sections — `skills/deliver/SKILL.md`
- [ ] 4.2.3 Add rerun/stage, finish/follow-ups/PRs, layout, and security sections — `skills/deliver/SKILL.md`
- [ ] 4.2.4 Run the skill content spec green — no test expectation edits

**Deliverables**:
- `skills/deliver/SKILL.md`
- ST-40…ST-47 passing

**Test slices**: `content.guidance` (task)
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 4.3: Implementation Tests and Hardening

**Reference**: [07](07-testing-strategy.md) §Implementation Tests · AR-24, AR-29
**Objective**: Add negative/drift checks for the skill content.

- [ ] 4.3.1 Create `scripts/deliver-skill-content.impl.test.mjs` for reason-catalog/helper usage, forbidden direct `gh`, and link/pattern drift; register it in the content map — `scripts/deliver-skill-content.impl.test.mjs`, `codeops/test-map/content.json`
- [ ] 4.3.2 Run the phase gate, full verify, and file-size check; record evidence — no test expectation edits

**Deliverables**:
- Content impl tests and phase gate evidence

**Test slices**: `content.guidance` (task)
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

---

## Phase 5: Skill Wiring, Shared Contracts, and Docs

> **Phase baseline tree**: _(recorded by exec-plan from the phase-start snapshot)_
> **Reasoning**: high — shared protocol changes affect every workflow and must preserve existing rules.

### Step 5.1: Content Specification Tests

**Reference**: [03-05](03-05-skill-wiring-and-documentation.md) · [07](07-testing-strategy.md) ST-48…ST-55 · AR-4, AR-5, AR-8, AR-10, AR-11, AR-12, AR-16, AR-28
**Objective**: Pin every cross-file wiring clause and doc requirement before editing the owners.

- [ ] 5.1.1 [spec-author] Register `scripts/deliver-wiring-content.spec.test.mjs` in the content map and create the oracle from ST-48…ST-55 — `scripts/deliver-wiring-content.spec.test.mjs`, `codeops/test-map/content.json`
- [ ] 5.1.2 Run the content spec and record expected red failures — no wiring edits yet

**Deliverables**:
- Wiring/docs content oracle and map registration
- Red-phase evidence

**Test slices**: `content.guidance` (task; map change triggers full gate)
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 5.2: Implementation

**Reference**: [03-05](03-05-skill-wiring-and-documentation.md) §Changes by owner
**Objective**: Wire owners with minimal links/clauses and update docs.

- [ ] 5.2.1 Update `_shared/auto-design.md` and `_shared/layout-convention.md` — deliver root workflow and layout list
- [ ] 5.2.2 Update `_shared/issue-capture.md` and `_shared/ci-watch.md` — headless candidate override and deliver CI stop/wait clause
- [ ] 5.2.3 Update `skills/make-plan/SKILL.md` — `--rd` input, issue folder/resume, trusted baseline, headless verify/roadmap routing
- [ ] 5.2.4 Update `skills/preflight/SKILL.md` and `skills/preflight/report-format.md` — pass status/digest contract, staleness, `--continue`, fix authority, pause routing
- [ ] 5.2.5 Update `skills/exec-plan/SKILL.md`, `skills/exec-plan/execution-protocol.md`, and `skills/exec-plan/commit-modes.md` — blocked restore, pause routing, candidate override, plan-end watch
- [ ] 5.2.6 Update `skills/git-commit/SKILL.md` and `skills/issues/SKILL.md` — commit trailer `Refs:` wording correction
- [ ] 5.2.7 Update `README.md` and `CHANGELOG.md` — entry points, headless setup, duration/timeout guidance, release notes
- [ ] 5.2.8 Run the wiring content spec green — no test expectation edits

**Deliverables**:
- Updated shared contracts, coordinated skills, README, CHANGELOG
- ST-48…ST-55 passing (except impl checks added next)

**Test slices**: `content.guidance` (task)
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 5.3: Implementation Tests and Hardening

**Reference**: [07](07-testing-strategy.md) §Implementation Tests · AR-29
**Objective**: Verify links, leaks, and content-map health.

- [ ] 5.3.1 Create `scripts/deliver-wiring-content.impl.test.mjs` for link resolution, no `${PLUGIN_ROOT}`/`.codex/` leaks, no direct `gh`, and map registration; register it in the content map — `scripts/deliver-wiring-content.impl.test.mjs`, `codeops/test-map/content.json`
- [ ] 5.3.2 Run the phase gate, `node bin/codeops-test.mjs check --strict`, full verify, and file-size check; record evidence

**Deliverables**:
- Wiring impl tests and phase gate evidence
- Strict test-map check passing

**Test slices**: `content.guidance` (task)
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

---

## Phase 6: Acceptance and Evidence

> **Phase baseline tree**: _(recorded by exec-plan from the phase-start snapshot)_
> **Reasoning**: medium — acceptance verification only; no new behavior.

### Step 6.1: Acceptance

**Reference**: [07](07-testing-strategy.md) §Verification Checklist · RD-13 AC-1…AC-18
**Objective**: Prove the complete feature meets every acceptance criterion and document residual
runtime-only checks.

- [ ] 6.1.1 Run `npm run verify` and `node bin/index.mjs install --dry-run --project`; confirm the installer lists `deliver` and all suites pass
- [ ] 6.1.2 Walk RD-13 AC-1…AC-18 against the recorded suite evidence and record the mapping or fix any gap
- [ ] 6.1.3 Run `node bin/codeops-test.mjs check --strict` and leak scans; record acceptance evidence and the N/A reason for live runtime E2E

**Deliverables**:
- Full verify and installer dry-run evidence
- AC-1…AC-18 coverage record
- Residual runtime sandbox checklist named

**Test slices**: full (release/acceptance)
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

---

## Dependencies

```
Phase 1 (adapter)
    ↓
Phase 2 (helpers, plan discovery) ──→ Phase 4 (deliver skill)
    ↓                                      ↓
Phase 3 (command/plugin) ─────────────→ Phase 5 (wiring/docs)
                                           ↓
                                       Phase 6 (acceptance)
```

## Success Criteria

**Feature is complete when:**

1. ✅ All six phases completed and all 51 tasks `[x]`.
2. ✅ `npm run verify` passes with no failures (including all new adapter/helper/command/content
   suites and updated existing tests).
3. ✅ `node bin/codeops-test.mjs check --strict` passes with the new content files registered.
4. ✅ Every RD-13 AC-1…AC-18 has recorded deterministic or documented N/A evidence.
5. ✅ No dead code, no new dependency, no direct `gh` calls from skills, no `${PLUGIN_ROOT}` or
   `.codex/` leaks, and no inconsistency in `Refs:` vs `Refs` wording.
6. ✅ File-size verdicts recorded at phase ends as required.
7. ✅ Post-completion project re-analysis handled by the exec-plan skill.
