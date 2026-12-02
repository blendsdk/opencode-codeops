# CI Watching Implementation Plan

> **Feature**: Watch the pushed commit's CI runs after exec-plan pushes, attribute red runs, fix our failures once, capture unrelated failures, and persist the watch
> **Status**: Planning Complete
> **Created**: 2026-12-02 16:20
> **Implements**: RD-11
> **CodeOps Artifact Schema**: 1

## Overview

RD-11 makes the repository's CI the last word after an exec-plan push. Today exec-plan verifies
locally and pushes, but nothing reads the runs for the pushed commit; a red build is discovered
later by someone else. The plan adds a bounded watcher over the existing provider adapter, an
ordered attribution rule (infrastructure → unrelated → ours), one automatic fix for our failures,
a `bug` candidate for unrelated failures, and a `## CI watches` ledger that survives a session end.

The design reuses the existing `codeops_repo.py` pipeline commands and the existing plan findings
ledger. It adds no service, daemon, queue, artifact, schema, or UI. The adapter read-back is
corrected where RD-11 FR-2 requires the push repository, and the watcher gains the 30-second poll,
2-minute zero-run grace, missing-context handling, and 30-minute hard stop that the RD specifies.

## Minimum-Sufficient Baseline

**Original goal:** After CodeOps pushes, catch a CI failure immediately, fix a failure caused by
the change, capture an unrelated failure as an issue candidate, and never wait forever.

**Smallest viable design:** Extend the existing adapter's pipeline reads with a push-repository
target, a workflow probe, a grace flag, and the missing/cancelled handling; add one shared protocol
(`_shared/ci-watch.md`) that owns FR-1…FR-12; wire the existing exec-plan phase/plan-end sequence
and the existing findings ledger. No new artifact, store, daemon, or schema.

**Excluded machinery:** a watcher daemon or queue, a new artifact or ledger, a new schema stamp, a
new UI, pipeline re-run/trigger, check-run annotations, a second provider path, and watching
trivial-task or standalone `git-commit` pushes.

**Approved complexity:** None. Every change extends an existing command, protocol, or ledger. The
new content test is a test file, not a new product surface.

## Planning Coverage

> **Coverage**: 4/4 clusters · 12/12 categories · 32 candidates (21 merged material root causes) · 8 residual limits · Effort: high→high · Independence: uniform-effort
> **Freshness**: Coverage as of 2026-12-02; artifacts: RD-11, RD-07, RD-10, the 4.0.0 register, the adapter and pipeline tests, exec-plan/issues/shared protocols, the test map, and README/CHANGELOG.

| Cluster | Area | Examined | Not examined / limit | Candidates | Notes / limit | Confidence |
|---------|------|----------|----------------------|------------|---------------|------------|
| C1 | Product and scope | RD-11 FR/AC, the 4.0.0 register, skill/protocol surfaces, adapter commands and tests | Live CI behavior; no live provider run | 8 → AR-23…26, 28…32, 34, 38…43 | The ledger cannot spell every summary qualifier; resolved with the seven states plus summary qualifiers | high |
| C2 | Behavior and edges | Trigger points, push identity, resume, timeout, attribution, fix loop, disabled integration, concurrency | A live background watcher and a multi-session race | 8 → AR-2, 5, 7, 14, 15, 23, 24, 26…29, 33, 36, 38, 42 | The one-fix bound is carried by the red row | high |
| C3 | Technical and data | Pipeline targeting, rules/base evidence, cancelled/superseded runs, workflows, poll budget, ledger schema, commit validation | Live fork API behavior; live branch rules; a 5 MB provider log | 8 → AR-13…15, 23…25, 30…32, 34, 40 | Fork rules come from the PR base; runs from the push repository | high |
| C4 | Risk and security | Log lifecycle, prompt injection, secret patterns, temp paths, rate limits, background stop, multi-session bounds | Live host session-end behavior; provider rate limits; real credentials | 8 → AR-23…26, 33, 37…43 | Full log is scrubbed, 0600, session-temp, and deleted; 80-line cap becomes `--lines 80` | high |

**Source note:** Raw candidates C1-CV-001…008, C2-CV-001…008, C3-CV-001…008, and C4-CV-001…008
were deduplicated by root cause into AR-23…AR-43. The residual limits are recorded in the register.

## Document Index

