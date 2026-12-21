# Test Design Guidance for Selection Implementation Plan

> **Feature**: Add selection-aware test-design guidance to `organize-tests`
> **Status**: Planning Complete
> **Created**: 2026-12-21 19:35
> **Implements**: gh:10
> **CodeOps Artifact Schema**: 1

## Overview

Issue gh:10 parked the broader test-design ideas from issue gh:9 sections 3–6 until concrete
evidence appeared. The picked-up item is the first deferred direction: document how to design tests
for selection inside the `organize-tests` skill. Existing guidance explains how to inventory and
group tests, but it does not tell authors how stable identity, ownership, cost, fixtures, and
oracles keep selection truthful.

This docs-only change adds a concise entry section and a focused reference under
`skills/organize-tests/`. The guidance is advisory for new or changed tests and preserves the
skill's non-destructive contract: it never edits tests and does not change the selector, map
schema, audit rules, or full gate. Content tests in the existing suite pin the guidance and its
links.

## Minimum-Sufficient Baseline

**Original goal:** Pick up one deferred item from issue gh:10 with concrete repository evidence:
test-design guidance in `organize-tests` (stable test identity, one behavior owner, cost tier,
fast/slow split).
**Smallest viable design:** Add a short "Test design guidance" section to
`skills/organize-tests/SKILL.md`, a new `skills/organize-tests/references/test-design.md`, and
focused content assertions in the existing `organize-tests` content tests; record the change in
`CHANGELOG.md` and the roadmap.
**Excluded machinery:** The other deferred gh:10 items — plan-level test obligations, measured
cost evidence, shadow rollout changes, and optional shared-helper/fixture map fields — and any
runtime selector, schema, or audit change (AR-1, AR-2, AR-3, AR-6).
**Approved complexity:** None.

## Planning Coverage

> **Coverage**: 4/4 clusters · 12/12 categories · 24 candidates · 4 residual limits · Effort: high→unavailable (C4 xhigh→unavailable, fail-open) · Independence: mixed-effort
> **Freshness**: Coverage as of 2026-12-21; artifacts issue action boundary, `skills/organize-tests/**`, `_shared/test-selection.md`, `_shared/spec-first-ordering.md`, `standards/coding-standards-full.md`, content tests, and test map config

| Cluster | Area | Examined | Not examined / limit | Candidates | Notes / limit | Confidence |
|---------|------|----------|----------------------|------------|---------------|------------|
| C1 Product and scope | skill entry, protocol, references, shared selection docs, standards, content tests, map config | `skills/organize-tests/**`, `_shared/test-selection.md`, `_shared/spec-first-ordering.md`, standards, content tests, map config | plan docs did not exist yet; runtime selector out of scope | 6 | merged into AR-1..AR-6 | high |
| C2 Behavior and edges | skill boundaries, map vocabulary, acceptance modes, content-test wiring, slow/external cases | skill and references, selection protocol, spec-first protocol, content tests, map config | plan docs did not exist yet; runtime selector out of scope | 5 | merged into AR-1..AR-6 | high |
| C3 Technical and data | identity, cost tier, ownership, data mapping, placement, canonical ownership, witness definition | skill and references, schema, selection protocol, spec-first protocol, installer, content tests | plan docs did not exist yet; runtime selector and schema changes out of scope | 7 | merged into AR-1..AR-8 | high |
| C4 Risk and stakeholders | fixture data protection, cost tier, environment probes, safety contract, canonical links, witness modes | issue boundary, skill and references, selection protocol, spec-first protocol, standards, installer | plan docs did not exist yet; downstream projects and runtime internals out of scope | 6 | merged into AR-1..AR-9; effort xhigh unavailable | medium |

**Source note:** C1-CV001/C1-CV005/C2-CV001/C4-CV004 → AR-1; C1-CV002/C2-CV002/C3-CV002/C4-CV002 → AR-2; C1-CV003/C2-CV003/C3-CV007/C4-CV006 → AR-3; C1-CV004/C3-CV005/C3-CV006/C4-CV005 → AR-4; C1-CV006/C2-CV004 → AR-5; C2-CV005/C3-CV004/C4-CV003 → AR-6; C3-CV001 → AR-7; C3-CV003 → AR-8; C4-CV001 → AR-9.

## Document Index

| #   | Document                                       | Description                                 |
| --- | ---------------------------------------------- | ------------------------------------------- |
| AR  | [Ambiguity Register](00-ambiguity-register.md) | Zero-Ambiguity Gate decisions (audit trail) |
| 00  | [Index](00-index.md)                           | This document — overview and navigation     |
| 01  | [Requirements](01-requirements.md)             | Issue-derived requirements and scope        |
| 02  | [Current State](02-current-state.md)           | Current guidance and content-test analysis  |
| 03  | [Organize-Tests Guidance](03-01-organize-tests-guidance.md) | Guidance and reference specification |
| 07  | [Testing Strategy](07-testing-strategy.md)     | Spec test cases and verification            |
| 99  | [Execution Plan](99-execution-plan.md)         | Phase, tasks, and checklist                 |

## Quick Reference

### Usage Examples

```bash
node --test scripts/organize-tests-content.spec.test.mjs scripts/organize-tests-content.impl.test.mjs
npm run verify
```

### Key Decisions

| Decision | Outcome |
| -------- | ------- |
| Guidance scope | Advisory for new or changed tests; no metadata, schema, audit, or test edits (AR-1) |
| Cost vocabulary | Reuses existing map tiers, `durationSec`, and 120/180 s budgets (AR-2) |
| Guidance home | `SKILL.md` entry section plus `references/test-design.md` with installed `_shared` links (AR-4) |

## Specialist Agents

**None** — the change modifies `skills/organize-tests/**`, two existing content test files,
`CHANGELOG.md`, and the roadmap, and links the read-only `_shared` protocols; the project's one
specialist, `agent-pipeline-reviewer`, is required only for `scripts/install_agents.py`,
`bin/install-*.mjs`, `bin/lib/opencode-install.mjs`, `agent-templates/**`, `agents/*.md`, or
AGENTS.md managed blocks.

_Detection evidence: AGENTS.md "Specialist agents" section; the modification set in
[02-current-state.md](02-current-state.md) contains none of those paths._

## Related Files

- `skills/organize-tests/SKILL.md`
- `skills/organize-tests/references/test-design.md` (new)
- `scripts/organize-tests-content.spec.test.mjs`
- `scripts/organize-tests-content.impl.test.mjs`
- `CHANGELOG.md`
- `plans/00-roadmap.md`
