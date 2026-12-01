# Execution Plan: File-Size Judge

> **Document**: 99-execution-plan.md
> **Parent**: [Index](00-index.md)
> **Last Updated**: 2026-12-01 14:40
> **Progress**: 0/39 tasks (0%)
> **CodeOps Artifact Schema**: 1

## Overview

Build the measurement helper (03-01), the `assess-file-size` skill (03-02), and the planning and
execution wiring (03-03), then run the manual end-to-end acceptance. Every feature phase is
spec tests → red → implement → green → impl tests → gate.

**🚨 Update this document after EACH completed task!**

---

## Implementation Phases

| Phase | Title | Tasks |
| ----- | ----- | ----- |
| 1 | Measurement helper | 9 |
| 2 | Judge skill | 7 |
| 3 | Planning-side wiring | 10 |
| 4 | Execution-side wiring | 10 |
| 5 | Acceptance | 3 |

**Total: 39 tasks across 5 phases** (no fabricated hour estimates — scope is bounded by the
task-size criteria in the make-plan quality checklist)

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

> **Phase baseline tree**: _(recorded by the exec-plan skill)_
> **Reasoning**: high — path containment, registry state, and git rename handling are correctness- and security-sensitive

### Step 1.1: Specification tests

**Reference**: 07 ST-1 … ST-33 · 03-01
**Objective**: Pin the helper's contract before it exists.

- [ ] 1.1.1 [spec-author] Write specification tests ST-1 … ST-33 — `scripts/codeops_file_size.spec.test.mjs`
- [ ] 1.1.2 Red phase: run only `scripts/codeops_file_size.spec.test.mjs`; confirm every case fails because the helper is absent

### Step 1.2: Implementation

**Reference**: 03-01 · AR #4, #5, #7, #14, #15, #17, #18, #19
**Objective**: A stdlib Python 3.8 helper with `measure`, `changed`, `record`.

- [ ] 1.2.1 Path resolution, classification, line count, and `measure` without registry state — `scripts/codeops_file_size.py` (03-01 §Path resolution, §Classification order, §Line count; ST-1 … ST-15)
- [ ] 1.2.2 Registry parsing, canonical serialization, fail-closed validation, and row status — `scripts/codeops_file_size.py` (03-01 §Registry format, §Row status; ST-21, ST-22, ST-25)
- [ ] 1.2.3 Rename map and `changed --baseline` reusing `snapshot_worktree` — `scripts/codeops_file_size.py` (03-01 §Rename map, §changed; ST-23, ST-30 … ST-32)
- [ ] 1.2.4 `record`: validation, rename follow then prune, keep-whole insert/replace, split delete, `--create`, atomic write — `scripts/codeops_file_size.py` (03-01 §record; ST-16 … ST-20, ST-24, ST-26 … ST-29)
- [ ] 1.2.5 Green phase: ST-1 … ST-33 pass

### Step 1.3: Implementation tests & hardening

**Reference**: 07 §Implementation Tests · 03-01 §Compatibility
**Objective**: Edge cases, internals, and the Python 3.8 guard.

- [ ] 1.3.1 Write implementation tests — `scripts/codeops_file_size.impl.test.mjs` (07 §Implementation Tests)
- [ ] 1.3.2 Phase gate verification

**Deliverables**:
- [ ] `scripts/codeops_file_size.py` with the three commands of 03-01
- [ ] All verification passing

