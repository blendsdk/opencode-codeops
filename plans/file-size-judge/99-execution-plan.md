# Execution Plan: File-Size Judge

> **Document**: 99-execution-plan.md
> **Parent**: [Index](00-index.md)
> **Last Updated**: 2026-12-01 16:41
> **Progress**: 40/40 tasks (100%)
> **CodeOps Artifact Schema**: 1

## Overview

Build the measurement helper (03-01), the `assess-file-size` skill (03-02), and the planning and
execution wiring (03-03), then run the manual end-to-end acceptance and the plan's own-file
measurement. Every feature phase is spec tests → red → implement → green → impl tests → gate.

**🚨 Update this document after EACH completed task!**

---

## Implementation Phases

| Phase | Title | Tasks |
| ----- | ----- | ----- |
| 1 | Measurement helper | 9 |
| 2 | Judge skill | 7 |
| 3 | Planning-side wiring | 10 |
| 4 | Execution-side wiring | 10 |
| 5 | Acceptance | 4 |

**Total: 40 tasks across 5 phases** (no fabricated hour estimates — scope is bounded by the
task-size criteria in the make-plan quality checklist). The phase counts and total are the initial
plan; `codeops_plan.py mark` refreshes the Progress header, and appending a split/decision task also
updates this table and the total.

> **⚠️ EXECUTION RULE — APPLIES TO EVERY AGENT EXECUTING THIS PLAN:**
>
> The task checkboxes in the phase sections below are the **single source of truth** for
> progress. Every task line appears exactly once in this document. The executing agent MUST:
>
> 1. **Record every transition with one call** —
>    `python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_plan.py" mark --plan <this plan's folder>
>    --task <id> --state implemented` on implementation (`[~]`), `--state done` on verify pass
>    (`[x]`), `--state blocked --note "<short reason>"` on a blocker (`[!]`). `mark` writes the
>    timestamped status suffix, refreshes the Progress header and Last Updated stamp (only `[x]`
>    counts as complete), and prints the progress bar — never batch or hand-edit updates (the one
>    exception: restoring a resolved `[!]` task to `[ ]` before it is implemented).
> 2. **Resume** by scanning the phase sections top-to-bottom: the first `[~]` task is resumed
>    first, else the first `[ ]` task. The plan lifecycle is `Ready`, `Executing`, `Done`, or
>    `Blocked`, derived from these markers.
>
> Failure to keep the marks current means progress is invisible after crashes, context resets, or
> session handoffs.

---

## Phase 1: Measurement helper

> **Phase baseline tree**: 2149634c2797f15ea426368459def403d18c7b45 _(plan-start tree; also used in Phase 5.1.3)_
> **Expected modification set**: `scripts/codeops_file_size.py`, `scripts/codeops_file_size.spec.test.mjs`, `scripts/codeops_file_size.impl.test.mjs`, `codeops/file-size-decisions.md` (possible) · scope: strict
> **Reasoning**: high — path containment, registry state, and git rename handling are correctness- and security-sensitive

### Step 1.1: Specification tests

**Reference**: 07 ST-1 … ST-33, ST-63 … ST-66 · 03-01
**Objective**: Pin the helper's contract before it exists.

- [x] 1.1.1 [spec-author] Write specification tests ST-1 … ST-33 and ST-63 … ST-66 — `scripts/codeops_file_size.spec.test.mjs` ✅ (completed: 2026-12-01 16:01; 37 spec cases written)
- [x] 1.1.2 Red phase: run only `scripts/codeops_file_size.spec.test.mjs`; confirm every behavioral case fails because the helper is absent ✅ (completed: 2026-12-01 16:01; 37/37 fail: helper absent)

### Step 1.2: Implementation

**Reference**: 03-01 · AR #4, #5, #7, #14, #15, #17, #18, #19
**Objective**: A stdlib Python 3.8 helper with `measure`, `changed`, `record`.

