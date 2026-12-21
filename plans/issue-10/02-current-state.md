# Current State: Test Design Guidance for Selection

> **Document**: 02-current-state.md
> **Parent**: [Index](00-index.md)

## Existing Implementation

### What Exists

`skills/organize-tests/SKILL.md` adopts a test-impact map: preflight, inventory, slice proposal,
dependency graph, tier assignment, command synthesis, preview, shadow, staged apply, verify, and
refresh/audit (`skills/organize-tests/SKILL.md:30-118`). It states that the skill never edits,
moves, deletes, or weakens a test (`:13-15`, `:147`) and describes itself as not for writing or
editing tests (`:3`).

Existing references cover inventory and slicing (`references/analysis-protocol.md:25-52`),
language adapters (`references/language-adapters.md`), shadow adoption
(`references/shadow-mode.md`), map health (`references/map-health.md`), testing-block ownership
(`references/agents-testing-block.md`), CI templates, and wrappers. None gives test authors
selection-aware design guidance.

The map model already owns tiers (`task`, `phase`, `release`, `acceptance`), `durationSec`,
budgets (120 s target, 180 s acceptable), `requires` probes, per-slice acceptance records, and
shared-helper placement through `sources` or `fullOnPaths` (`_shared/test-selection.md:33-45`,
`:70-81`). The standards and spec-first protocol already own meaningful failures, real objects over
mocks, end-to-end tests, and the immutable spec oracle (`standards/coding-standards-full.md:107-115`,
`_shared/spec-first-ordering.md:5-11`, `:59-62`).

### Relevant Files

| File | Purpose | Changes Needed |
| ---- | ------- | -------------- |
| `skills/organize-tests/SKILL.md` | Skill entry point and protocol | Add concise "Test design guidance" section and reference link (AR-4) |
| `skills/organize-tests/references/test-design.md` | New detailed guidance | Create with selection-aware rules and canonical cross-links (AR-1..AR-9) |
| `scripts/organize-tests-content.spec.test.mjs` | Content spec tests | Add ST-69..ST-73 assertions; register new reference in link/leak lists (AR-5) |
| `scripts/organize-tests-content.impl.test.mjs` | Content impl tests | Add advisory-consistency and reference registration checks; extend leak list (AR-5) |
| `CHANGELOG.md` | Release notes | Add user-facing guidance entry |
| `plans/00-roadmap.md` | Roadmap tracker | Add/link issue-built plan row (R5) |

### Code Analysis

No existing test-design reference file exists under `skills/organize-tests/references/`. The
content tests hardcode the reference files they check for path leaks
(`scripts/organize-tests-content.spec.test.mjs:171-200`,
`scripts/organize-tests-content.impl.test.mjs:110-125`) and require every reference linked from
`SKILL.md` to exist (`scripts/organize-tests-content.spec.test.mjs:171-177`). The test map runs
both content test files through the `content.guidance` task group
(`codeops/test-map/content.json:23-62`).

## File-size verdicts

| Path | Lines | Verdict | Reason / AR |
| ---- | ----- | ------- | ----------- |
| `skills/organize-tests/SKILL.md` | 171 | excluded (docs-config) | Helper excludes documentation/config files; one cohesive skill protocol |
| `scripts/organize-tests-content.spec.test.mjs` | 201 | under threshold | Below the 300-line test threshold; one skill contract suite |
| `scripts/organize-tests-content.impl.test.mjs` | 126 | under threshold | Below the 300-line test threshold; one skill internals suite |
| `CHANGELOG.md` | — | excluded (docs-config) | Release notes are documentation |

`_shared/test-selection.md` is a read-only link target, not a modified file, and is omitted from
this verdict list.

## Gaps Identified

### Gap 1: No selection-aware test design guidance

**Current Behavior:** `organize-tests` explains how to build and audit a map, while the test-authoring guidance it refers to (stable identity, ownership, cost tier, fixtures, oracle) is absent from the skill and its references (`skills/organize-tests/SKILL.md:30-143`).
**Required Behavior:** A concise entry section and focused reference give selection-aware design rules without changing skill behavior or the map contract (AR-4, R1, R2).
**Fix Required:** Add `references/test-design.md`, link it from `SKILL.md`, and pin the content with tests (AR-5).

### Gap 2: Existing rules are split across canonical docs

**Current Behavior:** Shared testing rules live in standards and `_shared` protocols; linking `standards/` from an installed skill would break because only `_shared` and `references` are installed beside skills (`bin/install-skills.mjs:51-59`).
**Required Behavior:** The new reference states only selection-specific guidance and cross-links installed `_shared` documents at the correct depth (AR-4).
**Fix Required:** Use `../../../_shared/...` links in the new reference and test them.

## Dependencies

### Internal Dependencies

- `skills/organize-tests/SKILL.md` and `references/` packaging (`bin/install-skills.mjs:161-175`).
- `scripts/organize-tests-content.spec.test.mjs` and `.impl.test.mjs`.
- `codeops/test-map/content.json` task-tier command (already includes both content test files).

### External Dependencies

- None.

## Risks and Concerns

| Risk | Likelihood | Impact | Mitigation |
| ---- | ---------- | ------ | ---------- |
| Guidance duplicates canonical rules and drifts | Med | Med | Cross-link `_shared` docs; keep local text concise and selection-specific (AR-4) |
| New reference escapes link or leak checks | Med | Med | Add it to both hardcoded reference/leak lists and pin with tests (AR-5) |
| Guidance read as new validation or test-edit mandate | Low | High | State advisory boundary and no-edit/acceptance preservation in skill and reference (AR-1, AR-3) |
| Broken installed link depth | Low | Med | Follow installer layout and assert relative target exists (AR-4) |
