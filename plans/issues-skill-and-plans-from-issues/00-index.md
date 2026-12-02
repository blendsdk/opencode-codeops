# The `issues` Skill and Plans From Issues Implementation Plan

> **Feature**: Provider-neutral issue operations, cluster-to-plan hand-off, issue references in plans and commits, and merge-gated closing
> **Status**: Plan Preflighted
> **Created**: 2026-12-02 11:15
> **Implements**: RD-10
> **CodeOps Artifact Schema**: 1

## Overview

RD-10 closes the loop between issue capture and planned work. The GitHub-only `github-issues` skill
becomes the provider-neutral `issues` skill with overview, triage, create, cluster, pending-close,
and guarded close/reopen modes. A chosen cluster can get a parent tracking issue; `make-plan --issues`
turns the cluster into a plan; the plan records the issue refs and their trust provenance; task
commits carry `Refs:` trailers; and issues close only after a merged change with green required
checks and explicit batch approval.

This plan also delivers the RD-07 read extensions and the RD-09 dashboard/batch revisions that
RD-10 owns. The adapter gains the overview fields and filters, parent/sub-issue relations,
`issue unlink`, and a `close-check` merge/containment proof. The issue-capture protocol gains the
tracking-issue identity, the extended batch actions, pre-selected close semantics, and the
security-issue exclusion. The 4.0.0 plan set remains the baseline; no new service, dependency, or
harness is introduced.

## Minimum-Sufficient Baseline

**Original goal:** Let captured issues come back as planned work, with precise references, safe
tracker mutations, and a close only after the change is merged and green.

**Smallest viable design:** Extend the existing `codeops_repo.py` adapter with the read/mutation
surface RD-10 owns; extend the two existing shared protocols (`_shared/issue-capture.md` and
`_shared/layout-convention.md`), create the `issues` skill, and extend the existing `make-plan`,
`exec-plan`, `roadmap`, and `git-commit` skills; keep one plan ledger (`05-findings.md`) and the
existing T-NN roadmap lane. No new artifact, store, service, schema, or provider path.

**Excluded machinery:** a local issue store or queue, a daemon or service, a second tracker
adapter, a generic API passthrough, a new test harness, a new roadmap row type, and a new agent
role.

**Approved complexity:** None — no Complexity Escalation Gate was triggered. The adapter
extensions reuse the one provider adapter; the T-NN variant extends an existing roadmap row; the
new test files use the existing Node test runner and fake-`gh`/fake-`git` fixtures.

## Domain lenses

| Lens | Application |
|------|-------------|
| Compiler and language | The `gh:` reference grammar, `TARGET_RE`/`TARGET_ID_RE` canonicalization, invalid and foreign refs, and parser compatibility in `scripts/codeops_plan.py` and `scripts/codeops_plan_migrate.py` |
| Data and migration | Plan-format evolution (`Implements`, `## Issue closes`, `## Issue sources`, `T-NN` rows), legacy-plan migration, mixed-version plans, and the ledger state machine |
| Distributed and concurrent (light) | Idempotent create/link/close, `timeout-unknown` retry, and the accepted concurrent dashboard last-write; no new shared state |

Security and prompt-injection safety are universal CodeOps lenses, covered by AR-30 and AR-31;
they are not repeated in this table.

**Compatibility boundary.** Issue-only plans and `gh:` targets are a 4.0.0 format. A 3.x parser
does not recognize them and reports the plan as missing an `Implements` target; there is no
downgrade path. Existing RD/T/REQ plans remain readable in both directions. The migration tool only
rewrites `Implements` and never rewrites `## Issue sources` or `## Issue closes`; a migration
re-run is idempotent.

## Planning Coverage

> **Coverage**: 4/4 clusters · 12/12 categories · 36 candidates (10 merged material root causes) · 4 residual limits · Effort: high→high, xhigh→max (DeepSeek alias) · Independence: uniform-effort
> **Freshness**: Coverage as of 2026-12-02; artifacts: RD-10, the preflight report, the plan register, the affected skills/shared protocols/scripts/tests.

| Cluster | Area | Examined | Not examined / limit | Candidates | Notes / limit | Confidence |
|---------|------|----------|----------------------|------------|---------------|------------|
| C1 | Product and scope | RD-10, preflight report, register, current skill/plan/roadmap surfaces, adapter/parser/installer code | Live GitHub behavior; the written plan; no tests run | 8 → AR-22/23/25/26/27 | The `create` and cluster hand-off contracts were the largest gaps | high |
| C2 | Behavior and edges | RD-10, preflight, register, exec-plan ledger/commit order, roadmap/make-plan, adapter issue/close/pipeline paths | Live provider behavior; unwritten plan docs; full test suites | 10 → AR-22/24/25/28/29/30 | Ledger commit timing and declined-link consent were new | high |
| C3 | Technical and data | RD-10, preflight, register, adapter/list/get/create/close, parser/migrate, roadmap/make-plan, installer, fixtures | Live REST field availability; `gh --remove-sub-issue` on the minimum version; full verify | 10 → AR-22/23/25/27/28/29 | PR identity and dependency relation semantics were new | high |
| C4 | Risk and stakeholders | RD-10, preflight, register, RD-07/RD-09/RD-11, issue-capture security/dashboard, adapter, installer, roadmap, README/CI | Live `Closes` auto-close behavior; release mechanics; full migration script | 8 → AR-23/24/25/27/29/30/31 | Private security-issue intake and foreign-repo refs were new | high |

