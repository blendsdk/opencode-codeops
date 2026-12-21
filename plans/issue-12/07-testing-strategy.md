# Testing Strategy: Deliver Finish Restore

> **Document**: 07-testing-strategy.md
> **Parent**: [Index](00-index.md)

## Testing Overview

### Coverage Goals

| Code type | Target |
| --------- | ------ |
| Core business logic | N/A — skill content and content assertions only |
| Supporting modules / services | N/A — restore helper already covered by existing tests |
| UI / glue / configuration | 100% of the new finish-step call and guards pinned by content assertions |

- Test names state behavior: `should [expected behavior] when [condition]`.
- Integration tests are N/A: Markdown skill content and content assertions only; the existing
  workspace helper tests remain the runtime contract oracle.
- E2E is N/A; full gate `npm run verify` is the release gate.

## Test Slices & Groups

| Slice | Tier | Test Files | Sources | Depends On | Gate |
| ----- | ---- | ---------- | ------- | ---------- | ---- |
| `content.guidance` | task | `scripts/deliver-skill-entry-content.spec.test.mjs`, `scripts/deliver-skill-finish-content.spec.test.mjs`, `scripts/deliver-skill-content.impl.test.mjs` | `skills/**`, `_shared/**`, `standards/**`, `agents/**`, `agent-templates/**`, `references/**`, `codeops/**`, `.opencode/**` | `shared.schemas` | task |
| `content.guidance` | release | N/A — per-slice acceptance `manual`/`na` reason in `codeops/test-map/content.json`; full gate `npm run verify` | same | — | release |

Every slice has a task-tier test and a recorded per-slice acceptance reason in the existing map
(`codeops/test-map/content.json:64-68`); the full gate remains authoritative.

## 🚨 Specification Test Cases (MANDATORY — NON-NEGOTIABLE)

> These test cases are derived from `01-requirements.md`, the component specification, and the
> Ambiguity Register. They define expected content BEFORE it exists. Expectations are immutable
> oracles: fix the implementation, never the expectation.

### Deliver Finish Restore

| # | Input / Scenario | Expected Output / Behavior | Source |
|---|------------------|----------------------------|--------|
| ST-74 | Read `skills/deliver/SKILL.md` sections 4 and 10 | Section 4 and section 10 contain the valid command `codeops_deliver_workspace.py restore --root . --branch <originalBranch>`. Section 10 places the restore step after follow-up and PR handling (including when that handling ends `stopped`) and before report/outcome rendering, gated on `restoreOriginal` true, non-null `originalBranch`, and a clean worktree. Report and status-comment `branch` fields still name `codeops/issue-N`, not the restored branch | R1, R3; AR-2, AR-4 |
| ST-75 | Read `skills/deliver/SKILL.md` section 10 | States never to restore on a dirty tree or when `originalBranch` is null, keeps pushed delivery work intact on failure, and introduces no new reason code or report/merge/close default change | R2, R3; AR-3 |

> The `Source` column lives in this plan. Test code traceability comments state the behavior in
> plain language and never cite plan paths or AR/ST IDs.

## Test Categories

### Specification Tests (from ST-cases above)

> Written BEFORE implementation. Filed in the existing finish content spec suite.

| Test File | ST Cases Covered | Component |
| --------- | ---------------- | --------- |
| `scripts/deliver-skill-entry-content.spec.test.mjs` | Existing ST-42 restore assertion updated for `--root .` | Deliver workspace contract |
| `scripts/deliver-skill-finish-content.spec.test.mjs` | ST-74, ST-75 | Deliver finish restore |

### Implementation Tests (edge cases, internals)

> Written AFTER implementation. Filed in the existing skill content impl suite.

| Test File | Description | Priority |
| --------- | ----------- | -------- |
| `scripts/deliver-skill-content.impl.test.mjs` | Section-10 extraction requires the restore helper invocation with `--root .`, the `restoreOriginal`/`originalBranch` guard text, and report/status branch wording, so the finish contract cannot pass on section 4 alone; existing helper-boundary checks stay intact | High |

### Integration Tests

N/A — existing workspace helper tests (`scripts/codeops_deliver_workspace_restore.spec.test.mjs`)
already cover clean restore and dirty-tree refusal and are unchanged.

### End-to-End Tests

N/A — Markdown skill content and content assertions only; `npm run verify` is the release gate.

## Test Data

### Fixtures Needed

- Repository files read directly; no generated fixtures. Section extraction runs in memory.

### Mock Requirements

None — tests read real repository files.

## Verification Checklist

- [ ] All specification test cases (ST-74, ST-75) defined with concrete input/output pairs
- [ ] Every ST case traces to a requirement, spec doc, or AR entry
- [ ] Specification tests written BEFORE implementation
- [ ] Specification tests verified to FAIL before implementation (red phase)
- [ ] All specification tests pass after implementation (green phase)
- [ ] Implementation tests written for edge cases and internals
- [ ] All unit / integration / E2E tests pass
- [ ] No regressions in existing tests
- [ ] Full gate `npm run verify` passes

**Task verify**: `node --test scripts/deliver-skill-entry-content.spec.test.mjs scripts/deliver-skill-finish-content.spec.test.mjs scripts/deliver-skill-content.impl.test.mjs`
**Task verify evidence**: 15 tests observed, 2026-12-21
