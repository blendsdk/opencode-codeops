# Mandatory Test Selection Implementation Plan

> **Feature**: Keep explicitly included tests in task selection, stop leaf-test fan-out, and never report PASS for an uncovered include
> **Status**: Planning Complete
> **Created**: 2026-12-19 14:55
> **Implements**: gh:9
> **CodeOps Artifact Schema**: 1

## Overview

`codeops-test` is the selector exec-plan uses for task-level verification. Issue gh:9 showed two
selector defects. First, a spec test passed with `--include` disappears when its group's tier is
deferred at the current gate, and `run` then prints `PASS` and exits 0 without running anything
(reproduced on 2026-12-19 with a deliberately failing phase-tier spec). Second, editing a test file
that also matches its own group's `sources` glob is treated as a source change and schedules every
downstream group.

This plan fixes both in the pure selector, adds one coverage check to `run` so an included test that
no final command executes always fails visibly, and makes deferred test obligations visible as
"owed" with their next gate. Existing full-suite fallbacks are unchanged; there is no map schema
change and no migration — existing projects get the fix through `npx opencode-codeops update`.

## Minimum-Sufficient Baseline

**Original goal:** Deliver the M-scope fix for gh:9: included tests are never dropped, leaf test edits
do not fan out, and `run` never reports PASS for an uncovered include (AR-1).
**Smallest viable design:** Patch `bin/lib/test-selection.mjs` (match, fan-out, deferral, budget),
add one exported pure helper `findUncoveredIncludes`, call it from `commandRun` in
`bin/codeops-test.mjs` reusing the existing synthetic failed-entry path, and print next gate / owed
tests in `bin/lib/test-selection-explain.mjs` and `run`. Spec tests extend the two existing spec files.
**Excluded machinery:** issue gh:9 sections 3–6 — shadow rollout, timing percentiles, per-runner
discovery counting, new map fields for helpers/fixtures, plan-template changes (AR-1).
**Approved complexity:** None.

## Planning Coverage

> **Coverage**: 4/4 clusters · 12/12 categories · 16 candidates · 4 residual limits · Effort: high→unavailable (fail-open; C4 xhigh→unavailable) · Independence: mixed-effort
> **Freshness**: Coverage as of 2026-12-19; artifacts 00-ambiguity-register.md (AR-1..AR-12), hunt packet

| Cluster | Area | Examined | Not examined / limit | Candidates | Notes / limit | Confidence |
|---------|------|----------|----------------------|------------|---------------|------------|
| C1 Product and scope | selector, CLI run, explain, docs, standards | test-selection.mjs, codeops-test.mjs, explain, _shared/test-selection.md, both standards files, exec-plan include usage | no phase docs yet (design judged from register) | 4 | → AR-13, AR-15, AR-16, AR-17 | High |
| C2 Behavior and edges | match/deferral/fan-out, run flow, change collection | selector, commandRun, changes.mjs, target-based groups, CI template | explain internals, plan/shadow commands | 5 | → AR-13, AR-14, AR-15, AR-16 | High |
| C3 Technical and data | result consumers, schema, naming | all readers of deferred/selected/reasons, schema tier enum, repo map | changes.mjs internals, runner internals | 4 | → AR-13, AR-15, AR-17, AR-20 | High |
| C4 Risk and stakeholders | security of include paths, budget, compatibility | argv construction, budgetFor, exec-plan include flow, CI shards | runner timeouts, downstream maps | 3 | → AR-18, AR-19, AR-15; no security gap (includes never reach argv directly) | Med-High |

**Source note:** C1-001/C2-001/C2-004/C3-001 → AR-13; C2-002 → AR-14; C1-002/C2-003/C3-002/C4-003 → AR-15; C1-003/C2-005 → AR-16; C1-004/C3-004 → AR-17; C4-001 → AR-18; C4-002 → AR-19; C3-003 → AR-20.

## Document Index

| #   | Document                                       | Description                                 |
| --- | ---------------------------------------------- | ------------------------------------------- |
| AR  | [Ambiguity Register](00-ambiguity-register.md) | Zero-Ambiguity Gate decisions (audit trail) |
| 00  | [Index](00-index.md)                           | This document — overview and navigation     |
| 01  | [Requirements](01-requirements.md)             | Requirements and scope                      |
| 02  | [Current State](02-current-state.md)           | Current implementation analysis             |
| 03  | [Selector and Runner](03-01-selector-and-runner.md) | Technical specification                |
| 07  | [Testing Strategy](07-testing-strategy.md)     | Spec test cases and verification            |
| 99  | [Execution Plan](99-execution-plan.md)         | Phase, tasks and checklist                  |

## Quick Reference

### Usage Examples

```text
$ codeops-test run --gate task --baseline HEAD --include tests/e2e/flow.spec.js
a.e2e PASS 41ms
PASS

# after editing src/a/change.js
$ codeops-test run --gate task --baseline HEAD --include tests/e2e/flow.spec.js --group a.unit
include FAIL 0ms
include.uncovered: tests/e2e/flow.spec.js (no selected command runs this file; ...)
FAIL
```

### Key Decisions

| Decision | Outcome |
| -------- | ------- |
| Included owner vs tier deferral | Kept at every gate (AR-2, AR-14) |
| Changed slower-tier test | Deferred, listed as owed with next gate (AR-3, AR-7) |
| Fan-out seeds | Only `direct-source` groups; same-group test match is test-only (AR-4) |
| Uncovered include in `run` | Visible `include.uncovered` failure, exit 1 (AR-5, AR-13, AR-15, AR-16); deleted include fails in every mode (AR-22); not-yet-created include is a note (AR-21) |
| Includes vs ignorePaths / threshold / budget | Always relevant; count toward threshold and budget (AR-6, AR-8, AR-18) |

## Specialist Agents

**None** — the change touches the selector, CLI and docs only; the project's one specialist,
`agent-pipeline-reviewer`, is required only for `scripts/install_agents.py`, `bin/install-*.mjs`,
`bin/lib/opencode-install.mjs`, `agent-templates/**`, `agents/*.md` or AGENTS.md managed blocks.

_Detection evidence: AGENTS.md "Specialist agents" section; modification set in
[02-current-state.md](02-current-state.md) contains none of those paths._

## Related Files

- `bin/lib/test-selection.mjs`, `bin/lib/test-selection-explain.mjs`, `bin/codeops-test.mjs`
- `bin/test-selection.spec.test.mjs`, `bin/codeops-test.spec.test.mjs`, `bin/test-selection.impl.test.mjs`
- `_shared/test-selection.md`, `standards/coding-standards.md`, `standards/coding-standards-full.md`, `CHANGELOG.md`