**Source note:** Raw candidates C1-CV-001…C1-CV-008, C2-CV-001…C2-CV-010, C3-CV-001…C3-CV-010,
and C4-CV-001…C4-CV-008 were deduplicated by root cause into AR-22…AR-31. Live GitHub behavior
(closing-keyword auto-close, multi-parent sub-issues, squash-merge PR association, native dependency
fields) is unverified; no plan document or test suite existed to exercise it. No category was
skipped; no cluster was incomplete.

## Document Index

| # | Document | Description |
|---|----------|-------------|
| AR | [Ambiguity Register](00-ambiguity-register.md) | Zero-Ambiguity Gate decisions (audit trail) |
| 00 | [Index](00-index.md) | This document — overview and navigation |
| 01 | [Requirements](01-requirements.md) | Thin delta over RD-10 and plan-local decisions |
| 02 | [Current State](02-current-state.md) | Existing adapter/skills/parser/installer analysis and file-size verdicts |
| 03-01 | [Adapter Read Extensions](03-01-adapter-read-extensions.md) | Overview fields/filters, relations, unlink, close-check |
| 03-02 | [Issue Capture Dashboard and Batch](03-02-issue-capture-dashboard-and-batch.md) | Tracking identity, batch actions, pre-selected closes, security exclusion |
| 03-03 | [Issues Skill](03-03-issues-skill.md) | Overview, create, cluster, close/reopen, pending closes |
| 03-04 | [Plan References and Roadmap](03-04-plan-references-and-roadmap.md) | Parser/migrate, make-plan, exec-plan, T-NN roadmap variant |
| 03-05 | [Installer and Release](03-05-installer-and-release.md) | Marker-owned skill removal, README, CHANGELOG |
| 07 | [Testing Strategy](07-testing-strategy.md) | Specification test cases and verification |
| 99 | [Execution Plan](99-execution-plan.md) | Phases, sessions, and task checklist |

## Quick Reference

### Usage Examples

```text
# Overview with the provider-neutral filters
issues overview --state open --label codeops --assignee alice --search cache

# Explicit create (user request is consent; PUBLIC is shown first)
issues create "Cache store ignores TTL after restart"

# Cluster open issues, then hand a chosen cluster to make-plan
issues cluster
make-plan cache-ttl --issues gh:12,gh:15 --tracking gh:10

# Close the merged members, parent last
issues pending closes
```

### Key Decisions

| Decision | Outcome | AR |
|---|---|---|
| Scope | RD-10 plus the RD-07/RD-09 prerequisite revisions | AR-1, AR-2 |
| Tracking issue | `kind: task`, title `Tracking: <plan name>`, hidden marker | AR-3, AR-25 |
| Search | Local normalized title/body matching via `normalize_title`; `issue search` stays title-only | AR-4 |
| Cluster input | 1,000-bound page, targeted `issue get`, 40 full-body cap | AR-22 |
| Create | Infer/confirm, full template, exact-fingerprint trust without a label | AR-23 |
| Pending closes | Explicit mode, live+archive reader, ledger before commit, `declined`/`stale`/`blocked` | AR-24 |
| Parent role | Members in `Implements`; parent on the `Tracking issue` line | AR-25 |
| Provenance | `## Issue sources` table + inline citations | AR-26 |
| Roadmap | `T-NN` full-plan variant in both layouts | AR-27 |
| Dependencies | Native → sub-issues → body markers | AR-28 |
| Close proof | PR column + issue-repository merge checks | AR-29 |
| Consent | `Refs #n`; foreign refs rejected; closes need per-line confirmation | AR-30 |
| Hand-off interface | `--issues` lists members only; `--tracking <ref>` records the parent on the Tracking line | AR-25 |
| Security issues | Excluded from overview/cluster/plan; count only | AR-31 |

## Specialist Agents

| Role | Kind | Use | AR Ref |
| ---- | ---- | --- | ------ |
| agent-pipeline-reviewer | reviewer | Phase 3 — installer cleanup and skill-generation review | Project rule in `AGENTS.md` |

_Detection evidence: `AGENTS.md` requires `agent-pipeline-reviewer` for any phase changing `bin/install-*.mjs`; the generated agent is present at `.opencode/agents/agent-pipeline-reviewer.md`. No other specialist gap was found: the adapter, protocol, parser, and roadmap work is covered by the catalog roles plus dynamic packets._

## Related Files

- `requirements/RD-10-issues-skill-and-plans-from-issues.md` — owning requirements.
- `requirements/00-preflight-report-RD-10.md` — the RD-10 preflight decisions and delegated provenance.
- `plans/issues-skill-and-plans-from-issues/00-preflight-report.md` — this plan's preflight audit,
  findings, and resolutions.
- `plans/issues-skill-and-plans-from-issues/00-ambiguity-register.md` — the 31-item gate.
- `scripts/codeops_repo.py`, `scripts/codeops_plan.py`, `scripts/codeops_plan_migrate.py`,
  `bin/install-skills.mjs` — the changed tools.
- `skills/issues/`, `skills/github-issues/`, `skills/make-plan/`, `skills/exec-plan/`,
  `skills/roadmap/`, `skills/git-commit/` — the changed skill surfaces.
- `_shared/issue-capture.md`, `_shared/layout-convention.md` — the changed shared protocols.
- `README.md`, `CHANGELOG.md` — the release surface.
