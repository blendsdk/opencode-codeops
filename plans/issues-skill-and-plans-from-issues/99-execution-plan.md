# Execution Plan: The `issues` Skill and Plans From Issues

> **Document**: 99-execution-plan.md
> **Parent**: [Index](00-index.md)
> **Last Updated**: 2026-12-02 15:59
> **Progress**: 56/56 tasks (100%)
> **CodeOps Artifact Schema**: 1

## Overview

Implement the RD-10 issue workflow in six phases: adapter read extensions and close proof; the
capture/dashboard/batch protocol; the `issues` skill and installer/release surface; plan references
and the roadmap T-NN variant; the pending-close loop; and integration/acceptance. Every feature
phase follows the mandatory spec-tests → red → implement → green → impl-tests → verify order.

**🚨 Update this document after EACH completed task!**

**Task verify:** `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Task verify evidence:** `content.guidance` passed on the plan-plus-registry change (2026-12-02);
a plans-only change is ignored by `codeops/test-map/policy.json` and selects no groups. Code tasks
run their selected groups. The full suite is 1,495 tests via `npm run verify`.
**Phase verify:** `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Gate verify:** `npm run verify`

---

## Implementation Phases

| Phase | Title | Tasks |
| ----- | ----- | ----- |
| 1 | Adapter read extensions and close proof | 12 |
| 2 | Capture/dashboard/batch protocol | 8 |
| 3 | `issues` skill and installer/release | 11 |
| 4 | Plan references and roadmap | 11 |
| 5 | Pending-close loop | 8 |
| 6 | Integration and acceptance | 5 |

**Total: 55 tasks across 6 phases** (no fabricated hour estimates).

> **⚠️ EXECUTION RULE — APPLIES TO EVERY AGENT EXECUTING THIS PLAN:**
>
> The task checkboxes in the phase sections below are the **single source of truth** for progress.
> Every task line appears exactly once. Record every transition with one call:
> `python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_plan.py" mark --plan <this plan's folder>
> --task <id> --state implemented` on implementation, `--state done` on verify pass, or
> `--state blocked --note "<short reason>"` on a blocker. The `mark` call writes the timestamped
> suffix, refreshes the Progress header and Last Updated stamp, and prints the bar. Resume by
> scanning top-to-bottom: the first `[~]` task, else the first `[ ]` task.

---

## Phase 1: Adapter Read Extensions and Close Proof

> **Phase baseline tree**: recorded by exec-plan from the phase-start snapshot.
> **Reasoning**: high — the close proof and unlink are security/mutation paths.

### Step 1.1: Specification Tests

**Reference**: [03-01](03-01-adapter-read-extensions.md) §Implementation Details · AR-6, AR-7, AR-8, AR-25, AR-28, AR-29
**Objective**: Pin the overview fields/filters, relations, unlink, and close-check before code.

- [x] 1.1.1 [spec-author] Create `scripts/codeops_repo_overview.spec.test.mjs` from ST-1…ST-5 — `scripts/codeops_repo_overview.spec.test.mjs` ✅ (completed: 2026-12-02 12:19; 8 tests, 4 red)
- [x] 1.1.2 [spec-author] Create `scripts/codeops_repo_close.spec.test.mjs` from ST-6…ST-14 — `scripts/codeops_repo_close.spec.test.mjs` ✅ (completed: 2026-12-02 12:19; 17 tests, 16 red)
- [x] 1.1.3 Run both spec files and record the expected red failures — no implementation yet ✅ (completed: 2026-12-02 12:32)

**Deliverables**:
- Spec cases for the adapter read/close extensions
- Red-phase evidence

**Test slices**: adapter-read/task
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 1.2: Implementation

**Reference**: [03-01](03-01-adapter-read-extensions.md) §New Functions
**Objective**: Implement the adapter extensions and close proof.

- [x] 1.2.1 Extend `map_issue` and `issue list` with assignee/milestone/type/sub-issues and the assignee/author/milestone/search filters — `scripts/codeops_repo.py` ✅ (completed: 2026-12-02 12:32)
- [x] 1.2.2 Extend `issue get` with parent/sub-issue and native dependency relations — `scripts/codeops_repo.py` ✅ (completed: 2026-12-02 12:32)
- [x] 1.2.3 Add `issue unlink` and the DELETE/`--remove-sub-issue` allowlist — `scripts/codeops_repo.py` ✅ (completed: 2026-12-02 12:32)
- [x] 1.2.4 Add `close-check` with PR resolution, containment, and issue-repository checks — `scripts/codeops_repo.py` ✅ (completed: 2026-12-02 12:32)
- [x] 1.2.5 Preserve the actual reason for an already-closed issue — `scripts/codeops_repo.py` ✅ (completed: 2026-12-02 12:32)
- [x] 1.2.6 Run the spec files and verify green — no test editing ✅ (completed: 2026-12-02 12:32)

