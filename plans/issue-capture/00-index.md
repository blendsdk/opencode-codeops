# Issue Capture During Work Implementation Plan

> **Feature**: Turn out-of-scope defects found during CodeOps work into complete, deduplicated, scrubbed hand-off issues, approved in one batch, with a per-repository dashboard and no public security disclosure
> **Status**: ✅ Preflight Passed With Notes — 21 findings resolved, 1 observation accepted; ready for execution
> **Created**: 2026-12-02
> **Implements**: RD-09
> **CodeOps Artifact Schema**: 1

## Overview

Issue capture records real defects that sit outside the current change: a pre-existing bug next to
the edited code, an unrelated CI failure, a review finding the user rules deferred, a file-size
split left as debt. Candidates carry evidence, are written as complete hand-off issues, are
deduplicated against the tracker by fingerprint, are scrubbed before storage and sending, and are
shown to the user in one approval batch. Approved candidates become issues or comments; a
per-repository "CodeOps backlog" dashboard keeps an overview.

The plan is content-heavy on purpose: the RD-07 adapter already performs every tracker operation
(`issue find`, `create`, `comment`, `update`, `close`, `link`, `pin`, `ref`, `scrub`, `advisory
draft`). RD-09 adds one shared protocol document, the capture points in the existing skills, and
the tests that keep the contract honest. No new script command, store, or service is added.

## Minimum-Sufficient Baseline

**Original goal:** stop losing real out-of-scope defects; capture them with evidence while the
context is fresh, dedupe and scrub them, let the user approve one batch, and keep a per-repository
overview — without publishing anything the user did not approve.
**Smallest viable design:** one Markdown protocol (`_shared/issue-capture.md`) that owns FR-2…21;
links and capture steps in the exec-plan, preflight, and assess-file-size skills; the existing
findings ledger and preflight report as storage; the existing RD-07 commands for every tracker
operation; content tests plus adapter composition tests. No new command, store, action, section,
or state file.
**Excluded machinery:** RD-10 issues skill and tracking issues, RD-11 CI watching, capture in
make-requirements/analyze-project, team-wide consent, a local issue store, a private draft store,
and an adapter-ordering fix for the spoofed-newest-match residual (a separate small task).
**Approved complexity:** none — the Complexity Escalation Gate was not triggered. The only
non-protocol change is a test-only addition to the existing adapter suite.

## Planning Coverage

> **Coverage**: 4/4 clusters · 12/12 categories · 52 candidates (24 material root causes after dedupe) · 2 residual limits · Effort: high/xhigh→high/xhigh · Independence: uniform-effort
> **Freshness**: Coverage as of 2026-12-02; artifacts RD-09, RD-07, RD-08, the adapter code, the exec-plan and preflight skills, the ledger example, the test map

| Cluster | Area | Examined | Not examined / limit | Candidates | Notes / limit | Confidence |
|---------|------|----------|----------------------|------------|---------------|------------|
| C1 Product and scope | RD-09 FR/AC, RD-07/08/10 surfaces, exec-plan lanes, preflight, assess split | RD-09, RD-07, RD-08, RD-10, skills, AR-90…126 | live provider behavior | 15 | merged into register rows 1, 4–6, 8–16 | high |
| C2 Behavior and edges | batch/dedupe/dashboard/state paths, code | adapter commands, caps, skills, ledger, preflight report | live API; RD-10/11 internals | 13 | merged into rows 3–6, 9–10, 13–17 | high |
| C3 Technical and data | command/payload shapes, fingerprint, ledger, dashboard, naming | adapter code, RD-07/08, skills, test map | live tracker behavior; the unwritten plan | 12 | merged into rows 4–10, 13, 18–19 | high |
| C4 Risk and stakeholders | security, retention, consent, non-functional, conflicts | RD-07/08/09, hygiene, temp root, skills | live API; agent compliance unexecutable | 12 | merged into rows 1–3, 5–6, 10, 14–15, 19–20 | high |

**Source note:** the per-row merge map is in the Ambiguity Register's Coverage Map. The four
clusters ran as generic auditor fallbacks because the catalog `preflight-auditor` role is
unavailable on this host; C4 requested `xhigh` and reported `fail-open` (the variant was not
exposed). No cross-model challenger was used during planning; the preflight audit used one
fresh-context challenger for the critical/major batch.

## Document Index

