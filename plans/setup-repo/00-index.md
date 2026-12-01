# setup-repo and Repository Configuration Implementation Plan

> **Feature**: Opt-in repository integration — the `setup-repo` skill, the committed `repo` config section, safe config writes, and per-user auto-create consent
> **Status**: Planning Complete — Zero-Ambiguity Gate passed; plan preflighted (PASSED WITH NOTES); ready for exec-plan
> **Created**: 2026-12-01
> **Implements**: RD-08
> **CodeOps Artifact Schema**: 1

## Overview

Repository integration (issue capture, CI watching, the dashboard) is opt-in. `setup-repo` is the
connection step: it detects the provider, checks the tools, discovers the repository's labels, asks
only what it cannot discover, previews the exact change, and writes a non-secret `repo` section into
the committed `codeops/codeops.json`. Personal consent never goes into the shared file; the one
per-user choice (may CodeOps create approved-kind issues without a per-batch approval on a private
repository?) lives in the user's CodeOps data directory.

The plan adds one small stdlib helper for the deterministic config work, one Markdown skill for the
flow, the schema section, and the integration points the RD requires: `setup-codeops` offers the
step, `exec-plan` and `preflight` print the “integration is off” hint once per session, and the
CHANGELOG records the mixed-version limitation truthfully.

## Minimum-Sufficient Baseline

