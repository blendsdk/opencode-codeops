# Execution Plan: Mandatory Test Selection

> **Document**: 99-execution-plan.md
> **Parent**: [Index](00-index.md)
> **Last Updated**: 2026-12-19 15:04
> **Progress**: 7/7 tasks (100%)
> **CodeOps Artifact Schema**: 1

## Overview

One phase in the compressed specification-first form: spec tests → red → implement → green →
impl tests → docs → gate.

**🚨 Update this document after EACH completed task!**

---

## Implementation Phases

| Phase | Title | Tasks |
| ----- | ----- | ----- |
| 1 | Mandatory includes, leaf-test fan-out and no false PASS | 7 |

**Total: 7 tasks across 1 phase**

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

---

## Phase 1: Mandatory includes, leaf-test fan-out and no false PASS

> **Phase baseline tree**: `669164d8ad05c78f1630884c1b66ec47e7a201b8` (HEAD tree after the plan commits, before the spec-test edits)
> **Reasoning**: high — fail-closed verification guard; a mistake produces a silent green result

### Step 1.1: Selector and runner fix

**Reference**: [03-01](03-01-selector-and-runner.md) · AR-2..AR-8, AR-13..AR-22
**Objective**: Included tests always run or fail visibly; leaf test edits stay local; deferred tests are listed as owed.

- [x] 1.1.1 [spec-author] Write spec tests ST-1..ST-20 in `bin/test-selection.spec.test.mjs` and ST-21..ST-28 in `bin/codeops-test.spec.test.mjs` (07) ✅ (completed: 2026-12-19 14:51; 27 ST cases added to both spec files; files load)
- [x] 1.1.2 Red phase: run the two declared spec files; confirm every case except the documented regression guards fails (07 §Specification Tests) ✅ (completed: 2026-12-19 14:51; red: 21 new cases fail; guards ST-3/5/6/8/14/15/25, ST-24a, ST-26b green)
- [x] 1.1.3 Implement 03-01 §Selector and §Explain in `bin/lib/test-selection.mjs` and `bin/lib/test-selection-explain.mjs`, and §Runner in `bin/codeops-test.mjs` ✅ (completed: 2026-12-19 14:54; task verify PASS (bin.runtime, plugin.runtime); tsc clean)
- [x] 1.1.4 Green phase: both declared spec files pass; the full selector/CLI suites still pass ✅ (completed: 2026-12-19 14:54; green: 63/63 spec; selector+CLI+docs suites 126/126)
- [x] 1.1.5 Write impl tests in `bin/test-selection.impl.test.mjs` (07 §Implementation Tests) ✅ (completed: 2026-12-19 14:55; 5 impl cases; task verify PASS)
- [x] 1.1.6 Update `_shared/test-selection.md` (§Selection rules 3, 4–5 and 7, §Spec tests and `--include` incl. not-created/deleted includes per AR-21/AR-22, §Evidence, helper/fixture guidance per AR-4, kept-group cost per AR-19), prime directive 5 in `standards/coding-standards.md` and `standards/coding-standards-full.md`, and add a `## Unreleased` Fixes entry to `CHANGELOG.md` (AR-12, AR-17) ✅ (completed: 2026-12-19 14:56; docs + CHANGELOG; task verify PASS (bin.runtime, content.guidance))
- [x] 1.1.7 Gate verification: `npm run verify` green (run with `CODEOPS_TMPDIR` unset in this harness — 02 §Risks) ✅ (completed: 2026-12-19 15:04; npm run verify exit 0, 1706/1706 (CODEOPS_TMPDIR unset))

**Deliverables**:
- [ ] Both gh:9 reproductions red before, green after
- [ ] All verification passing

**Test slices**: `bin.runtime` (task tier)
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD` plus `--include bin/test-selection.spec.test.mjs --include bin/codeops-test.spec.test.mjs` (run with `CODEOPS_TMPDIR` unset in this harness — 02 §Risks)
**Task verify evidence**: 1673 tests observed (threshold → full), 2026-12-19; 3 environment-only failures pass with `CODEOPS_TMPDIR` unset
**Verify (gate)**: `npm run verify`

---

## Dependencies

```
Phase 1 (single phase)
```

---

## Success Criteria

**Feature is complete when:**

1. ✅ All tasks completed
2. ✅ `npm run verify` passing
3. ✅ No warnings/errors
4. ✅ No dead code
5. ✅ Include paths never reach argv directly (security unchanged)
6. ✅ Documentation and CHANGELOG updated
7. ✅ Post-completion project re-analysis (handled by the exec-plan skill)
