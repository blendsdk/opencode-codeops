# Deliver Finish Restore Implementation Plan

> **Feature**: Restore the original branch at deliver finish
> **Status**: Planning Complete
> **Created**: 2026-12-21 20:15
> **Implements**: gh:12
> **CodeOps Artifact Schema**: 1

## Overview

Issue #12 reports that a clean `deliver` run finished `done` but left the checkout on the feature
branch (`codeops/issue-10`) instead of returning to `main`, even though the workspace contract
requires restore on a clean run. The root cause is in the deliver skill finish flow: section 4
states the restore rule, but section 10 never repeats an explicit finish step, so the executed run
skipped it.

This is a documentation and content-test bug fix. The tracked change updates
`skills/deliver/SKILL.md` section 10 with an explicit clean-tree restore step and dirty/null
guard, then pins the behavior in the existing deliver finish spec and skill impl content suites.
No helper, runtime code, reason code, schema, or map registration changes. Existing helper tests
already prove clean restore and dirty-tree refusal.

## Minimum-Sufficient Baseline

**Original goal:** Fix the deliver finish flow so a clean `done` run returns the checkout to the
branch that was active when the run started.
**Smallest viable design:** Add one explicit restore step to `skills/deliver/SKILL.md` section 10
using the existing workspace restore command, extend the two existing deliver content test files,
and record the fix in `CHANGELOG.md` and the roadmap.
**Excluded machinery:** No helper changes, no new test file or map entry, no new reason codes, no
outcome/report shape change, and no installer or `.opencode/` changes.
**Approved complexity:** None.

## Planning Coverage

> **Coverage**: 4/4 clusters · 12/12 categories · 10 candidates · 4 residual limits · Effort: high→unavailable (C4 xhigh→unavailable, fail-open) · Independence: inline fallback
> **Freshness**: Coverage as of 2026-12-21; artifacts issue #12 action boundary, `skills/deliver/SKILL.md`, `scripts/codeops_deliver_workspace.py`, `scripts/deliver-skill-finish-content.spec.test.mjs`, `scripts/deliver-skill-content.impl.test.mjs`, `codeops/test-map/content.json`, `CHANGELOG.md`, `plans/00-roadmap.md`

| Cluster | Area | Examined | Not examined / limit | Candidates | Notes / limit | Confidence |
|---------|------|----------|----------------------|------------|---------------|------------|
| C1 Product and scope | issue #12 boundary, deliver finish section, restore helper, changelog/roadmap expectations | deliver skill §4 and §10; workspace restore helper; issue acceptance criteria | live TUI/CLI agent adherence is runtime behavior | 3 | merged into AR-1, AR-2, AR-5 | high |
| C2 Behavior and edges | finish ordering, follow-ups/PR, clean/dirty/null gating, restore failure | §10 flow, workspace check and restore outputs, existing restore tests | concurrent git changes during restore are outside the helper contract | 3 | merged into AR-2, AR-3 | high |
| C3 Technical and data | content-test placement, map registration, installed vs source layout, reason catalog | finish/impl content suites, test-map content group, helper reason catalog | installer copy is ignored project state | 2 | merged into AR-4, AR-6 | high |
| C4 Risk and stakeholders | false switch risks, pushed-delivery preservation, release notes/roadmap traceability | clean-tree guard, dirty-tree refusal, roadmap convention, changelog style | no runtime credentials or external services involved | 2 | merged into AR-3, AR-5 | medium |

**Source note:** C1-CV001/C1-CV002/C3-CV001 → AR-1; C1-CV003/C2-CV001/C2-CV002 → AR-2; C2-CV003/C4-CV001 → AR-3; C3-CV002/C4-CV002 → AR-4; C1-CV004 → AR-5; C3-CV003 → AR-6. Discovery (DQ keys): not used.

## Document Index

| #   | Document | Description |
| --- | -------- | ----------- |
| AR  | [Ambiguity Register](00-ambiguity-register.md) | Zero-Ambiguity Gate decisions (audit trail) |
| 00  | [Index](00-index.md) | This document — overview and navigation |
| 01  | [Requirements](01-requirements.md) | Issue-derived requirements and scope |
| 02  | [Current State](02-current-state.md) | Existing finish contract, helper behavior, and test analysis |
| 03  | [Deliver Finish Restore](03-01-deliver-finish-restore.md) | Exact skill wording and content-test specification |
| 07  | [Testing Strategy](07-testing-strategy.md) | Spec test cases and verification |
| 99  | [Execution Plan](99-execution-plan.md) | Phase, tasks, and checklist |

## Quick Reference

### Usage Examples

```bash
node --test scripts/deliver-skill-entry-content.spec.test.mjs scripts/deliver-skill-finish-content.spec.test.mjs scripts/deliver-skill-content.impl.test.mjs
npm run verify
```

### Key Decisions

| Decision | Outcome |
| -------- | ------- |
| Scope | Skill §4/§10 wording and content tests only; helper and reason catalog unchanged (AR-1) |
| Finish placement | Restore with `--root .` after follow-up/PR handling (including `stopped`) and before report, gated by clean tree and `restoreOriginal`/`originalBranch`; report/status branch stays `codeops/issue-N` (AR-2, AR-3) |
| Test placement | Update entry spec assertion; extend existing finish spec and skill impl content suites; no new test file or map entry (AR-4) |
| Installation | Source skill only; ignored `.opencode/` copy refreshed by installer (AR-6) |

## Specialist Agents

**None** — the change modifies `skills/deliver/SKILL.md`, two existing deliver content test files,
`CHANGELOG.md`, and the roadmap; the project's one specialist, `agent-pipeline-reviewer`, is
required only for `scripts/install_agents.py`, `bin/install-*.mjs`, `bin/lib/opencode-install.mjs`,
`agent-templates/**`, `agents/*.md`, or AGENTS.md managed blocks.

_Detection evidence: AGENTS.md "Specialist agents" section; the modification set in
[02-current-state.md](02-current-state.md) contains none of those paths._

## Related Files

- `skills/deliver/SKILL.md`
- `scripts/deliver-skill-entry-content.spec.test.mjs`
- `scripts/deliver-skill-finish-content.spec.test.mjs`
- `scripts/deliver-skill-content.impl.test.mjs`
- `CHANGELOG.md`
- `plans/00-roadmap.md`