- [x] 1.2.1 Path resolution, classification, line count, and `measure` without registry state — `scripts/codeops_file_size.py` (03-01 §Path resolution, §Classification order, §Line count; ST-1 … ST-15, ST-63, ST-64) ✅ (completed: 2026-12-01 16:06; spec suite 37/37)
- [x] 1.2.2 Registry parsing, canonical serialization, percent-encoded paths, fail-closed validation, and row status — `scripts/codeops_file_size.py` (03-01 §Registry format, §Row status; ST-16 … ST-22, ST-25, ST-26, ST-65) ✅ (completed: 2026-12-01 16:06; spec suite 37/37)
- [x] 1.2.3 Rename map and `changed --baseline` reusing `snapshot_worktree` — `scripts/codeops_file_size.py` (03-01 §Rename map, §changed; ST-23, ST-30 … ST-32, ST-66) ✅ (completed: 2026-12-01 16:06; spec suite 37/37)
- [x] 1.2.4 `record`: validation, rename follow then prune, keep-whole insert/replace, split delete/no-op, `--create`, containment, sanitized reason, atomic write — `scripts/codeops_file_size.py` (03-01 §record; ST-16 … ST-20, ST-24, ST-26 … ST-29) ✅ (completed: 2026-12-01 16:06; spec suite 37/37)
- [x] 1.2.5 Green phase: ST-1 … ST-33 and ST-63 … ST-66 pass ✅ (completed: 2026-12-01 16:06; 37/37 spec tests pass)

### Step 1.3: Implementation tests & hardening

**Reference**: 07 §Implementation Tests · 03-01 §Compatibility
**Objective**: Edge cases, internals, and the Python 3.8 guard.

- [x] 1.3.1 Write implementation tests — `scripts/codeops_file_size.impl.test.mjs` (07 §Implementation Tests) ✅ (completed: 2026-12-01 16:41; 23/23 impl tests)
- [x] 1.3.2 Phase gate verification ✅ (completed: 2026-12-01 16:12; npm run verify 1158 pass)

**Deliverables**:
- [ ] `scripts/codeops_file_size.py` with the three commands of 03-01
- [ ] All verification passing

**Test slices**: scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/codeops_file_size.spec.test.mjs` (482 tests observed in scripts.tooling, 2026-12-01)
**Verify (gate)**: `npm run verify`

---

## Phase 2: Judge skill

> **Phase baseline tree**: 01bb29a50c1a0dcfad65e3b9f3dec56250ccefab
> **Expected modification set**: `skills/assess-file-size/SKILL.md`, `README.md`, `_shared/layout-convention.md`, `scripts/file-size-skill-content.spec.test.mjs`, `scripts/file-size-skill-content.impl.test.mjs`, `codeops/test-map/content.json`, `codeops/file-size-decisions.md` · scope: strict
> **Reasoning**: medium — one Markdown skill on a finished helper, with fixed evidence and output contracts

### Step 2.1: Specification tests

**Reference**: 07 ST-34 … ST-43, ST-61, ST-62 · 03-02
**Objective**: Pin the skill's contract.

- [x] 2.1.1 [spec-author] Write specification tests ST-34 … ST-43, ST-61, ST-62 — `scripts/file-size-skill-content.spec.test.mjs` ✅ (completed: 2026-12-01 16:19)
- [x] 2.1.2 Red phase: run only `scripts/file-size-skill-content.spec.test.mjs`; confirm the cases fail ✅ (completed: 2026-12-01 16:19)

### Step 2.2: Implementation

**Reference**: 03-02 · 03-03 §Documentation · AR #3, #7, #11, #14–#16, #22, #24, #25
**Objective**: The judge skill and its documentation entries.

- [x] 2.2.1 Write the skill — `skills/assess-file-size/SKILL.md` (03-02 §Frontmatter, §Invocation modes, §Procedure, §Output; the hygiene link) ✅ (completed: 2026-12-01 16:19)
- [x] 2.2.2 Add the skills-table row and the registry path row — `README.md`, `_shared/layout-convention.md` (03-03 §Documentation) ✅ (completed: 2026-12-01 16:19)
- [x] 2.2.3 Green phase: ST-34 … ST-43, ST-61, ST-62 pass, and `scripts/skill-descriptions.spec.test.mjs` passes ✅ (completed: 2026-12-01 16:19)

### Step 2.3: Implementation tests & hardening

**Reference**: 07 §Test Slices · AR #23
**Objective**: Keep the skill's commands consistent with the helper, register the tests, and
install the skill before Phase 4 relies on it.

- [x] 2.3.1 Write implementation tests: every `codeops_file_size.py` subcommand and flag named in the skill exists in the helper's `--help`; the hygiene link is present — `scripts/file-size-skill-content.impl.test.mjs` ✅ (completed: 2026-12-01 16:19)
- [x] 2.3.2 Add `scripts/file-size-skill-content.spec.test.mjs` and `scripts/file-size-skill-content.impl.test.mjs` to `codeops/test-map/content.json`; run `node bin/codeops-test.mjs check --strict`; refresh the local install (`node bin/index.mjs update --project --no-plugin`) and confirm `.opencode/skills/assess-file-size/SKILL.md` exists; phase gate verification ✅ (completed: 2026-12-01 16:20; npm run verify 1175 pass; skill installed)

**Deliverables**:
- [ ] `skills/assess-file-size/SKILL.md`; README and layout-convention rows
- [ ] The skill is present in `.opencode/skills/` before the Phase 4 checks
- [ ] All verification passing

**Test slices**: content.guidance, scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/file-size-skill-content.spec.test.mjs`
**Verify (gate)**: `npm run verify`

