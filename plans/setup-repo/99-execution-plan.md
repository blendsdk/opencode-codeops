# Execution Plan: setup-repo and Repository Configuration

> **Document**: 99-execution-plan.md
> **Parent**: [Index](00-index.md)
> **Last Updated**: 2026-12-01 21:20
> **Progress**: 0/45 tasks (0%)
> **CodeOps Artifact Schema**: 1

## Overview

Build the config helper and schema (03-01), the adapter integration (03-03 §RD-07), the `setup-repo`
skill (03-02), the remaining workflow integration (03-03), then run the manual end-to-end acceptance
and the plan's own-file measurement. Every feature phase is spec tests → red → implement → green →
impl tests → gate.

**🚨 Update this document after EACH completed task!**

---

## Implementation Phases

| Phase | Title | Tasks |
| ----- | ----- | ----- |
| 1 | Config helper and schema | 12 |
| 2 | Provider adapter integration | 11 |
| 3 | Setup-repo skill | 8 |
| 4 | Workflow integration | 10 |
| 5 | Acceptance | 4 |

**Total: 45 tasks across 5 phases** (no fabricated hour estimates). The phase counts and total are
the initial plan; `codeops_plan.py mark` refreshes the Progress header, and appending a split or
decision task also updates this table and the total.

> **⚠️ EXECUTION RULE — APPLIES TO EVERY AGENT EXECUTING THIS PLAN:**
>
> The task checkboxes in the phase sections below are the **single source of truth** for progress.
> Every task line appears exactly once. The executing agent MUST:
>
> 1. **Record every transition with one call** —
>    `python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_plan.py" mark --plan <this plan's folder>
>    --task <id> --state implemented` on implementation (`[~]`), `--state done` on verify pass
>    (`[x]`), `--state blocked --note "<short reason>"` on a blocker (`[!]`). `mark` writes the
>    timestamped status suffix, refreshes the Progress header and Last Updated stamp (only `[x]`
>    counts as complete), and prints the progress bar — never batch or hand-edit updates.
> 2. **Resume** by scanning the phase sections top-to-bottom: the first `[~]` task is resumed first,
>    else the first `[ ]` task.
>
> Failure to keep the marks current means progress is invisible after crashes, context resets, or
> session handoffs.

---

## Phase 1: Config helper and schema

