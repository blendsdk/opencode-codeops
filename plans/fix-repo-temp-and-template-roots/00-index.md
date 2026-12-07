# Repository-local scratch and installer template roots

> **Feature**: Reliable repository-local scratch, default automatic effort, and package-first agent templates
> **Status**: Complete — all execution tasks verified; evidence and compatibility handoff in 05-findings.md
> **Created**: 2026-12-07 11:22
> **Implements**: gh:8, gh:5
> **Issue map**: 1.1.1 → gh:5; 1.1.2 → gh:5; 1.2.1 → gh:5; 1.3.1 → gh:5; 1.3.2 → gh:5; 1.3.3 → gh:5; 2.1.1 → gh:8; 2.1.2 → gh:8; 2.1.3 → gh:8; 2.1.4 → gh:8; 2.2.1 → gh:8; 2.3.1 → gh:8; 2.3.2 → gh:8; 2.3.3 → gh:8; 3.1.1 → gh:8; 3.1.2 → gh:8; 3.2.1 → gh:8; 3.3.1 → gh:8; 3.3.2 → gh:8, gh:5; 3.3.3 → gh:8, gh:5; 3.3.4 → gh:8, gh:5
> **CodeOps Artifact Schema**: 1

## Overview

This plan fixes two reported root-selection problems. The runtime scratch fix includes the
user-approved change to make automatic reasoning effort the default for its existing supported
skills. The installer fix comes first so later artifact regeneration cannot silently use an
older installed package.

The owning requirements are [01-requirements.md](01-requirements.md). The accepted decisions
are in [00-ambiguity-register.md](00-ambiguity-register.md). This is a standalone issue-derived
plan; the existing RD-03 is context and receives only the authorised targeted correction.

## Minimum-Sufficient Baseline

**Original goal:** Plan fixes for issues #8 and #5, place runtime scratch under the current
repository's CodeOps directory, Git-ignore it, and enable automatic effort by default.

**Smallest viable design:** Modify the existing temp helper, effort helper and Python CLI,
plugin integration, installer resolver and shipped instructions. Reuse Node's test runner,
real temporary Git repositories and current generation tooling.

**Excluded machinery:** New dependencies, a general repository/path framework, a CLI option
parser, configurable temp-base settings, per-session effort transport, ownership locks and
heartbeats. AR-8 preserves and explicitly discloses the existing shared-effort limitation.

**Approved complexity:** None beyond the direct bounded changes in AR-1–12.

## Planning Coverage

> **Coverage**: 4/4 clusters · 12/12 categories · 11 candidates before deduplication · 3 residual limits · Effort: high/xhigh→unavailable · Independence: uniform-effort (declared; applied diversity unverified)
> **Freshness**: Coverage as of 2026-12-07; session scope, current source, component design and final user decisions.

| Cluster | Area | Examined | Not examined / limit | Candidates | Notes / limit | Confidence |
|---|---|---|---|---|---|---|
| C1 | Product and scope | Feature, scope and presentation; consumer ignore ownership; truthful effort notices | Written-plan audit occurs after authoring | 3 | Resolved by AR-2, AR-7, AR-8, AR-10 | High |
| C2 | Behavior and edges | Root binding, unavailable storage, flags, integration boundaries | Real shared-server routing not exercised | 3 | AR-1, AR-2, AR-8, AR-10; proposal to clear others' state rejected | High |
| C3 | Technical and data | Required context, API inputs, Python trust boundary, schema and state lifecycle | New API and permission fixtures not executed | 3 | AR-1, AR-8, AR-10; authoritative repository context must not come solely from `--dir` | High |
| C4 | Risk and stakeholders | Symlinks, tracked/foreign files, cleanup ownership, consumer mutation | Attack fixtures and mixed-version package smoke not executed | 2 | AR-2, AR-7, AR-11; inline recheck after final decisions supersedes the earlier age-sweep assumption | High |

**Source note:** Candidate-to-decision mapping and independent challenge:
[register](00-ambiguity-register.md#coverage-map).

## Document Index

| Document | Responsibility |
|---|---|
| [00-ambiguity-register.md](00-ambiguity-register.md) | User decisions, scope authority, coverage and limitations |
| [01-requirements.md](01-requirements.md) | Requirements, exclusions and acceptance ownership |
| [02-current-state.md](02-current-state.md) | Source evidence, affected files, baseline and size assessment |
| [03-01-repository-scratch.md](03-01-repository-scratch.md) | Root discovery, Git exclusion, containment and cleanup |
| [03-02-effort-runtime.md](03-02-effort-runtime.md) | Plugin/Python binding, defaults, flags and effort lifecycle |
| [03-03-template-resolution.md](03-03-template-resolution.md) | Installer provenance, fallback and generation |
| [07-testing-strategy.md](07-testing-strategy.md) | Specification cases, verification and acceptance smoke |
| [99-execution-plan.md](99-execution-plan.md) | Sole mutable implementation-task checklist |
| [00-preflight-report.md](00-preflight-report.md) | Findings, approved corrections and current review verdict |

## Phase map

| Phase | Purpose | Issue |
|---|---|---|
| 1 | Correct installer template provenance | gh:5 |
| 2 | Coordinate scratch, plugin/Python binding, hygiene and regeneration | gh:8 |
| 3 | Make supported skills default-on and prove acceptance | gh:8; gh:5 regression gate |

## Specialist Agents

| Role | Kind | Required use | Authority |
|---|---|---|---|
| `agent-pipeline-reviewer` | Existing reviewer | Phase 1 installer changes; Phase 2 template/generated-artifact changes | `AGENTS.md:109–112`; AR-4, AR-6 |

The existing specialist already covers generation, provenance, frontmatter, checks and output
containment. It reviewed the discovery design. No new standing specialist is warranted:
generic security/concurrency review plus bounded packets covers the remaining path/state work.
Do not generate or change agent routing during planning.

The authored-plan specialist review identified three items, now incorporated: regenerate
existing managed local catalogs too; test source-template link boundaries; and limit catalog
containment claims to the approved checks. This is not a substitute for independent preflight.

## Readiness and limits

- The decision gate is passed; all nine documents must exist and task parsing must be clean.
- Independent preflight iteration 2 passed after the six approved corrections. Implementation
  still requires test-first execution; the passing report does not prove runtime behavior.
- The known same-repository shared-effort risk is accepted, not fixed.
- Actual shared-server location routing and installed-package acceptance remain unverified.
- Release versioning is not part of this plan. A breaking skill-contract change must be called
  out for the release owner; never hand-edit product versions.

## Progress

Implementation progress is owned only by [99-execution-plan.md](99-execution-plan.md).
Roadmap item: **T-14**. Do not treat plan creation or passing baseline tests as either issue fixed.