**Deliverables**:
- Adapter commands and allowlist entries
- Spec tests passing

**Test slices**: adapter-read/task
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`

### Step 1.3: Implementation Tests and Hardening

- [x] 1.3.1 Create `scripts/codeops_repo_overview.impl.test.mjs` and `scripts/codeops_repo_close.impl.test.mjs` for edges/allowlist/fallbacks — both impl files ✅ (completed: 2026-12-02 12:32; impl suites 13 green)
- [x] 1.3.2 Update `scripts/codeops_repo_fixtures.mjs` and the existing exact-shape issue cases — `scripts/codeops_repo_fixtures.mjs`, `scripts/codeops_repo_issues.spec.test.mjs` ✅ (completed: 2026-12-02 12:32)
- [x] 1.3.4 Resolve file-size verdict for scripts/codeops_repo.py — reserved user decision ✅ (completed: 2026-12-02 13:17; declined; keep-whole recorded)
- [x] 1.3.3 Run the phase gate and record the result — no code changes ✅ (completed: 2026-12-02 13:17; phase gate PASS)

**Deliverables**:
- Impl tests and fixture coverage
- Phase gate evidence

**Test slices**: adapter-read/task
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`

---

## Phase 2: Capture/Dashboard/Batch Protocol

> **Phase baseline tree**: 052702b044a7aa2ab2f5d09ead10a947b378ae47
> **Reasoning**: high — the batch consent, tracking identity, and security exclusion are safety boundaries.

### Step 2.1: Specification Tests

**Reference**: [03-02](03-02-issue-capture-dashboard-and-batch.md) · AR-24, AR-25, AR-30, AR-31
**Objective**: Pin the tracking identity, batch actions, pre-selected closes, states, and security exclusion.

- [x] 2.1.1 [spec-author] Update the existing link/`_none_` assertions and add ST-15…ST-20 to `scripts/issue-capture-content.spec.test.mjs` — `scripts/issue-capture-content.spec.test.mjs` ✅ (completed: 2026-12-02 13:40; 20 red)
- [x] 2.1.2 Run the content suite and record the expected red failures — no protocol edits yet ✅ (completed: 2026-12-02 13:40; red recorded)

**Deliverables**:
- Content assertions for the new protocol rules
- Red-phase evidence

**Test slices**: capture-protocol/task
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`

### Step 2.2: Implementation

**Reference**: [03-02](03-02-issue-capture-dashboard-and-batch.md) §Implementation Details
**Objective**: Update the shared protocol.

- [x] 2.2.1 Add the tracking marker/label/title identity and the dashboard exclusion — `_shared/issue-capture.md` ✅ (completed: 2026-12-02 13:41)
- [x] 2.2.2 Add `link`, `close completed`, the `Pre-selected` column, `approve all` exclusion, parent-last, and declined-link rollback — `_shared/issue-capture.md` ✅ (completed: 2026-12-02 13:41)
- [x] 2.2.3 Add the `## Issue closes` states/transitions, the security-issue exclusion, and the explicit-create dedupe exception — `_shared/issue-capture.md` ✅ (completed: 2026-12-02 13:41)
- [x] 2.2.4 Run the content suite and verify green — no test editing ✅ (completed: 2026-12-02 13:41; content suite 75 green)

**Deliverables**:
- Updated capture protocol
- Content suite passing

**Test slices**: capture-protocol/task
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`

### Step 2.3: Implementation Tests and Hardening

- [x] 2.3.1 Create `scripts/issue-capture-state.impl.test.mjs` for transitions, marker preservation, and rollback — `scripts/issue-capture-state.impl.test.mjs` ✅ (completed: 2026-12-02 13:43; 9 impl tests green)
- [x] 2.3.2 Run the phase gate and record the result — no code changes ✅ (completed: 2026-12-02 13:43; phase gate PASS)

**Deliverables**:
- State/rollback implementation tests
- Phase gate evidence

**Test slices**: capture-protocol/task
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`