---

## Phase 3: Planning-side wiring

> **Phase baseline tree**: 0cafd68a37030ec0382593241486ddf2d29708ae
> **Expected modification set**: `standards/coding-standards.md`, `standards/coding-standards-full.md`, `skills/make-plan/SKILL.md`, `skills/make-plan/templates.md`, `skills/make-plan/quality-checklist.md`, `agent-templates/preflight-auditor.md`, `agents/preflight-auditor.md`, `scripts/file-size-planning-content.spec.test.mjs`, `scripts/file-size-wiring.impl.test.mjs`, `codeops/test-map/content.json`, `codeops/file-size-decisions.md` · scope: strict
> **Reasoning**: high — changes the always-injected standard and an agent template whose generated agent must stay byte-identical

Specialist: `agent-pipeline-reviewer` reviews this phase (agent template and regenerated agent).

### Step 3.1: Specification tests

**Reference**: 07 ST-44 … ST-50 · 03-03 §Standards, §make-plan, §Review packets and templates
**Objective**: Pin the standards, make-plan, and preflight-auditor wording.

- [x] 3.1.1 [spec-author] Write specification tests ST-44 … ST-50 — `scripts/file-size-planning-content.spec.test.mjs` ✅ (completed: 2026-12-01 16:23)
- [x] 3.1.2 Red phase: run only `scripts/file-size-planning-content.spec.test.mjs`; confirm every behavioral case fails. ST-50 is a consistency case and passes by design (the template and agent are already in sync before the edit). ✅ (completed: 2026-12-01 16:23)

### Step 3.2: Implementation

**Reference**: 03-03 · AR #2, #10, #15, #20, #21, #24
**Objective**: Size becomes a signal in the standards and in planning.

- [x] 3.2.1 Rewrite the size sentences and the skills sentence — `standards/coding-standards.md`, `standards/coding-standards-full.md` (AR-21 resolution note) ✅ (completed: 2026-12-01 16:23)
- [x] 3.2.2 Phase 1.2 judging step (including project maxima), Phase 1B check, planning-time split rows and the defer row — `skills/make-plan/SKILL.md` (03-03 §make-plan) ✅ (completed: 2026-12-01 16:23)
- [x] 3.2.3 `File-size verdicts` template section (including `deferred`) and checklist item — `skills/make-plan/templates.md`, `skills/make-plan/quality-checklist.md` (03-03 §make-plan) ✅ (completed: 2026-12-01 16:23)
- [x] 3.2.4 Plan-finding rule; regenerate the agent with `CODEOPS_PLUGIN_ROOT="$PWD"` — `agent-templates/preflight-auditor.md`, `agents/preflight-auditor.md` (03-03 §preflight-auditor, §Regeneration) ✅ (completed: 2026-12-01 16:23)
- [x] 3.2.5 Green phase: ST-44 … ST-50 pass (ST-50 as a consistency check) ✅ (completed: 2026-12-01 16:23)

### Step 3.3: Implementation tests & hardening

**Reference**: 07 §Test Slices · AR #20, #23
**Objective**: Cross-file consistency, test registration, and the local install.

