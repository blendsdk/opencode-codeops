# Remove Discovery Implementation Plan

> **Feature**: Remove the local Discovery page, its three agent tools, its flags, its config key, its tests, and its UI dependencies; question rounds are chat-only
> **Status**: Planning Complete
> **Created**: 2026-12-02 19:10
> **Implements**: RD-12
> **CodeOps Artifact Schema**: 1

## Overview

RD-12 removes the optional local Discovery answer surface for 4.0.0: the React/Fluent UI page, its
server and store, the `codeops_discovery_*` tools, the five flag families, the `discovery` config
key, the Discovery tests and map group, and the UI-only dependencies. Question rounds return to
chat. The requirements/planning Discovery methodology — Full Discovery mode, the interview, and the
coverage hunt — stays unchanged.

The plan is a removal: it deletes files and wiring and edits guidance. It adds no runtime code. Two
small test files prove the removal (the tool surface and the shipped-payload guard), and one prose
contract replaces the deleted toggle's legacy-line removal.

## Minimum-Sufficient Baseline

**Original goal:** Remove the unused local Discovery page surface completely for 4.0.0 so chat is
the only answer surface, without touching user data or the methodology.

**Smallest viable design:** Delete the page, runtime, toggle, and their tests; unwire the plugin;
drop the schema property and the manifest entries; rewrite the stage skills' Discovery integration
as chat-only question rounds; carry the toggle's legacy-line contract into analyze-project and
setup-codeops; document the break in the durable CHANGELOG Compatibility section.

**Excluded machinery:** a shim, deprecated key, validator hint, migration command, data cleanup, a
script for the legacy line, and any change to the methodology, TUI, `repo` config, or issue/CI
workflows.

**Approved complexity:** None. The two new test files replace larger Discovery suites.

## Planning Coverage

> **Coverage**: 4/4 clusters · 12/12 categories · 22 candidates (15 merged material root causes) · 9 residual limits · Effort: high→unavailable · Independence: uniform-effort
> **Freshness**: Coverage as of 2026-12-02; artifacts: RD-12, register rows 129–131, the plugin entry and Discovery modules, the schema/validator, the stage/preflight/setup/analyze skills, `_shared/`, README/AGENTS/CHANGELOG, `scripts/release.mjs`, the test map, and the dependent suites.

| Cluster | Area | Examined | Not examined / limit | Candidates | Notes / limit | Confidence |
|---------|------|----------|----------------------|------------|---------------|------------|
| C1 | Product and scope | RD-12, AR-129…131, every Discovery hit outside records, `plugin/index.ts`, `package.json`, the map, CHANGELOG headers | No test run; unknown-token handling per skill | 6 → AR-2, 4, 7, 12, 13, 18 | No scope creep found | high |
| C2 | Behavior and edges | Validation path, plugin config reads, scaffold/toggle/managed line, fallback wording, `CODEOPS_DATA_DIR` users | Downstream `invalid-input` rendering; real user configs | 4 → AR-2, 4, 12 | The plugin keeps loading on old configs | high |
| C3 | Technical and data | Plugin compile surface, dependency graph, CI workflows, map dependencies, validator text, importers | No `tsc`/`npm ci` on a modified tree | 6 → AR-8, 9, 10, 13, 14, 15, 16 | CI never builds the page | high |
| C4 | Risk and stakeholders | `release.mjs`, CHANGELOG, validator, setup/analyze skills, README data notes, specialist brief, coverage wording | Release workflow steps; caller error rendering | 6 → AR-2, 4, 6, 11, 12, 17 | `!` bumps 3.1.0 → 4.0.0 | high |

**Source note:** merged `CV-*` IDs per register row — see [the register](00-ambiguity-register.md) §Coverage Map.

## Document Index

| # | Document | Description |
|---|----------|-------------|
| AR | [Ambiguity Register](00-ambiguity-register.md) | Zero-Ambiguity Gate decisions (audit trail) |
| PF | [Preflight Report](00-preflight-report.md) | Independent audit; PF-001…PF-015 resolved |
| 00 | [Index](00-index.md) | This document — overview and navigation |
| 01 | [Requirements](01-requirements.md) | Thin delta over RD-12 and plan-local decisions |
| 02 | [Current State](02-current-state.md) | The Discovery surface, removal sites, and file-size verdicts |
| 03-01 | [Runtime and Packaging](03-01-runtime-and-packaging.md) | Plugin, schema, manifest, deleted files, test map |
| 03-02 | [Skills and Docs](03-02-skills-and-docs.md) | Flags, chat-only rounds, legacy line, README/AGENTS/CHANGELOG |
| 07 | [Testing Strategy](07-testing-strategy.md) | Specification test cases and verification |
| 99 | [Execution Plan](99-execution-plan.md) | Phases, sessions, and task checklist |

## Quick Reference

### Key Decisions

| Decision | Outcome | AR |
|---|---|---|
| Scope | RD-12 FR-1…FR-9 and AC-1…AC-11; release separate | AR-1 |
| Legacy line | One contract in analyze-project and setup-codeops | AR-2 |
| Old config | Exact `/discovery: unknown property`; remedy in CHANGELOG | AR-4, AR-129 |
| Phases | Runtime/packaging, then config key + guidance/docs, then acceptance | AR-5 |
| Rounds | `### Question rounds`, chat-only, `CV-NNN`, no `DQ-*` | AR-6, AR-7 |
| Lockfile | `npm uninstall` of exactly eight packages | AR-10 |
| Guard | `npm pack` payload minus `CHANGELOG.md`, plus `AGENTS.md` | AR-13 |
| Release note | Durable `## Compatibility` bullet | AR-12 |
| Breaking commit | Task 1.2.1's commit `feat(discovery)!: …` | AR-24 |

## Specialist Agents

| Role | Kind | Use | AR Ref |
| ---- | ---- | --- | ------ |
| `agent-pipeline-reviewer` | project specialist | Phase 2 review (AGENTS.md managed blocks; the analyze-project/setup-codeops legacy-line contract) | AR-11 |

_Detection evidence: the project's routing requires `agent-pipeline-reviewer` for any phase changing
the AGENTS.md managed blocks; Phase 2 is the only such phase. Phase 1 changes none of its trigger
paths (`scripts/install_agents.py`, `bin/install-*.mjs`, `bin/lib/opencode-install.mjs`,
`agent-templates/**`, `agents/*.md`). No new specialist gap._

## Related Files

- `requirements/RD-12-remove-discovery.md` — owning requirements.
- `requirements/00-ambiguity-register.md` — rows 129–131.
- `requirements/RD-04-requirements-stage.md` FR-13, `requirements/RD-05-plan-stage.md` FR-12 — chat-only rounds.
- `plugin/index.ts`, `schemas/codeops-config.schema.json`, `package.json`, `.gitignore` — runtime and packaging.
- `skills/{make-plan,make-requirements,preflight,analyze-project,setup-codeops}/`, `_shared/` — guidance.
- `README.md`, `AGENTS.md`, `CHANGELOG.md`, `codeops/test-map/`, `plans/00-roadmap.md` — release surface.