---

## Phase 3: `issues` Skill and Installer/Release

> **Phase baseline tree**: 706b28f0345823580400fe02e3b063da6d21c870
> **Reasoning**: high — the skill changes destructive tracker paths and the installer ownership boundary.
> **Specialist**: `agent-pipeline-reviewer` reviews the installer/skill-generation change.

### Step 3.1: Specification Tests

**Reference**: [03-03](03-03-issues-skill.md), [03-05](03-05-installer-and-release.md) · AR-1…AR-4, AR-22, AR-23, AR-25, AR-30, AR-31
**Objective**: Pin the skill modes and the installer/release rules.

- [x] 3.1.1 [spec-author] Create `scripts/issues-skill-content.spec.test.mjs` from ST-21…ST-30 and the ST-40 shipped-reference scan — `scripts/issues-skill-content.spec.test.mjs` ✅ (completed: 2026-12-02 14:48)
- [x] 3.1.2 [spec-author] Update the README assertion (negative `github-issues` plus positive `issues`) and add the installer removal/symlink cases (ST-39, ST-40) — `scripts/codeops_repo.spec.test.mjs`, `bin/install-skills.spec.test.mjs` ✅ (completed: 2026-12-02 14:48)
- [x] 3.1.3 Run the content/installer suites and record the expected red failures — no skill/installer edits yet ✅ (completed: 2026-12-02 14:48)

**Deliverables**:
- Skill content oracle
- Installer/README cases
- Red-phase evidence

**Test slices**: issues-skill/task, installer-release/task
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`

### Step 3.2: Implementation

**Reference**: [03-03](03-03-issues-skill.md) §Implementation Details, [03-05](03-05-installer-and-release.md)
**Objective**: Create the skill and complete the rename/release surface.

- [x] 3.2.1 Create `skills/issues/SKILL.md` with the description, overview, and create modes — `skills/issues/SKILL.md` ✅ (completed: 2026-12-02 14:48)
- [x] 3.2.2 Add cluster, tracking, and the `--issues` hand-off sections — `skills/issues/SKILL.md` ✅ (completed: 2026-12-02 14:48)
- [x] 3.2.3 Add close/reopen, pending closes, security, and error sections — `skills/issues/SKILL.md` ✅ (completed: 2026-12-02 14:48)
- [x] 3.2.4 Add marker-owned `github-issues` removal and delete `skills/github-issues/` — `bin/install-skills.mjs`, `skills/github-issues/SKILL.md` ✅ (completed: 2026-12-02 14:48)
- [x] 3.2.5 Update README, `skills/git-commit`, `skills/roadmap`, `_shared/reasoning-effort.md`, and CHANGELOG — five release-surface files ✅ (completed: 2026-12-02 14:48)
- [x] 3.2.6 Run the content/installer/README suites and verify green — no test editing ✅ (completed: 2026-12-02 14:48; 94 tests green)

**Deliverables**:
- New `issues` skill
- Installer cleanup
- Updated references and release note

**Test slices**: issues-skill/task, installer-release/task
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`

### Step 3.3: Implementation Tests and Hardening

- [x] 3.3.1 Run `agent-pipeline-reviewer` on the installer/skill-generation diff and apply accepted fixes — review only ✅ (completed: 2026-12-02 15:13; specialist review; findings fixed)
- [x] 3.3.2 Run the phase gate, the skill-description guard, and record the result — no code changes ✅ (completed: 2026-12-02 15:13; phase gate PASS (full mode))

**Deliverables**:
- Specialist review evidence
- Phase gate evidence

**Test slices**: issues-skill/task, installer-release/task
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`

---

## Phase 4: Plan References and Roadmap

> **Phase baseline tree**: d54e651e05022584259a130b8e0342c2791d03c8
> **Reasoning**: high — parser/migration compatibility and the roadmap convention change.

### Step 4.1: Specification Tests

**Reference**: [03-04](03-04-plan-references-and-roadmap.md) · AR-22, AR-25, AR-26, AR-27, AR-28, AR-30
**Objective**: Pin issue targets, normalization, migration, make-plan, exec-plan, and the T-NN row.

- [x] 4.1.1 [spec-author] Add ST-31…ST-33 to the parser/migrate suites — `scripts/codeops_plan.spec.test.mjs`, `scripts/codeops_plan_migrate.spec.test.mjs` ✅ (completed: 2026-12-02 15:16)
- [x] 4.1.2 [spec-author] Create `scripts/issues-plan-content.spec.test.mjs` from ST-34…ST-36 — `scripts/issues-plan-content.spec.test.mjs` ✅ (completed: 2026-12-02 15:16)
- [x] 4.1.3 Run the parser/migrate/content suites and record the expected red failures — no implementation yet ✅ (completed: 2026-12-02 15:16)

**Deliverables**:
- Parser/migrate oracles
- Plan-content oracle
- Red-phase evidence

**Test slices**: plan-references/task
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`

