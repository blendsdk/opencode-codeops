# Testing Strategy: Test Design Guidance for Selection

> **Document**: 07-testing-strategy.md
> **Parent**: [Index](00-index.md)

## Testing Overview

### Coverage Goals

| Code type | Target |
| --------- | ------ |
| Core business logic | N/A — documentation and content tests only |
| Supporting modules / services | N/A |
| UI / glue / configuration | 100% of the new guidance sections pinned by content assertions |

- Test names state behavior: `should [expected behavior] when [condition]`.
- Integration tests cover key workflows when applicable; E2E tests are `N/A` because the change is
  Markdown guidance and content assertions only.
- Coverage is measured by phrase, link, registration, and boundary assertions rather than runtime
  line coverage.

## Test Slices & Groups

| Slice | Tier | Test Files | Sources | Depends On | Gate |
| ----- | ---- | ---------- | ------- | ---------- | ---- |
| `content.guidance` | task | `scripts/organize-tests-content.spec.test.mjs`, `scripts/organize-tests-content.impl.test.mjs` | `skills/**`, `_shared/**`, `standards/**`, `agents/**`, `agent-templates/**`, `references/**`, `codeops/**`, `.opencode/**` | `shared.schemas` | task |
| `content.guidance` | release | N/A — per-slice acceptance `manual`/`na` reason in `codeops/test-map/content.json`; full gate `npm run verify` | same | — | release |

Every slice has a task-tier test and a recorded per-slice acceptance reason in the existing map
(`codeops/test-map/content.json:65-66`); the full gate remains authoritative.

## 🚨 Specification Test Cases (MANDATORY — NON-NEGOTIABLE)

> These test cases are derived from `01-requirements.md`, this component specification, and the
> Ambiguity Register. They define expected content BEFORE it exists. Expectations are immutable
> oracles: fix the implementation, never the expectation.

### Organize-Tests Guidance

| # | Input / Scenario | Expected Output / Behavior | Source |
|---|------------------|----------------------------|--------|
| ST-69 | Read `skills/organize-tests/SKILL.md` | Contains a "Test design guidance" section with stable test identity, one behavior owner, explicit inputs/environment, cost tier, fast/slow split, meaningful failure/independent oracle, no implementation-mirroring tests, real local objects/fixed fixtures/reproducible seeds, and no behavior-under-test mocks; links `references/test-design.md` and both installed `_shared` protocols (`spec-first-ordering.md`, `test-selection.md`); states no schema/selector/audit/gate change | R1, R2, R3; AR-1, AR-2, AR-4 |
| ST-70 | Read `skills/organize-tests/references/test-design.md` | Carries the `> **CodeOps Artifact Schema**: 1` stamp; contains the detailed rules for per-adapter identity, one owning group per behavior with optional human `owner` separate, `requires`/`policy.requirements` environment probes, existing map tiers and 120/180 s budget, meaningful failure, independent spec oracle red then frozen, avoiding implementation-mirroring tests, real local objects/fixed fixtures/reproducible seeds/no mocks of behavior under test, advisory end-to-end witness with unchanged acceptance modes, synthetic/non-sensitive fixture data with no secrets/PII/production snapshots, shared helper placement in `sources`/`fullOnPaths`, and no new map fields | R1, R2, R3, R6; AR-1..AR-9 |
| ST-71 | Resolve every relative link in `SKILL.md` and `references/test-design.md` | Every link target exists both from the source path and from the installed sibling layout; SKILL and reference links to `_shared` use the correct installed depth (`../../_shared/...` from SKILL, `../../../_shared/...` from reference); no `${PLUGIN_ROOT}` or `.codex/` leak appears | R2, R4; AR-4, AR-5 |
| ST-72 | Inspect `scripts/organize-tests-content.spec.test.mjs` and its hardcoded reference/leak lists | `references/test-design.md` is linked from `SKILL.md`, appears in this suite's hardcoded reference and leak lists, and the task-tier map still runs both existing content test files with no map change | R4; AR-5 |
| ST-73 | Inspect skill description, safety rules, and reference boundary text | Description still says "Not for writing or editing tests"; safety rules still forbid editing, moving, deleting, or weakening a test; guidance states it is advisory for new or changed tests and leaves existing tests, acceptance modes, schema, audit, and full gate unchanged | R3; AR-1, AR-3 |

> The `Source` column lives in this plan. Test code traceability comments state the behavior in
> plain language and never cite plan paths or AR/ST IDs.

## Test Categories

### Specification Tests (from ST-cases above)

> Written BEFORE implementation. Filed as `organize-tests-content.spec.test.mjs`.

| Test File | ST Cases Covered | Component |
| --------- | ---------------- | --------- |
| `scripts/organize-tests-content.spec.test.mjs` | ST-69, ST-70, ST-71, ST-72, ST-73 | Organize-tests guidance |

### Implementation Tests (edge cases, internals)

> Written AFTER implementation. Filed as `organize-tests-content.impl.test.mjs`.

| Test File | Description | Priority |
| --------- | ----------- | -------- |
| `scripts/organize-tests-content.impl.test.mjs` | Reference exists and is discoverable; installed link depth resolves; no leak in the new reference; impl suite's hardcoded leak list includes `references/test-design.md`; safety/advisory wording remains consistent; no new test file/map entry is needed | High |

### Integration Tests

N/A — no runtime integration surface.

### End-to-End Tests

N/A — Markdown guidance and content assertions only; `npm run verify` is the release gate.

## Test Data

### Fixtures Needed

- Repository files read directly; no generated or temporary fixtures. Link and registration checks resolve paths in place.

### Mock Requirements

None — tests read real repository files.

## Verification Checklist

- [ ] All specification test cases (ST-69..ST-73) defined with concrete input/output pairs
- [ ] Every ST case traces to a requirement, spec doc, or AR entry
- [ ] Specification tests written BEFORE implementation
- [ ] Specification tests verified to FAIL before implementation (red phase)
- [ ] All specification tests pass after implementation (green phase)
- [ ] Implementation tests written for edge cases and internals
- [ ] All unit / integration / E2E tests pass
- [ ] No regressions in existing tests
- [ ] Full gate `npm run verify` passes

**Task verify**: `node --test scripts/organize-tests-content.spec.test.mjs scripts/organize-tests-content.impl.test.mjs`
**Task verify evidence**: 25 tests observed, 2026-12-21
**Verify (gate)**: `npm run verify`