| # | Document | Description |
|---|----------|-------------|
| AR | [Ambiguity Register](00-ambiguity-register.md) | Zero-Ambiguity Gate decisions (audit trail) |
| 00 | [Index](00-index.md) | This document — overview and navigation |
| 01 | [Requirements](01-requirements.md) | Thin delta over RD-11 and plan-local decisions |
| 02 | [Current State](02-current-state.md) | Existing adapter/skill/ledger analysis and file-size verdicts |
| 03-01 | [Adapter CI Read-Back](03-01-adapter-ci-readback.md) | Push-repository targeting, rules, grace, workflows, logs, validation |
| 03-02 | [CI Watch Protocol](03-02-ci-watch-protocol.md) | Shared FR-1…FR-12 protocol and exec-plan/issues wiring |
| 07 | [Testing Strategy](07-testing-strategy.md) | Specification test cases and verification |
| 99 | [Execution Plan](99-execution-plan.md) | Phases, sessions, and task checklist |

## Quick Reference

### Usage Examples

```text
# Start the bounded watch after an exec-plan push
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_repo.py" pipeline watch \
  --root . --commit <40-hex-sha> --timeout 30 --grace 2

# Inspect the phase-end result and the failed jobs
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_repo.py" pipeline status --root . --commit <40-hex-sha>
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_repo.py" pipeline logs 123 --failed --lines 80 --root .

# Distinguish no CI from not triggered
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_repo.py" pipeline workflows --root .
```

### Key Decisions

| Decision | Outcome | AR |
|---|---|---|
| When | Only with `repo.enabled`, only after an exec-plan push; phase end, plan end, mini-plan end | AR-2 |
| What | Pushed HEAD in the push repository; required rules from the PR base or push repo | AR-3, 13, 23 |
| Zero runs | 2-minute grace, then `pipeline workflows`; `no CI` vs `not triggered` | AR-4, 14, 31 |
| Watcher | One per SHA; background or next checkpoint; 30 s poll, 60 polls, 30 min | AR-5, 32 |
| Ledger | `## CI watches`, four columns, seven states; summary qualifiers | AR-6, 26 |
| Attribution | Infrastructure → unrelated (base same job/signature) → ours; uncertain pauses | AR-8, 33 |
| Ours | One `Fix CI:` task, push, one new watch; second red pauses | AR-9, 28, 38 |
| Unrelated | One `bug` candidate with base evidence and a capped excerpt | AR-10, 39 |
| Logs | `--lines 80`; full scrubbed log in session temp, deleted after use | AR-11, 37, 40, 43 |
| Summary | `CI: <commit> <result>` per watched commit | AR-12 |
| Close | `close-check` proof plus a green watch row or fresh status | AR-18 |
| Validation | Pipeline `--commit` is 40–64 hex | AR-30 |

## Specialist Agents

| Role | Kind | Use | AR Ref |
| ---- | ---- | --- | ------ |
| None | — | No standing specialist gap | — |

_Detection evidence: the plan changes the adapter, tests, shared protocol, and two existing skills;
it does not change `scripts/install_agents.py`, `bin/install-*.mjs`, `bin/lib/opencode-install.mjs`,
`agent-templates/**`, `agents/*.md`, or the AGENTS.md managed blocks. The project requires
`agent-pipeline-reviewer` only for those surfaces._

## Related Files

- `requirements/RD-11-ci-watching.md` — owning requirements.
- `requirements/RD-07-repo-provider-script.md` — pipeline commands, required checks, logs.
- `requirements/RD-10-issues-skill-and-plans-from-issues.md` — close-check integration.
- `requirements/00-ambiguity-register.md` — rows 39, 97, 99, 107–111, 121, 128.
- `scripts/codeops_repo.py`, `scripts/codeops_repo_pipelines.spec.test.mjs`,
  `scripts/codeops_repo.impl.test.mjs`, `scripts/codeops_repo_fixtures.mjs` — adapter and tests.
- `_shared/ci-watch.md` — new shared protocol.
- `skills/exec-plan/SKILL.md`, `execution-protocol.md`, `commit-modes.md`; `skills/issues/SKILL.md`;
  `_shared/issue-capture.md` — wiring.
- `scripts/ci-watch-content.spec.test.mjs` — new content oracle.
- `codeops/test-map/content.json`, `README.md`, `CHANGELOG.md`, `plans/00-roadmap.md` — release surface.