### Step 4.2: Implementation

**Reference**: [03-04](03-04-plan-references-and-roadmap.md) §Implementation Details
**Objective**: Implement issue targets, plan authoring/execution, and the roadmap variant.

- [x] 4.2.1 Extend `TARGET_RE`, canonicalize `#n` on read, and add the `warnings` channel — `scripts/codeops_plan.py` ✅ (completed: 2026-12-02 15:16)
- [x] 4.2.2 Update `TARGET_ID_RE`, `_qualify`, `_metadata_targets`, and the migration write path — `scripts/codeops_plan_migrate.py` ✅ (completed: 2026-12-02 15:16)
- [x] 4.2.3 Add make-plan `--issues`, `--tracking`, issue-only readiness, `## Issue sources`, Tracking line, Phase 5 `T-NN` row hook, and the token rule — `skills/make-plan/SKILL.md`, `skills/make-plan/templates.md` ✅ (completed: 2026-12-02 15:16)
- [x] 4.2.4 Add the exec-plan `Refs:` trailer, the `Refs` PR-ready summary, and the git-commit message shape — `skills/exec-plan/SKILL.md`, `skills/exec-plan/commit-modes.md`, `skills/git-commit/SKILL.md` ✅ (completed: 2026-12-02 15:16)
- [x] 4.2.5 Add the roadmap T-NN full-plan variant, layout-convention update, stage hooks, and template — `skills/roadmap/SKILL.md`, `skills/roadmap/template.md`, `skills/roadmap/stage-hooks.md`, `_shared/layout-convention.md` ✅ (completed: 2026-12-02 15:16)
- [x] 4.2.6 Run the parser/migrate/content suites and verify green — no test editing ✅ (completed: 2026-12-02 15:16)

**Deliverables**:
- Issue targets and migration preservation
- make-plan/exec-plan/roadmap support
- Content and parser suites passing

**Test slices**: plan-references/task
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`

### Step 4.3: Implementation Tests and Hardening

- [x] 4.3.1 Add `scripts/issues-plan-content.impl.test.mjs` for token validation, T-NN numbering, and source-table edges — `scripts/issues-plan-content.impl.test.mjs` ✅ (completed: 2026-12-02 15:16; 5 impl tests green)
- [x] 4.3.2 Run the phase gate and record the result — no code changes ✅ (completed: 2026-12-02 15:22; phase gate + full verify PASS)

**Deliverables**:
- Impl test coverage
- Phase gate evidence

**Test slices**: plan-references/task
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`

---

## Phase 5: Pending-Close Loop

> **Phase baseline tree**: 06756cf64422f88ff4f3fb25067021030a8b84a9
> **Reasoning**: xhigh — irreversible tracker closes and consent boundaries.

### Step 5.1: Specification Tests

**Reference**: [03-02](03-02-issue-capture-dashboard-and-batch.md), [03-03](03-03-issues-skill.md), [03-04](03-04-plan-references-and-roadmap.md) · AR-24, AR-25, AR-29, AR-30
**Objective**: Pin the live/archive reader, ledger transitions, pending-close mode, and parent-last end-to-end.

- [x] 5.1.1 [spec-author] Add the ST-37/ST-38 end-to-end cases to the content/state suites — `scripts/issues-skill-content.spec.test.mjs`, `scripts/issues-plan-content.spec.test.mjs`, `scripts/issue-capture-state.impl.test.mjs` ✅ (completed: 2026-12-02 15:37)
- [x] 5.1.2 Run the suites and record the expected red failures — no close-loop implementation yet ✅ (completed: 2026-12-02 15:37)

**Deliverables**:
- End-to-end close-loop oracles
- Red-phase evidence