**Original goal:** make repository integration opt-in through a re-runnable connection step that
writes non-secret settings, never stores personal consent in the repository, and never blocks
unrelated CodeOps work.
**Smallest viable design:** one small stdlib helper (`scripts/codeops_config.py`) that validates,
previews, and writes the config and the consent file, reusing the existing RD-07 schema validator;
one Markdown skill (`skills/setup-repo/SKILL.md`); the `repo` schema section; the existing
`setup-codeops` offer point; prose hints; the CHANGELOG note. No new framework, service, or stored
visibility/tokens/issue numbers.
**Excluded machinery:** capture, CI watching, the dashboard (RD-09/11), Azure setup (4.1.0),
team-wide consent, a local issue store, a second schema implementation.
**Approved complexity:** none — no Complexity Escalation Gate trigger. The helper is feature code on
the existing `codeops_plan.py`/`codeops_file_size.py` pattern; `write-config` and the Discovery
toggle bridge are small additions to that helper (AR #41/#49), not a support layer. The additive
read-only provider flags (AR #19/#20), `--ignore-repo-config` (AR #52), and `write-config` (AR #49)
are recorded delegated scope.

## Planning Coverage

> **Coverage**: 4/4 clusters · 12/12 categories · 39 merged material candidates · 4 residual limits · Effort: high→high (C1–C3), xhigh→xhigh (C4) · Independence: uniform-effort
> **Freshness**: Coverage as of 2026-12-01; artifacts RD-08, RD-07 and its plan, the config schema, the adapter, setup-codeops, exec-plan/preflight, release.mjs, the test map

| Cluster | Area | Examined | Not examined / limit | Candidates | Notes / limit | Confidence |
|---------|------|----------|----------------------|------------|---------------|------------|
| C1 Product and scope | RD-08 FR/AC, RD-07 surface, adapter, schema, setup-codeops, CHANGELOG | RD-08, RD-07, adapter code, schema, skills, release, tests | live GitHub behavior | 11 | merged into AR #19–29 | high |
| C2 Behavior and edges | every branch and seam, fixtures, doctor, consent, offer | adapter, tests, skills, migrator, release | live label API semantics | 12 | merged into AR #21–36 | high |
| C3 Technical and data | helper reuse, validator keywords, data dir, writers, release | validator, writer patterns, toggle, layout, packaging | Windows/macOS semantics | 15 | merged into AR #37–43 | high |
| C4 Risk and stakeholders | permissions, consent, GHE, writer safety, fallbacks | adapter, RD-07, schema, skills, release | RD-09/10/11 implementations | 13 | merged into AR #44–56 | high |

**Source note:** the merged `CV-*` IDs are listed per row in the Ambiguity Register’s coverage map.
No Discovery keys (Discovery is not enabled in this repository).

## Document Index

| #     | Document                                          | Description                                              |
| ----- | ------------------------------------------------- | -------------------------------------------------------- |
| AR    | [Ambiguity Register](00-ambiguity-register.md)    | Zero-Ambiguity Gate decisions (audit trail)              |
| PF    | [Preflight Report](00-preflight-report.md)        | Independent plan audit and resolutions                   |
| 00    | [Index](00-index.md)                              | This document — overview and navigation                  |
| 01    | [Requirements](01-requirements.md)                | Delta view of RD-08 for this plan                        |
| 02    | [Current State](02-current-state.md)              | What exists today and the gaps                           |
| 03-01 | [Config and Schema](03-01-config-and-schema.md)   | Schema, validator, helper commands, span write, consent  |
| 03-02 | [Setup-Repo Skill](03-02-setup-repo-skill.md)     | Skill flow, questions, preview, recording                |
| 03-03 | [Integration](03-03-integration.md)               | RD-07 flags, setup-codeops, hints, toggle, docs          |
| 07    | [Testing Strategy](07-testing-strategy.md)        | ST cases and verification                                |
| 99    | [Execution Plan](99-execution-plan.md)            | Phases, steps, and the task checklist                    |

## Quick Reference

### Usage examples

```bash
# Validate the committed config (no write)
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_config.py" validate --root .

# Preview the exact merge (no write)
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_config.py" write-repo --root . \
  --payload "$CODEOPS_TMPDIR/repo.json" --dry-run

# Write after the user confirms
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_config.py" write-repo --root . \
  --payload "$CODEOPS_TMPDIR/repo.json"

# The per-user consent question
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_config.py" consent get --root . \
  --host github.com --owner acme --name shop
```

### Key decisions

| Decision | Outcome |
|----------|---------|
| Config writes | One helper; `write-repo` is span-preserving (AC-7), `write-config` is the validated whole-config writer (AR #13, #25, #48, #49) |
| Validation | One contract; `repo` validated everywhere; `pattern`/`maxLength`/unknown-key rejection (AR #4, #30) |
| Consent | Per-user data-dir file, base resolver, 0600, fail-closed reads (AR #7, #37, #38, #39) |
| Provider flags | Read-only `--host` (implies GitHub)/`--remote`/`--ignore-repo-config`; GHE reachable; `detect` never returns URLs (AR #19, #20, #52, #57) |
| Skill flow | Discover, ask only the gaps, preview, write, create approved labels, then write consent (AR #32, #58) |
| Integration | Offer on any successful run; hint once; true mixed-version note (AR #35, #28, #53) |

## Specialist Agents

| Role | Kind | Use | AR Ref |
| ---- | ---- | --- | ------ |
| — | — | None | — |

_Detection evidence: the plan changes Markdown skills (not agent templates or generated agents), the
config schema, a new stdlib helper, and the RD-07 adapter. It does not change
`scripts/install_agents.py`, `bin/install-*.mjs`, `agent-templates/**`, `agents/*.md`, or the
AGENTS.md managed blocks, so no catalog or project specialist is required._

## Related Files

- New: `scripts/codeops_config.py`, `skills/setup-repo/SKILL.md`,
  `scripts/codeops_config.spec.test.mjs`, `scripts/codeops_config.impl.test.mjs`,
  `scripts/setup-repo-content.spec.test.mjs`, `scripts/setup-repo-content.impl.test.mjs`
- Changed: `schemas/codeops-config.schema.json`, `scripts/codeops_repo.py` and its two tests,
  `scripts/discovery-toggle.mjs` and its spec test, `skills/setup-codeops/SKILL.md`,
  `skills/setup-codeops/scaffold.md`, `skills/setup-codeops/migration.md`,
  `skills/analyze-project/SKILL.md`, `_shared/layout-convention.md`, `skills/exec-plan/SKILL.md`,
  `skills/preflight/SKILL.md`, `CHANGELOG.md`, `README.md`, `codeops/test-map/content.json`
