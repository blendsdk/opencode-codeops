# Repo Provider Script Implementation Plan

> **Feature**: One provider-neutral `scripts/codeops_repo.py` adapter for the issue tracker and CI
> **Status**: Planning Complete
> **Created**: 2026-12-01
> **Implements**: RD-07
> **CodeOps Artifact Schema**: 1

## Overview

CodeOps skills need to read and change the repository's issue tracker and watch its CI. Doing that
with ad hoc `gh` commands scatters quoting rules, error handling, secret scrubbing, and
GitHub-specific shapes across Markdown instructions, and would make the planned Azure DevOps support
a rewrite.

This plan adds `scripts/codeops_repo.py`, the one place that talks to the hosting provider. It
detects the provider from the git remote, delegates every operation to the provider's own CLI (`gh`
in 4.0.0; `az` in 4.1.0), and returns one neutral JSON envelope. It is a thin, deterministic adapter:
no local issue store, no generic API passthrough, and no new dependency. It is also the single
content-safety choke point — outbound text is scrubbed, credentials are stripped from passed-through
text, and API calls are limited to an internal allowlist.

The plan implements RD-07 only: the script, its tests, a README provider note, and the plan
documents. RD-08 `setup-repo`/the `repo` schema, RD-09 issue capture, RD-10 the provider-neutral
`issues` skill, RD-11 CI watching, and the Azure adapter are dependent plans. The dependent read
extensions (default branch, workflow existence, zero-run CI, overview filters) are recorded as their
plans' responsibility, not silently absorbed here.

## Minimum-Sufficient Baseline

**Original goal:** one provider-neutral, safe, deterministic adapter that every CodeOps tracker and
CI operation goes through, so the Markdown skills do not call `gh` directly and Azure can be added
without a rewrite.

**Smallest viable design:** one `scripts/codeops_repo.py` in Python 3.8+ standard library, with
`gh`/`git` invoked through argument lists, a neutral JSON envelope, payload files for issue/comment
content, validated control inputs for filters/search/label definitions, and fake `gh`/`git` tests.
No local issue store, no HTTP client, no JSON-Schema dependency.

