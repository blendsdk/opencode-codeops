# Organize-Tests Guidance: Test Design Guidance for Selection

> **Document**: 03-01-organize-tests-guidance.md
> **Parent**: [Index](00-index.md)

## Overview

This component owns the documentation change and its content tests. There is no runtime code: the
product surface is the shipped Markdown read by agents and users, plus the existing content test
suites that pin it (AR-1, AR-4).

## Architecture

### Current Architecture

`skills/organize-tests/SKILL.md` is the entry protocol and links seven reference documents under
`references/`. Content tests read these files directly and check phrases, relative links, safety
wording, and path leaks.

### Proposed Changes

1. Add `skills/organize-tests/references/test-design.md` with selection-aware design guidance.
2. Add a concise "Test design guidance" section to `skills/organize-tests/SKILL.md` linking the
   new reference and carrying the high-signal rules for quick discovery.
3. Extend the two existing content test files with spec and implementation assertions and add the
   new reference to the hardcoded link/leak lists.
4. Record the change in `CHANGELOG.md` and the roadmap row.

## Implementation Details

### New File: `skills/organize-tests/references/test-design.md`

The reference carries the sibling schema stamp `> **CodeOps Artifact Schema**: 1`
(AR-4), is advisory for new or changed tests, and contains these sections (R1, R2, AR-1..AR-9):

| Section | Required content |
| ------- | ---------------- |
| Scope and boundary | Advisory for new or changed tests; existing tests are not edited; no metadata, schema, audit, or gate change (AR-1, AR-3) |
| Stable test identity | File-based groups use the repository-relative test path; target-based groups use the native target, package, or test ID; case names stay stable within that identity (AR-7) |
| One behavior owner | One owning group or slice per behavior; every test unit belongs to one group; the optional human `owner` field stays separate (AR-8) |
| Explicit inputs and environment | State inputs, fixtures, seeds, and required tools; declare tool/service needs through `requires` and `policy.requirements` probes; keep detailed notes in test code (AR-6) |
| Cost tier and fast/slow split | Cost tier is the existing `task`/`phase`/`release`/`acceptance` tier constrained by `durationSec` and the 120/180 s budget; fast deterministic contract checks are task-tier; slow integration, hardware, or end-to-end checks are phase/release/acceptance; never drop or weaken a test to meet budget (AR-2) |
| Meaningful failure and independent oracle | Assert observable behavior with a clear failure for the intended defect; avoid implementation-mirroring tests; derive spec expectations from the requirement, prove them red before code, and keep them frozen; link `_shared/spec-first-ordering.md` as canonical (AR-1, AR-4) |
| End-to-end witness and real objects | Prefer one small automated end-to-end witness per critical boundary where feasible; manual/external/na acceptance records remain valid; use real local objects, fixed fixtures, and reproducible seeds; mock only true external boundaries, never the behavior under test; slow external cases use existing probes and acceptance modes (AR-3, AR-6) |
| Fixture and environment data | Use synthetic or non-sensitive fixture data with reproducible seeds; no secrets, credentials, PII, or committed production snapshots (AR-9) |
| Shared helpers and fixtures | Shared helpers and fixtures belong in `sources` or `fullOnPaths` using the existing map rules; no new map fields (AR-6, links `_shared/test-selection.md`) |
| Checklist | A short author checklist tying the rules together for review |

Relative links from this reference use `../../../_shared/...` because the installed layout places
`_shared/` beside `skills/` (`bin/install-skills.mjs:51-59`). Do not link `standards/`, which is
plugin-injected rather than installed beside skills (AR-4).

### Updated File: `skills/organize-tests/SKILL.md`

Add a "Test design guidance" section before the AGENTS.md testing block (AR-4) with:

- links to `references/test-design.md`, `../../_shared/spec-first-ordering.md`, and
  `../../_shared/test-selection.md`;
- concise bullets naming stable test identity, one behavior owner, explicit inputs/environment,
  cost tier, fast/slow split, meaningful failure and independent oracle, no implementation-mirroring
  tests, real local objects/fixed fixtures/reproducible seeds, and no mocks of the behavior under
  test;
- a closing line that the guidance changes no map schema, selector rule, audit output, or full
  gate (AR-1, AR-3).

Keep the description (`Not for writing or editing tests`) and Safety rules unchanged.

### Updated Files: Content Tests

- `scripts/organize-tests-content.spec.test.mjs`: in the specification-test step, add ST-69..ST-73
  assertions and extend this suite's hardcoded reference list and leak-scan list with
  `references/test-design.md` (AR-5).
- `scripts/organize-tests-content.impl.test.mjs`: in the implementation-test step, add internal
  consistency checks for the advisory contract, reference registration, and installed-link depth;
  extend its leak list with `references/test-design.md` (AR-5).

No new test file or `codeops/test-map/` change is needed because `content.guidance` already runs
both files (`codeops/test-map/content.json:23-62`).

### Updated Files: Release and Roadmap

- `CHANGELOG.md` under `## Unreleased`: record the new guidance.
- `plans/00-roadmap.md`: add the issue-built full-plan row `T-20 — ... (gh:10)` linked to this
  plan, then sync its stage through exec-plan.

## Error Handling

| Error Case | Handling Strategy | AR Ref |
| ---------- | ----------------- | ------ |
| Guidance section or required phrase missing | ST-69/ST-70 content spec tests fail with the missing phrase | AR-4 |
| Reference link target missing or wrong depth | Link-resolution spec/impl tests fail | AR-4 |
| New reference omitted from leak or registration lists | ST-72 assertions fail | AR-5 |
| Advisory boundary or safety wording contradicted | ST-73/impl checks fail | AR-1, AR-3 |

> **Traceability:** Every error-handling strategy and design choice references the Ambiguity
> Register entry that resolved it. See `00-ambiguity-register.md`.

## Testing Requirements

- Content spec tests for required guidance phrases, links, and advisory boundary (ST-69..ST-73).
- Content impl tests for internal consistency, link depth, and leak-list registration.
- No runtime tests change; the full verify gate proves no regressions.