> **Phase baseline tree**: _(recorded by the exec-plan skill before the phase's first task)_
> **Reasoning**: high — a span-preserving writer and a consent store are correctness- and security-sensitive

### Step 1.1: Specification tests

**Reference**: 07 ST-1 … ST-17 · 03-01
**Objective**: Pin the helper, schema, and consent contract before the code exists.

- [ ] 1.1.1 [spec-author] Write specification tests ST-1 … ST-17 — `scripts/codeops_config.spec.test.mjs`
- [ ] 1.1.2 Red phase: run only that file; confirm every behavioral case fails because the helper and schema section are absent

### Step 1.2: Implementation

**Reference**: 03-01 · AR #2, #4, #13, #24, #25, #31, #33, #37, #38, #40, #48, #52, #54, #56
**Objective**: The schema section, the shared validator keywords, the config helper, and the consent store.

- [ ] 1.2.1 Add the `repo` object and the host/remote/label patterns — `schemas/codeops-config.schema.json` (03-01 §Schema)
- [ ] 1.2.2 Add `pattern`, `maxLength`, and unknown-keyword rejection to the shared validator — `scripts/codeops_repo.py` (03-01 §Schema; ST-4)
- [ ] 1.2.3 Add `validate` and `read` with the sibling import — `scripts/codeops_config.py` (03-01 §Helper surface; ST-1 … ST-3, ST-15)
- [ ] 1.2.4 Add the JSON tokenizer and top-level `repo` span replacement — `scripts/codeops_config.py` (03-01 §Write contract; ST-12, ST-16)
- [ ] 1.2.5 Add `write-repo`: merge, full validation, dry-run, unchanged, create, atomic write — `scripts/codeops_config.py` (03-01 §Write contract; ST-5 … ST-11, ST-13, ST-14)
- [ ] 1.2.6 Add the consent store: base resolver, get/set, 0600, fail-closed — `scripts/codeops_config.py` (03-01 §Consent; ST-15)
- [ ] 1.2.7 Green phase: ST-1 … ST-17 pass
- [ ] 1.2.8 Split verdict check for the new helper at phase end (new files are measured by the phase-end check)

### Step 1.3: Implementation tests and hardening

**Reference**: 07 §Implementation · 03-01 §Compatibility
**Objective**: Tokenizer edges, formatting preservation, and the Python 3.8 guard.

- [ ] 1.3.1 Write implementation tests — `scripts/codeops_config.impl.test.mjs` (ST-16, ST-17)
- [ ] 1.3.2 Phase gate verification

**Deliverables**:
- [ ] `scripts/codeops_config.py` with validate/read/write-repo/consent
- [ ] The schema `repo` section and the validator keywords
- [ ] All verification passing

**Test slices**: scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/codeops_config.spec.test.mjs` (scripts.tooling: 696 tests observed, 2026-12-01)
**Verify (gate)**: `npm run verify`

---

## Phase 2: Provider adapter integration

> **Phase baseline tree**: _(recorded by the exec-plan skill before the phase's first task)_
> **Reasoning**: high — one validity contract across all consumers and the fixture migration

### Step 2.1: Specification tests

**Reference**: 07 ST-18 … ST-21 · 03-03 §RD-07
**Objective**: Pin the doctor, permission, and read-only flag behavior.

- [ ] 2.1.1 [spec-author] Add ST-18 … ST-21 to `scripts/codeops_repo.spec.test.mjs`
- [ ] 2.1.2 Red phase: run only the adapter spec; confirm the new cases fail

### Step 2.2: Implementation

**Reference**: 03-03 · AR #3, #19, #20, #30, #44, #50, #52
**Objective**: One validity contract and a reachable GHE/remote choice.

- [ ] 2.2.1 Doctor validates `repo`, reports `enabled:false` as pass, and removes the unreachable branch — `scripts/codeops_repo.py` (03-03 §Doctor; ST-18)
- [ ] 2.2.2 Fix the label-write permission row — `scripts/codeops_repo.py` (03-03 §Permission; ST-19)
- [ ] 2.2.3 Add `--host`/`--remote`, host normalization, and the remote list — `scripts/codeops_repo.py` (03-03 §Read-only flags; ST-20, ST-21)
- [ ] 2.2.4 Add `--ignore-repo-config` for the repair path — `scripts/codeops_repo.py` (03-03 §Read-only flags; ST-20)
- [ ] 2.2.5 Migrate both `validConfig()` fixtures to a full `repo` section — the two adapter test files (03-03 §Fixtures)
- [ ] 2.2.6 Green phase: ST-18 … ST-21 pass and the two adapter suites pass
- [ ] 2.2.7 Split verdict check for the two test suites if the phase-end check reports `assess`

### Step 2.3: Implementation tests and hardening

**Reference**: 07 §Implementation
**Objective**: Flag combinations and repair-mode coverage.

- [ ] 2.3.1 Add implementation tests: `--host` + `--remote` together, `--ignore-repo-config` with an invalid `mode`, a disabled repo, and the remote list — the adapter impl spec
- [ ] 2.3.2 Phase gate verification

**Deliverables**:
- [ ] Adapter doctor/permission/flags updated; fixtures migrated
- [ ] All verification passing

**Test slices**: scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/codeops_repo.spec.test.mjs`
**Verify (gate)**: `npm run verify`

---

## Phase 3: Setup-repo skill

> **Phase baseline tree**: _(recorded by the exec-plan skill before the phase's first task)_
> **Reasoning**: medium — one Markdown skill on a finished helper and adapter

### Step 3.1: Specification tests

**Reference**: 07 ST-22, ST-23, ST-28 · 03-02
**Objective**: Pin the skill's contract and cross-file drift.

- [ ] 3.1.1 [spec-author] Write ST-22, ST-23, ST-28 — `scripts/setup-repo-content.spec.test.mjs`
- [ ] 3.1.2 Red phase: run only that file; confirm the skill cases fail

### Step 3.2: Implementation

**Reference**: 03-02 · AR #1, #5, #8, #10, #19, #20, #26, #27, #32, #35, #44, #45, #54, #55
**Objective**: The connection skill and its documentation row.

- [ ] 3.2.1 Write the skill — `skills/setup-repo/SKILL.md` (03-02 §Flow, §Output)
- [ ] 3.2.2 Add the README skills row — `README.md` (03-03 §Documentation)
- [ ] 3.2.3 Green phase: ST-22, ST-23, ST-28 pass and `scripts/skill-descriptions.spec.test.mjs` passes

### Step 3.3: Implementation tests and hardening

**Reference**: 07 §Implementation · AR #14
**Objective**: Keep the skill's commands consistent with the helpers and install it.

- [ ] 3.3.1 Write implementation tests: every helper command/flag named in the skill exists; the schema keys match the skill; the hygiene link is present — `scripts/setup-repo-content.impl.test.mjs`
- [ ] 3.3.2 Add the two content test files to `codeops/test-map/content.json`; run `node bin/codeops-test.mjs check --strict`; refresh the local install and confirm `.opencode/skills/setup-repo/SKILL.md` exists
- [ ] 3.3.3 Phase gate verification

**Deliverables**:
- [ ] `skills/setup-repo/SKILL.md`; README row; the skill installed
- [ ] All verification passing

**Test slices**: content.guidance, scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/setup-repo-content.spec.test.mjs`
**Verify (gate)**: `npm run verify`

---

## Phase 4: Workflow integration

> **Phase baseline tree**: _(recorded by the exec-plan skill before the phase's first task)_
> **Reasoning**: high — shared config writers, data preservation, and the session hooks

### Step 4.1: Specification tests

**Reference**: 07 ST-24 … ST-27 · 03-03
**Objective**: Pin the offer, scaffold, hint, toggle, and changelog wording.

- [ ] 4.1.1 [spec-author] Add ST-24 … ST-27 to `scripts/setup-repo-content.spec.test.mjs` and the toggle spec
- [ ] 4.1.2 Red phase: confirm the new cases fail

### Step 4.2: Implementation

**Reference**: 03-03 · AR #5, #22, #28, #35, #36, #41, #42, #43, #49, #53
**Objective**: The workflow hooks and the data-preservation fixes.

- [ ] 4.2.1 Add the offer, `--yes`/`--dry-run` rules, scaffold preservation, and the migration layout correction — `skills/setup-codeops/SKILL.md`, `scaffold.md` (03-03 §setup-codeops; ST-24)
- [ ] 4.2.2 Add the exact hint to both session entry points — `skills/exec-plan/SKILL.md`, `skills/preflight/SKILL.md` (03-03 §Hints; ST-25)
- [ ] 4.2.3 Bridge the toggle to the helper validator and correct the analyze-project claim — `scripts/discovery-toggle.mjs`, `skills/analyze-project/SKILL.md` (03-03 §Shared writers; ST-27)
- [ ] 4.2.4 Own the layout mapping and add the durable mixed-version note — `_shared/layout-convention.md`, `CHANGELOG.md` (03-03 §Layout, §Documentation; ST-26)
- [ ] 4.2.5 Green phase: ST-24 … ST-27 pass

### Step 4.3: Implementation tests and hardening

**Reference**: 07 §Implementation · AR #14
**Objective**: Register the content tests and verify the integrated state.

- [ ] 4.3.1 Add implementation tests: the toggle writes nothing on an invalid config; the scaffold merge preserves keys — the toggle/adapter suites
- [ ] 4.3.2 Add the new content test files to `codeops/test-map/content.json`; run `node bin/codeops-test.mjs check --strict`; refresh the local install
- [ ] 4.3.3 Phase gate verification

**Deliverables**:
- [ ] Offer, scaffold preservation, hints, toggle bridge, layout mapping, CHANGELOG note
- [ ] All verification passing

**Test slices**: content.guidance, scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/setup-repo-content.spec.test.mjs`
**Verify (gate)**: `npm run verify`

---

## Phase 5: Acceptance

> **Phase baseline tree**: _(recorded by the exec-plan skill before the phase's first task)_
> **Reasoning**: medium — a manual end-to-end run and the plan's own-file measurement

- [ ] 5.1.1 Refresh the local install (`node bin/index.mjs update --project --no-plugin`), confirm `.opencode/skills/setup-repo/SKILL.md` is visible
- [ ] 5.1.2 Run the 07 end-to-end scenarios in a scratch repo with the fake `gh` harness: connect, re-run, scaffold preservation, malformed-repo repair, GitLab/Azure no-write; record the outcomes as the task note
- [ ] 5.1.3 Measure the plan's own new/changed files against the Phase 1 plan-start baseline tree; judge every `assess` file; record keep-whole; report a split verdict for the user's ruling
- [ ] 5.1.4 Plan gate: `npm run verify` and `node bin/codeops-test.mjs check --strict`

**Deliverables**:
- [ ] RD-08 acceptance criteria 1–12 and the plan-local criteria met
- [ ] The plan's own new files measured and judged
- [ ] All verification passing

**Verify (gate)**: `npm run verify`

---

## Dependencies

```
Phase 1 (helper + schema)
    ↓
Phase 2 (adapter)
    ↓
Phase 3 (skill)
    ↓
Phase 4 (workflow integration)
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
5. ✅ Security hardened — config/consent containment, symlink refusal, 0600, no secrets or URLs, validated writes
6. ✅ Documentation updated (README, layout convention, CHANGELOG, analyze-project)
7. ✅ Code reviewed (post-phase reviews; the specialist check is recorded as None)
8. ✅ The plan's own new files measured against the plan-start baseline
9. ✅ Post-completion project re-analysis (handled by the exec-plan skill)