**Excluded machinery:** the Azure adapter (4.1.0), Jira/GitLab/Bitbucket, a local store or offline
queue, pipeline re-run/trigger, a generic API passthrough, live-network tests, a separate service or
daemon, and a JSON-Schema library. The `doctor` schema check uses a small validator for the closed
CodeOps subset (AR #11) rather than a dependency.

**Approved complexity:** None — the RD-07 one-script decision (AR #1) and the plan-local decisions
stay inside the feature's existing patterns. No Complexity Escalation Gate was triggered.

## Planning Coverage

> **Coverage**: 4/4 clusters · 12/12 categories · 50 candidates (raw) · 4 residual limits · Effort: high→high (C1–C3), xhigh→max (C4) · Independence: mixed-effort
> **Freshness**: Coverage as of 2026-12-01; artifacts RD-07, requirements AR #30–#44, RD-08/09/10/11 integration, current `scripts/` patterns, test map, schema, `gh` 2.103.0

| Cluster | Area | Examined | Not examined / limit | Candidates | Notes / limit | Confidence |
|---------|------|----------|----------------------|------------|---------------|------------|
| C1 Product and scope | RD-07, RD-08..11 | plan docs absent; live API; dependent implementations | 9 | CV-005 dependent-RD extension OUT; no RD-07 scope change | high |
| C2 Behavior and edges | RD-07, RD-08/09/10/11 | plan/test absent; live GitHub; Windows/macOS; concurrency | 11 | no material gap in scrubbing, caps, trust, forks, Azure | high |
| C3 Technical and data | RD-07, RD-08, RD-09/10/11, AR, scripts/test map/gh | live API; Azure; dependent interiors; script absent | 14 (12 presented, 2 overflow) | overflow: redaction vocabulary, advisory payload | high |
| C4 Risk and stakeholders | RD-07, RD-08/09/10/11, AR, scripts/test map/CI/gh | live API; Python 3.8; Windows/macOS; GHE/Azure; plan absent | 16 | 16 presented; no clean bill | high |

**Source note:** C1 CV-001…CV-009; C2 CV-001…CV-011; C3 CV-001…CV-012 + 2 overflow; C4 CV-001…CV-016; merged into register rows 8–34.

## Document Index

| #     | Document                                            | Description                                              |
| ----- | --------------------------------------------------- | -------------------------------------------------------- |
| AR    | [Ambiguity Register](00-ambiguity-register.md)      | Zero-Ambiguity Gate decisions and auto-design ledger     |
| PF    | [Preflight Report](00-preflight-report.md)          | 13-dimension audit, findings, and resolutions            |
| 00    | [Index](00-index.md)                                | This document — overview and navigation                  |
| 01    | [Requirements](01-requirements.md)                  | Delta view of RD-07 and plan-local acceptance            |
| 02    | [Current State](02-current-state.md)                | What exists today and the gaps                           |
| 03-01 | [CLI and Provider](03-01-cli-and-provider.md)       | Envelope, exit codes, detect/doctor, repo config, payload |
| 03-02 | [Issue Operations](03-02-issue-operations.md)       | Issue read/write, fingerprint, trust, labels, advisory   |
| 03-03 | [Pipeline and Safety](03-03-pipeline-and-safety.md) | Pipelines, required checks, caps, scrubbing, logs        |
| 07    | [Testing Strategy](07-testing-strategy.md)          | ST cases and verification                                |
| 99    | [Execution Plan](99-execution-plan.md)              | Phases, steps, and the task checklist                    |

## Quick Reference

### Usage Examples

```bash
# Provider and repository facts
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_repo.py" detect --root .

# Health report; JSON stdout, optional pre-rendered table in result
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_repo.py" doctor --root . --format table

# Read issues (display caps apply; full fingerprint scans are internal)
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_repo.py" issue list --root . --label codeops --state open

# Create idempotently from a payload file
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_repo.py" issue create --root . \
  --payload "$CODEOPS_TMPDIR/issue.json"

# Required-check status for a commit
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_repo.py" pipeline status --root . --commit <sha>

# Scrub a draft without sending it
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_repo.py" scrub --root . \
  --payload "$CODEOPS_TMPDIR/draft.json"
```

### Key Decisions

| Decision | Outcome |
| -------- | ------- |
| Implementation | One Python 3.8+ stdlib script; `gh`/`git` argv; neutral envelope (RD-07 FR-1/FR-2; AR #1) |
| Provider | Git remote detection; `repo` `provider`/`host`/`remote` override; GHE host pinned (AR #10) |
| Activation | Diagnostics exit 0; exit 3 only when a provider is needed; `--capture` gated by `enabled` (AR #9) |
| Issue read | REST issues with `author_association`; 100/page; pull-request filtering; display caps (AR #13, #14) |
| Idempotent create | Fingerprint last body line; label read-back; body-marker fallback when labels drop (AR #21) |
| Pipelines | Required checks from branch contexts; status mapping; watch timeout result (AR #19, #20) |
| Safety | Redacted `scrub` text; credential stripping; log hard gate; closed allowlist (AR #15, #27, #30) |
| Advisory | Closed payload; POST only; private draft; 403/404 fallback to `SECURITY.md` (AR #23) |
| Tests | Fake `gh`/`git`; timeout/clock seam; Python 3.8 guard; manual live smoke at release (AR #28, #29) |
| Docs | README provider note and `gh` prerequisite update (AR #33) |

## Specialist Agents

**None.** No phase changes `scripts/install_agents.py`, `bin/install-*.mjs`,
`bin/lib/opencode-install.mjs`, `agent-templates/**`, `agents/*.md`, or the AGENTS.md managed blocks.
The plan changes `scripts/codeops_repo.py`, its tests, `README.md`, and the plan folder; the
`agent-pipeline-reviewer` detection criterion is not met. No new specialist is proposed.

## Related Files

- New: `scripts/codeops_repo.py`, `scripts/codeops_repo.spec.test.mjs`, `scripts/codeops_repo.impl.test.mjs`
- Changed: `README.md` (provider note and `gh` prerequisite); `plans/00-roadmap.md` (RD-07 row at plan creation and plan preflight)
- Preflight: `plans/repo-provider-script/00-preflight-report.md` (this plan's audit)
- Read-only context: `schemas/codeops-config.schema.json` (RD-08 adds `repo`), `skills/github-issues/SKILL.md` (RD-10 adapts), `_shared/workspace-hygiene.md`, `codeops/test-map/scripts.json` (the `scripts/**` glob covers the new tests)