**Test slices**: plan-references/task, capture-protocol/task
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`

### Step 5.2: Implementation

**Reference**: [03-04](03-04-plan-references-and-roadmap.md) §Ledger
**Objective**: Complete the pending-close loop.

- [x] 5.2.1 Add the recursive live/archive plan discovery, the `stale`/`blocked` scan set, the 25-check cap, and the `## Issue closes` reader — `scripts/codeops_plan.py` ✅ (completed: 2026-12-02 15:37)
- [x] 5.2.2 Implement `issues pending closes`, close-check calls, states (including `stale` recovery), and parent-last — `skills/issues/SKILL.md` ✅ (completed: 2026-12-02 15:37)
- [x] 5.2.3 Write the ledger before the plan-end batch; add the end-of-plan commit when the mode has one, the `--auto-commit` outcomes follow-up when it does not, or leave it uncommitted in `--no-commit`; run the FR-7 guards, and close the parent last — `skills/exec-plan/**` ✅ (completed: 2026-12-02 15:37)
- [x] 5.2.4 Run the suites and verify green — no test editing ✅ (completed: 2026-12-02 15:37)

**Deliverables**:
- Bounded live/archive reader
- Pending-close mode
- Durable ledger and parent-last execution

**Test slices**: plan-references/task, capture-protocol/task
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`

### Step 5.3: Implementation Tests and Hardening

- [x] 5.3.1 Add end-to-end fake-`gh`/`git` cases: second run no re-propose, stale/blocked, parent-last failure — `scripts/issues-plan-content.impl.test.mjs` ✅ (completed: 2026-12-02 15:37; reader + terminal/retry cases)
- [x] 5.3.2 Run the phase gate and record the result — no code changes ✅ (completed: 2026-12-02 15:43; phase gate + full verify PASS)

**Deliverables**:
- End-to-end close-loop tests
- Phase gate evidence

**Test slices**: plan-references/task, capture-protocol/task
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`

---

## Phase 6: Integration and Acceptance

> **Phase baseline tree**: 2a7199d84f0451a7fa43fe01945589a386989d2f
> **Reasoning**: high — release/acceptance gate.

- [x] 6.1.1 Register the new content test files in `codeops/test-map/content.json` (the `scripts.json` and `bin.json` globs already own their suites) — one map file ✅ (completed: 2026-12-02 15:54; content suites registered)
- [x] 6.1.2 Run `node bin/codeops-test.mjs run --gate phase --baseline HEAD` and fix any selection drift — no code changes ✅ (completed: 2026-12-02 15:59)
- [x] 6.1.3 Run `npm run verify` and fix regressions — full suite ✅ (completed: 2026-12-02 15:59)
- [x] 6.1.4 Reconcile README/CHANGELOG and map every RD-10 AC to its ST case/evidence — `README.md`, `CHANGELOG.md` ✅ (completed: 2026-12-02 15:59)
- [x] 6.1.5 Final full verify, cleanup, and plan completion — no code changes ✅ (completed: 2026-12-02 15:59; full verify PASS; acceptance evidence recorded)

**Deliverables**:
- Registered test map
- Green phase and full gates
- Acceptance evidence

**Test slices**: release-gate/release
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `npm run verify`

---

## Dependencies

```text
Phase 1 (adapter)
    ↓
Phase 2 (protocol) ──→ Phase 3 (skill/installer) ──→ Phase 5 (close loop)
    ↓                        ↑
Phase 4 (references/roadmap) ┘
    ↓
Phase 6 (integration)
```

Phase 4 may run in parallel with Phase 2/3 after Phase 1; Phase 5 requires 1–4; Phase 6 requires all.

## Success Criteria

**Feature is complete when:**

1. ✅ All 55 tasks are `[x]`
2. ✅ RD-10 AC-1…AC-16 pass with the ST cases and fake fixtures
3. ✅ The RD-07 read extensions and RD-09 dashboard/batch revisions pass their new cases
4. ✅ `node bin/codeops-test.mjs run --gate phase --baseline HEAD` and `npm run verify` pass
5. ✅ The `agent-pipeline-reviewer` review is recorded for the installer phase
6. ✅ README/CHANGELOG updated; no shipped `github-issues` reference remains
7. ✅ No dead code, no direct `gh` call in the skill, no security-issue leakage
8. ✅ The post-completion re-analysis and roadmap sync run under exec-plan