- [x] 3.3.1 Write implementation tests: helper commands named in make-plan exist; `agents/preflight-auditor.md` starts with `---` at byte 0; the scratch regeneration is byte-identical with the pinned root — `scripts/file-size-wiring.impl.test.mjs` ✅ (completed: 2026-12-01 16:23)
- [x] 3.3.2 Add `scripts/file-size-planning-content.spec.test.mjs` and `scripts/file-size-wiring.impl.test.mjs` to `codeops/test-map/content.json`; run `node bin/codeops-test.mjs check --strict`; refresh the local install and confirm the updated `.opencode/agents/` copies ✅ (completed: 2026-12-01 16:23; map ok; install refreshed)
- [x] 3.3.3 Phase gate verification ✅ (completed: 2026-12-01 16:23; npm run verify 1187 pass)

**Deliverables**:
- [ ] Standards, make-plan, templates, checklist, preflight-auditor template and agent updated
- [ ] All verification passing

**Test slices**: content.guidance, scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/file-size-planning-content.spec.test.mjs`
**Verify (gate)**: `npm run verify`

---

## Phase 4: Execution-side wiring

> **Phase baseline tree**: d0e93d0b24c008fe3b6c3554eb96870760f3b4d1
> **Expected modification set**: `skills/exec-plan/execution-protocol.md`, `skills/exec-plan/commit-modes.md`, `_shared/quality-profile.md`, `agent-templates/phase-reviewer.md`, `agent-templates/domain-specialist-reviewer.md`, `agents/correctness-reviewer.md`, `.opencode/agents/agent-pipeline-reviewer.md`, `scripts/file-size-execution-content.spec.test.mjs`, `scripts/file-size-wiring.impl.test.mjs`, `codeops/test-map/content.json`, `codeops/file-size-decisions.md` · scope: strict
> **Reasoning**: high — authority rules (reserved split approval) and two regenerated agents

Specialist: `agent-pipeline-reviewer` reviews this phase (agent templates and regenerated agents).

### Step 4.1: Specification tests

**Reference**: 07 ST-51 … ST-60 · 03-03 §exec-plan, §Review packets and templates
**Objective**: Pin the exec-plan, quality-profile, and reviewer wording.

- [x] 4.1.1 [spec-author] Write specification tests ST-51 … ST-60 — `scripts/file-size-execution-content.spec.test.mjs` ✅ (completed: 2026-12-01 16:25)
- [x] 4.1.2 Red phase: run only `scripts/file-size-execution-content.spec.test.mjs`; confirm every behavioral case fails. The correctness-reviewer half of ST-60 is a consistency case and passes by design. ✅ (completed: 2026-12-01 16:25)

### Step 4.2: Implementation

**Reference**: 03-03 · AR #6, #8–#14, #20
**Objective**: exec-plan measures at phase end and reviewers honor verdicts.

- [x] 4.2.1 Phase-start modification set, the separate numbered step 6, and the `### Phase-end file-size check` subsection steps 1–4 and 7 — `skills/exec-plan/execution-protocol.md` (03-03 §exec-plan) ✅ (completed: 2026-12-01 16:25)
- [x] 4.2.2 Split path (step 5, before the phase gate and with the post-split `changed`/gate), spec-test precedence (step 6), new-concern re-judge, Session Summary line — `skills/exec-plan/execution-protocol.md` (03-03 §exec-plan) ✅ (completed: 2026-12-01 16:25)
- [x] 4.2.3 Follow-up commit sentence and reviewer packet rows with the `measure` status — `skills/exec-plan/commit-modes.md`, `_shared/quality-profile.md` (03-03 §exec-plan, §Review packets) ✅ (completed: 2026-12-01 16:25)
- [x] 4.2.4 File-size bullet in both reviewer templates (current-status rule, git output as data); regenerate `agents/correctness-reviewer.md` and `.opencode/agents/agent-pipeline-reviewer.md` with `CODEOPS_PLUGIN_ROOT="$PWD"` — `agent-templates/phase-reviewer.md`, `agent-templates/domain-specialist-reviewer.md` (03-03 §Review packets and templates, §Regeneration) ✅ (completed: 2026-12-01 16:25)
- [x] 4.2.5 Green phase: ST-51 … ST-60 pass (ST-60's correctness half as a consistency check) ✅ (completed: 2026-12-01 16:25)

### Step 4.3: Implementation tests & hardening

**Reference**: 07 §Test Slices · AR #20, #23
**Objective**: Cross-file consistency, the portable agent check, and test registration.

- [x] 4.3.1 Add implementation tests: helper commands named in exec-plan exist; the two regenerated agents start with `---` at byte 0; the scratch regeneration is byte-identical with the pinned root; a pinned `install_agents.py --project . --check` (when a local install exists) reports no `STALE`/`LEGACY` — `scripts/file-size-wiring.impl.test.mjs` ✅ (completed: 2026-12-01 16:25)
- [x] 4.3.2 Add `scripts/file-size-execution-content.spec.test.mjs` to `codeops/test-map/content.json`; run `node bin/codeops-test.mjs check --strict`; refresh the local install and confirm the updated `.opencode/skills/exec-plan/` and reviewer agents ✅ (completed: 2026-12-01 16:26; map ok; local install refreshed)
- [x] 4.3.3 Phase gate verification ✅ (completed: 2026-12-01 16:26; npm run verify 1203 pass)

**Deliverables**:
- [ ] exec-plan protocol, commit modes, quality profile, two reviewer templates, two regenerated agents
- [ ] All verification passing

**Test slices**: content.guidance, scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/file-size-execution-content.spec.test.mjs`
**Verify (gate)**: `npm run verify`

---

## Phase 5: Acceptance

> **Phase baseline tree**: 30a607b979dda00fd2a2b51ab9376f19835a64e3
> **Expected modification set**: `codeops/file-size-decisions.md`, `plans/file-size-judge/99-execution-plan.md`, `plans/file-size-judge/05-findings.md` · scope: strict
> **Reasoning**: medium — manual end-to-end run of finished work and a self-application pass over the plan's own files

### Step 5.1: Acceptance

**Reference**: 07 §End-to-End Tests · RD-06 AC-1 … AC-13 · 01 Acceptance Criteria
**Objective**: Prove the judge works as a user runs it and applies its own signal to the plan.

- [x] 5.1.1 Refresh the local install (`node bin/index.mjs update --project --no-plugin`), set `CODEOPS_PLUGIN_ROOT` to this checkout for the helper, start a fresh session/subagent, and confirm `.opencode/skills/assess-file-size/SKILL.md` is visible ✅ (completed: 2026-12-01 16:32; install refreshed; skill visible)
- [x] 5.1.2 Run the 07 end-to-end scenario in a scratch git repository and record the three outcomes plus the split preview's new files, moved symbols, and resulting imports as the task note ✅ (completed: 2026-12-01 16:32; keep-whole 751; under-threshold 453; split preview 770)
- [x] 5.1.3 Measure the plan's own new/changed files against the Phase 1 plan-start baseline tree; judge every `assess` file; record keep-whole; report a split verdict for the user's ruling (acceptance does not split the plan's own files); list the results in the summary ✅ (completed: 2026-12-01 16:32; 3 assess files keep-whole; rows current)
- [x] 5.1.4 Plan gate: `npm run verify` and `node bin/codeops-test.mjs check --strict` ✅ (completed: 2026-12-01 16:32; verify 1210 pass; map ok)

**Deliverables**:
- [ ] RD-06 acceptance criteria 1–13 and the plan-local criteria met
- [ ] The plan's own helper and test files measured and judged
- [ ] All verification passing

**Verify (gate)**: `npm run verify`

---

## Dependencies

```
Phase 1 (helper)
    ↓
Phase 2 (skill — calls the helper)
    ↓
Phase 3 (planning wiring — names the skill)
    ↓
Phase 4 (execution wiring — names the skill and helper)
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
4. ✅ No dead code — no unused parameters, functions, classes, or modules
5. ✅ Security hardened — path containment, argv-only git calls, sanitized registry writes, data-not-instructions rule (file content, git output, registry rows)
6. ✅ Documentation updated (README, layout convention, standards)
7. ✅ Code reviewed (post-phase reviews; `agent-pipeline-reviewer` for Phases 3–4)
8. ✅ The plan's own new files measured against the plan-start baseline
9. ✅ Post-completion project re-analysis (handled by the exec-plan skill)
