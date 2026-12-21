# Test Design for Selection

> **CodeOps Artifact Schema**: 1

This reference gives selection-aware test design guidance. It is advisory for new or changed
tests: existing tests are not edited, moved, deleted, or weakened by `organize-tests`. The
guidance adds no map schema fields, changes no audit output, and preserves the full gate.

Use these rules when adding or changing tests in a project that has a test map (or may adopt one).
The map's selector and tiers are defined in
[`_shared/test-selection.md`](../../../_shared/test-selection.md); the specification-first oracle
contract is defined in
[`_shared/spec-first-ordering.md`](../../../_shared/spec-first-ordering.md). Those documents stay
canonical; this reference adds only selection-specific guidance.

## Stable test identity

Keep the identity the selector uses stable across refactors and renames:

- **File-based groups** use the repository-relative test file path as identity. Move or rename a
  file only with its map ownership update.
- **Target-based groups** use the native target, package, or test ID discovered by the adapter.
- Keep test-case names stable within that file, target, or test ID so failures and obligations
  remain traceable.

## One behavior owner

Each behavior has one owning group or slice, and each test unit belongs to one group. Do not
duplicate the same behavior across groups. The optional human owner field (`owner`) records a
person or team and stays separate from behavior ownership; it is not required by this guidance.
Use shared helpers and fixtures in a group's `sources` or in `policy.fullOnPaths`, using the
existing map rules with no new map fields.

## Explicit inputs and environment

State the inputs, fixtures, seeds, and required tools in the test or its local evidence. Model
declared environment needs with the existing map fields:

- Use `requires` names with a matching `policy.requirements` probe so a missing tool or service
  fails visibly instead of producing a misleading pass.
- Use `durationSec` for cost estimates and per-slice `acceptance` records for manual or external
  verification.
- Keep detailed environment notes and secrets-free setup steps in test code or local evidence;
  do not invent new input, environment, or seed map fields.

## Cost tier and fast/slow split

Cost tier means the existing map tier: `task`, `phase`, `release`, or `acceptance`, constrained by
`durationSec` and the task budget of 120 s target and 180 s acceptable.

- Put fast deterministic contract checks in the `task` tier.
- Put slow integration, database, hardware, or browser observations in `phase`, `release`, or
  `acceptance`.
- Split a slice when its task tier exceeds the budget or covers unrelated behavior. Never drop,
  skip, or weaken a test to make the budget green.

## Meaningful failure and the independent oracle

Every test should have a meaningful failure message that names the intended defect. Test
observable behavior and contracts, not private structure or a copy of the implementation; avoid
implementation-mirroring tests.

Keep an independent spec oracle: derive expectations from the requirement or external contract,
prove the test fails red before code, and keep it frozen once green. A failing spec test means the
implementation is wrong, never the test.

## End-to-end witness and real objects

Keep one small end-to-end witness per critical boundary where feasible, preferring a release or
acceptance-tier test that crosses the boundary once. Existing acceptance modes remain valid:
`manual`, `external`, and `na` per-slice acceptance records stay unchanged and are not tightened
by this guidance.

Prefer real local objects, fixed fixtures, and reproducible seeds. Mock only true external
boundaries, never the behavior under test, and avoid implementation-mirroring tests. For slow
external or hardware observations that cannot run deterministically, use the existing `requires`
probes, higher-tier groups, and `manual` or `external` acceptance modes instead of faking the
system under test.

## Fixture and environment data

Use synthetic or non-sensitive fixture data with reproducible seeds. There must be no secrets,
credentials, PII, or committed production snapshots in fixtures, test files, or environment notes.
Keep sensitive values in a local environment or secret manager outside the repository.

## Author checklist

- [ ] Test identity (file path or native target/ID) and case name are stable.
- [ ] One owning group covers the behavior; helpers and fixtures use `sources` or `fullOnPaths`.
- [ ] Inputs, seeds, and environment needs are explicit; `requires` has a `policy.requirements` probe.
- [ ] The test sits in the correct cost tier and the fast/slow split respects the 120/180 s budget.
- [ ] Failure message names the broken behavior; the test is not an implementation mirror.
- [ ] Spec expectations are independent, red before code, and frozen once green.
- [ ] A small end-to-end witness covers each critical boundary where feasible.
- [ ] Fixtures use real local objects, fixed data, reproducible seeds, and no secrets or PII.