**Test slices**: scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/codeops_file_size.spec.test.mjs` (482 tests observed in scripts.tooling, 2026-12-01)
**Verify (gate)**: `npm run verify`

---

## Phase 2: Judge skill

> **Phase baseline tree**: _(recorded by the exec-plan skill)_
> **Reasoning**: medium — one Markdown skill on a finished helper, with fixed evidence and output contracts

### Step 2.1: Specification tests

**Reference**: 07 ST-34 … ST-43 · 03-02
**Objective**: Pin the skill's contract.

- [ ] 2.1.1 [spec-author] Write specification tests ST-34 … ST-43 — `scripts/file-size-skill-content.spec.test.mjs`
- [ ] 2.1.2 Red phase: run only `scripts/file-size-skill-content.spec.test.mjs`; confirm the cases fail

### Step 2.2: Implementation

**Reference**: 03-02 · 03-03 §Documentation · AR #3, #7, #11, #14–#16, #22, #25
**Objective**: The judge skill and its documentation entries.

- [ ] 2.2.1 Write the skill — `skills/assess-file-size/SKILL.md` (03-02 §Frontmatter, §Invocation modes, §Procedure, §Output)
- [ ] 2.2.2 Add the skills-table row and the registry path row — `README.md`, `_shared/layout-convention.md` (03-03 §Documentation)
- [ ] 2.2.3 Green phase: ST-34 … ST-43 pass, and `scripts/skill-descriptions.spec.test.mjs` passes

### Step 2.3: Implementation tests & hardening

**Reference**: 07 §Test Slices · AR #23
**Objective**: Keep the skill's commands consistent with the helper and register the tests.

- [ ] 2.3.1 Write implementation tests: every `codeops_file_size.py` subcommand and flag named in the skill exists in the helper's `--help` — `scripts/file-size-skill-content.impl.test.mjs`
- [ ] 2.3.2 Add `scripts/file-size-skill-content.spec.test.mjs` to `codeops/test-map/content.json`; run `node bin/codeops-test.mjs check --strict`; phase gate verification

**Deliverables**:
- [ ] `skills/assess-file-size/SKILL.md`; README and layout-convention rows
- [ ] All verification passing

**Test slices**: content.guidance, scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/file-size-skill-content.spec.test.mjs`
**Verify (gate)**: `npm run verify`

---

## Phase 3: Planning-side wiring

> **Phase baseline tree**: _(recorded by the exec-plan skill)_
> **Reasoning**: high — changes the always-injected standard and an agent template whose generated agent must stay byte-identical

Specialist: `agent-pipeline-reviewer` reviews this phase (agent template and regenerated agent).

### Step 3.1: Specification tests

**Reference**: 07 ST-44 … ST-50 · 03-03 §Standards, §make-plan, §Review packets and templates
**Objective**: Pin the standards, make-plan, and preflight-auditor wording.

- [ ] 3.1.1 [spec-author] Write specification tests ST-44 … ST-50 — `scripts/file-size-planning-content.spec.test.mjs`
- [ ] 3.1.2 Red phase: run only `scripts/file-size-planning-content.spec.test.mjs`; confirm the cases fail

### Step 3.2: Implementation

**Reference**: 03-03 · AR #2, #10, #15, #20, #21, #24
**Objective**: Size becomes a signal in the standards and in planning.

- [ ] 3.2.1 Rewrite the size sentences and the skills sentence — `standards/coding-standards.md`, `standards/coding-standards-full.md` (AR-21 resolution note)
- [ ] 3.2.2 Phase 1.2 judging step, Phase 1B check, planning-time split rows — `skills/make-plan/SKILL.md` (03-03 §make-plan)
- [ ] 3.2.3 `File-size verdicts` template section and checklist item — `skills/make-plan/templates.md`, `skills/make-plan/quality-checklist.md` (03-03 §make-plan)
- [ ] 3.2.4 Plan-finding rule; regenerate the agent through `install_agents.py` — `agent-templates/preflight-auditor.md`, `agents/preflight-auditor.md` (03-03 §preflight-auditor, §Regeneration)
- [ ] 3.2.5 Green phase: ST-44 … ST-50 pass

### Step 3.3: Implementation tests & hardening

**Reference**: 07 §Test Slices · AR #20, #23
**Objective**: Cross-file consistency and test registration.

- [ ] 3.3.1 Write implementation tests: helper commands named in make-plan exist; `agents/preflight-auditor.md` starts with `---` at byte 0 — `scripts/file-size-wiring.impl.test.mjs`
- [ ] 3.3.2 Add `scripts/file-size-planning-content.spec.test.mjs` to `codeops/test-map/content.json`; run `node bin/codeops-test.mjs check --strict`
- [ ] 3.3.3 Phase gate verification

**Deliverables**:
- [ ] Standards, make-plan, templates, checklist, preflight-auditor template and agent updated
- [ ] All verification passing

