# Execution Plan: Test Design Guidance for Selection

> **Document**: 99-execution-plan.md
> **Parent**: [Index](00-index.md)
> **Last Updated**: 2026-12-21 19:52
> **Progress**: 9/9 tasks (100%)
> **CodeOps Artifact Schema**: 1

## Overview

Add advisory test-design guidance to `organize-tests`, pin it with existing content tests, and
record the change in release notes and the roadmap. This is a docs/content-only plan with no
runtime selector, schema, or audit change.

**🚨 Update this document after EACH completed task!**

---

## Implementation Phases

| Phase | Title | Tasks |
| ----- | ----- | ----- |
| 1 | Organize-tests test design guidance | 9 |

**Total: 9 tasks across 1 phase** (no fabricated hour estimates — scope is bounded by the
task-size criteria in [quality-checklist.md](../../.opencode/skills/make-plan/quality-checklist.md))

> **⚠️ EXECUTION RULE — APPLIES TO EVERY AGENT EXECUTING THIS PLAN:**
>
> The task checkboxes in the phase sections below are the **single source of truth** for
> progress. Every task line appears exactly once in this document. The executing agent MUST:
>
> 1. **Record every transition with one call** —
>    `python3 scripts/codeops_plan.py mark --plan plans/issue-10 --task <id> --state implemented`
>    on implementation (`[~]`), `--state done` on verify pass (`[x]`),
>    `--state blocked --note "<short reason>"` on a blocker (`[!]`). `mark` writes the timestamped
>    status suffix, refreshes the Progress header and Last Updated stamp (only `[x]` counts as
>    complete), and prints the progress bar — never batch or hand-edit updates (the one exception:
>    restoring a resolved `[!]` task to `[ ]` before it is implemented).
> 2. **Resume** by scanning the phase sections top-to-bottom: the first `[~]` task is resumed
>    first, else the first `[ ]` task. The plan lifecycle is `Ready`, `Executing`, `Done`, or
>    `Blocked`, derived from these markers.
>
> Failure to keep the marks current means progress is invisible after crashes, context resets, or
> session handoffs.

---

## Phase 1: Organize-tests test design guidance

> **Phase baseline tree**: 3940b26f1638f3882fdd0107d60200dffe986785
> **Scope mode**: strict
> **Expected modification set**: `skills/organize-tests/SKILL.md`, `skills/organize-tests/references/test-design.md`, `scripts/organize-tests-content.spec.test.mjs`, `scripts/organize-tests-content.impl.test.mjs`, `CHANGELOG.md`, `plans/00-roadmap.md`, `plans/issue-10/**`, `codeops/file-size-decisions.md`
> **Reasoning**: low — bounded documentation and content-test change

### Step 1.1: Specification Tests

**Reference**: 03-01 §Implementation Details · 07-testing-strategy.md §Organize-Tests Guidance ST-69..ST-73 · AR #1, #2, #3, #4, #5, #6, #7, #8, #9
**Objective**: Pin the promised guidance, links, registration, and advisory boundary before writing it.
**Red verify**: `node --test scripts/organize-tests-content.spec.test.mjs`

- [x] 1.1.1 [spec-author] Write specification tests ST-69..ST-73 in `scripts/organize-tests-content.spec.test.mjs`, including updating that suite's hardcoded reference and leak lists for `references/test-design.md` ✅ (completed: 2026-12-21 19:40; ST-69..ST-73 authored in spec suite; lists updated)
- [x] 1.1.2 [red-phase] Run the specification tests and confirm ST-69..ST-73 fail (red phase) — `node --test scripts/organize-tests-content.spec.test.mjs` ✅ (completed: 2026-12-21 19:40; red 7 failures observed)

**Deliverables**:
- [ ] New ST assertions in `scripts/organize-tests-content.spec.test.mjs`
- [ ] Recorded red-phase evidence

### Step 1.2: Implementation

**Reference**: 03-01 §New File, §Updated File, §Updated Files: Content Tests · AR #1..#9
**Objective**: Ship the guidance and reference, then make the specification tests green.

- [x] 1.2.1 Create `skills/organize-tests/references/test-design.md` with the guidance sections and installed `_shared` cross-links (AR-1..AR-9) ✅ (completed: 2026-12-21 19:41; reference created with schema stamp)
- [x] 1.2.2 Add the "Test design guidance" section and reference link to `skills/organize-tests/SKILL.md` (AR-4) ✅ (completed: 2026-12-21 19:41; SKILL section added; task verify 30 pass)
- [x] 1.2.3 Run the specification tests and confirm ST-69..ST-73 pass (green phase) — `node --test scripts/organize-tests-content.spec.test.mjs` ✅ (completed: 2026-12-21 19:41; green 30 pass)

**Deliverables**:
- [ ] New reference file and SKILL section
- [ ] Recorded green-phase evidence

### Step 1.3: Implementation Tests & Hardening

**Reference**: 03-01 §Error Handling · 07-testing-strategy.md §Implementation Tests · AR #5, #1, #3
**Objective**: Cover internal consistency, registration, and completion evidence.

- [x] 1.3.1 Add implementation tests in `scripts/organize-tests-content.impl.test.mjs` for reference registration, installed link depth, its hardcoded leak list including `references/test-design.md`, and advisory/safety consistency ✅ (completed: 2026-12-21 19:44; impl tests 33 pass)
- [x] 1.3.2 Update `CHANGELOG.md` with the user-facing guidance entry ✅ (completed: 2026-12-21 19:47; changelog updated; task verify 33 pass)
- [x] 1.3.3 Update `plans/00-roadmap.md` with the issue-built plan row and link (R5) ✅ (completed: 2026-12-21 19:50; roadmap row Executing)
- [x] 1.3.4 Run the full gate and confirm all checks pass — `npm run verify` ✅ (completed: 2026-12-21 19:52; full verify 1965 pass)

**Deliverables**:
- [ ] Implementation test additions
- [ ] Release-note and roadmap updates
- [ ] Full gate passing

**Test slices**: `content.guidance` task tier runs both content test files; release gate is the
full suite (`npm run verify`).
**Task verify**: `node --test scripts/organize-tests-content.spec.test.mjs scripts/organize-tests-content.impl.test.mjs`
**Verify (gate)**: `npm run verify`

---

## Dependencies

```
Phase 1
```

---

## Success Criteria

**Feature is complete when:**

1. ✅ All phases completed
2. ✅ All verification passing (`npm run verify`)
3. ✅ No warnings/errors
4. ✅ No dead code — no unused parameters, functions, classes, or modules
5. ✅ Security hardened — fixture data guidance keeps secrets and PII out of tests
6. ✅ Documentation updated
7. ✅ Code reviewed (preflight passed)
8. ✅ Post-completion project re-analysis (handled by the exec-plan skill)