| #     | Document                                          | Description                                              |
| ----- | ------------------------------------------------- | -------------------------------------------------------- |
| AR    | [Ambiguity Register](00-ambiguity-register.md)    | Zero-Ambiguity Gate decisions (audit trail)              |
| 00    | [Index](00-index.md)                              | This document — overview and navigation                  |
| 01    | [Requirements](01-requirements.md)                | Delta view of RD-09 for this plan                        |
| 02    | [Current State](02-current-state.md)              | What exists today and the gaps                           |
| 03-01 | [Capture Protocol](03-01-capture-protocol.md)     | Candidates, fingerprints, dedupe, batch, dashboard, security |
| 03-02 | [Exec-Plan Integration](03-02-exec-plan-integration.md) | Capture points, batch timing, TODO rewrite, summaries |
| 03-03 | [Preflight and Split](03-03-preflight-and-split.md) | Preflight capture, report sections, standalone split |
| PF    | [Preflight Report](00-preflight-report.md)        | Independent audit, findings, and resolutions             |
| 07    | [Testing Strategy](07-testing-strategy.md)        | ST cases, test groups, verification                      |
| 99    | [Execution Plan](99-execution-plan.md)            | Phases, steps, and the task checklist                    |

## Quick Reference

### Usage examples

```text
# Capture a candidate (plan ledger sections)
## Issue candidates
| ID | Kind | Severity | Fingerprint | Path | State |
| IC-001 | bug | major | v1:0a5e5414baabb192 | src/x.ts | pending |

# Dedupe a candidate through the adapter
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_repo.py" issue find --payload "$CODEOPS_TMPDIR/candidate.json"

# Approve the batch in chat
Approve 1, 3; defer 2.

# Find the dashboard by its marker and provenance label; the fingerprint is the guarded fallback
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_repo.py" issue list --label <provenance> --state all --full
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_repo.py" issue find --payload "$CODEOPS_TMPDIR/dashboard.json"
```

### Key decisions

| Decision | Outcome |
|----------|---------|
| Storage | Scrubbed drafts in the findings ledger / preflight report; security is row-less, placeholder plus private temp draft only |
| Identity | `v1:<16 hex>` over kind + casefolded title + the repository-relative path without a line number; one path passed to find and create; the path is scrubbed before hashing |
| Dedupe | By fingerprint state; trusted matches only; untrusted matches shown as possible; concurrent duplicates get a `close` line; a regression gets a prefixed title and an explicit chain lookup |
| Batch | One numbered, continuous table; every candidate appears (no display cap; lookups run in rounds of at most 20); security is separate; approve/decline/defer by number; `close` is an action |
| Dashboard | Marker + provenance-label lookup; deterministic fingerprint is the guarded fallback; marker first line; regenerated after each tracker-changing batch/close; pin/recreation need explicit approval |
| Security | Immediate offer; no committed row; placeholder only; private temp draft; SECURITY column; advisory only for dependencies; unknown visibility fails closed; no `SECURITY.md` means hold privately |
| Timing | After the quality step; plan end (after the final verify in auto-commit); mini-plan end; trivial task at task end |

## Specialist Agents

| Role | Kind | Use | AR Ref |
| ---- | ---- | --- | ------ |
| — | — | None | — |

_Detection evidence: the plan changes Markdown skills and content/adapter tests. It does not change
`agent-templates/**`, `agents/*.md`, the installer, or the AGENTS.md managed blocks, so no catalog
or project specialist is required._

## Related Files

- New: `plans/issue-capture/00-preflight-report.md` (audit), `_shared/issue-capture.md`,
  `scripts/issue-capture-content.spec.test.mjs`, `scripts/issue-capture-content.impl.test.mjs`
- Changed: `skills/exec-plan/SKILL.md`, `skills/exec-plan/execution-protocol.md`,
  `skills/exec-plan/commit-modes.md`, `skills/preflight/SKILL.md`,
  `skills/preflight/report-format.md`, `skills/assess-file-size/SKILL.md`,
  `scripts/codeops_repo.spec.test.mjs` (composition cases), `codeops/test-map/content.json`,
  `CHANGELOG.md`
- Generated install refresh: `.opencode/skills/**` after the source edits, via the installer; never
  hand-edited as an implementation file.
- Reference only: `scripts/codeops_repo.py`, `scripts/codeops_config.py` (config/consent reads),
  `plans/setup-repo/05-findings.md` (ledger-format example)