**Test slices**: content.guidance, scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/file-size-planning-content.spec.test.mjs`
**Verify (gate)**: `npm run verify`

---

## Phase 4: Execution-side wiring

> **Phase baseline tree**: _(recorded by the exec-plan skill)_
> **Reasoning**: high — authority rules (reserved split approval) and two regenerated agents

Specialist: `agent-pipeline-reviewer` reviews this phase (agent templates and regenerated agents).

### Step 4.1: Specification tests

**Reference**: 07 ST-51 … ST-60 · 03-03 §exec-plan, §Review packets and templates
**Objective**: Pin the exec-plan, quality-profile, and reviewer wording.

- [ ] 4.1.1 [spec-author] Write specification tests ST-51 … ST-60 — `scripts/file-size-execution-content.spec.test.mjs`
- [ ] 4.1.2 Red phase: run only `scripts/file-size-execution-content.spec.test.mjs`; confirm the cases fail

### Step 4.2: Implementation

**Reference**: 03-03 · AR #6, #8–#14, #20
**Objective**: exec-plan measures at phase end and reviewers honor verdicts.

- [ ] 4.2.1 Phase-start modification set, task-loop step 6, and the `### Phase-end file-size check` subsection steps 1–4 and 7 — `skills/exec-plan/execution-protocol.md` (03-03 §exec-plan)
- [ ] 4.2.2 Split path (step 5), spec-test precedence (step 6), new-concern re-judge, Session Summary line — `skills/exec-plan/execution-protocol.md` (03-03 §exec-plan)
- [ ] 4.2.3 Follow-up commit sentence and reviewer packet rows — `skills/exec-plan/commit-modes.md`, `_shared/quality-profile.md` (03-03 §exec-plan, §Review packets)
- [ ] 4.2.4 File-size bullet in both reviewer templates; regenerate `agents/correctness-reviewer.md` and `.opencode/agents/agent-pipeline-reviewer.md` through `install_agents.py` — `agent-templates/phase-reviewer.md`, `agent-templates/domain-specialist-reviewer.md` (03-03 §Review packets and templates, §Regeneration)
- [ ] 4.2.5 Green phase: ST-51 … ST-60 pass

### Step 4.3: Implementation tests & hardening

**Reference**: 07 §Test Slices · AR #20, #23
**Objective**: Cross-file consistency and test registration.

- [ ] 4.3.1 Add implementation tests: helper commands named in exec-plan exist; the two regenerated agents start with `---` at byte 0; `python3 scripts/install_agents.py --project . --check` reports no STALE agent — `scripts/file-size-wiring.impl.test.mjs`
- [ ] 4.3.2 Add `scripts/file-size-execution-content.spec.test.mjs` to `codeops/test-map/content.json`; run `node bin/codeops-test.mjs check --strict`
- [ ] 4.3.3 Phase gate verification

**Deliverables**:
- [ ] exec-plan protocol, commit modes, quality profile, two reviewer templates, two regenerated agents
- [ ] All verification passing

**Test slices**: content.guidance, scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/file-size-execution-content.spec.test.mjs`
**Verify (gate)**: `npm run verify`

---

## Phase 5: Acceptance

> **Phase baseline tree**: _(recorded by the exec-plan skill)_
> **Reasoning**: medium — manual end-to-end run of finished work

### Step 5.1: End-to-end acceptance

**Reference**: 07 §End-to-End Tests · RD-06 AC-1 … AC-13 · 01 Acceptance Criteria
**Objective**: Prove the judge works as a user runs it.

- [ ] 5.1.1 Run the 07 end-to-end scenario in a scratch git repository and record the three outcomes as the task note
- [ ] 5.1.2 Refresh this repository's local install (`node bin/index.mjs update --project --no-plugin`) and confirm `.opencode/skills/assess-file-size/SKILL.md` exists
- [ ] 5.1.3 Plan gate: `npm run verify` and `node bin/codeops-test.mjs check --strict`

**Deliverables**:
- [ ] RD-06 acceptance criteria 1–13 and the plan-local criteria met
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
5. ✅ Security hardened — path containment, argv-only git calls, sanitized registry writes, data-not-instructions rule
6. ✅ Documentation updated (README, layout convention, standards)
7. ✅ Code reviewed (post-phase reviews; `agent-pipeline-reviewer` for Phases 3–4)
8. ✅ Post-completion project re-analysis (handled by the exec-plan skill)
