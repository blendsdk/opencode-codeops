# deliver — Take a Tracker Issue Through CodeOps Implementation Plan

> **Feature**: Deliver one tracker issue through the existing CodeOps chain from the TUI and from headless `opencode run`, parking questions as one issue comment and resuming from trusted answers
> **Status**: Planning Complete
> **Created**: 2026-12-21 15:40
> **Implements**: RD-13
> **CodeOps Artifact Schema**: 1

## Overview

RD-13 adds a coordinating `deliver` skill that takes one tracker issue from intake to a verified,
pushed `codeops/issue-N` branch by chaining the existing `make-plan`, `preflight`, and `exec-plan`
skills under auto-design and auto-commit. In the TUI questions are asked inline. On the command
line a non-interactive cancellation parks all known decisions as one marker-stamped issue comment
and stops; a rerun reads trusted answers from the tracker, records them in the plan register, and
continues. Every run ends with one greppable outcome line.

The plan adds one new skill, one `/deliver` command helper, one adapter `pr create` command with
three read extensions, deterministic protocol/workspace helpers plus a plan-discovery extension,
and small wiring changes in the skills that own the gates. No service, store, dependency, or
provider path is added. The tracked implementation details are specified in `03-01` … `03-05`.

## Minimum-Sufficient Baseline

**Original goal:** hand one issue to CodeOps and get a verified, pushed branch without manually
chaining skills, from the TUI and from unattended command-line loops, with explicit safety stops.

**Smallest viable design:** one coordinating Markdown skill; `/deliver` modeled on `/enhance`; the
existing adapter plus one approved `pr create` command and three reads; the plan register as the
answer store; the question tool's non-interactive cancellation as the mode signal; two small
stdlib Python helpers and one parser command extension for the deterministic contracts.

**Excluded machinery:** a packaged CLI wrapper, parallel runs and worktrees, a state store or
database, labels, client detection, new dependencies, a new provider path, and an adapter option
that withholds security-marked bodies.

**Approved complexity:** AR-147 (RD-13) approved the adapter `pr create` command (challenger
converged; user approved). No additional Complexity Escalation Gate is triggered by this plan.
The two stdlib helpers (`codeops_deliver.py`, `codeops_deliver_workspace.py`) and the
`codeops_plan.py` discovery extension are ordinary feature code in the repository's existing
Python helper pattern; they add no dependency, service, store, generated framework, or test
harness, and each subcommand maps directly to a deterministic RD-13 FR/AC contract (see 03-02
Overview). Their new Node suites directly prove accepted behavior; files are measured against the
existing size signal at phase ends. AR-29 records the alternatives (prose-only, monolith, JS
boundary) and the chosen smallest split.

## Planning Coverage

> **Coverage**: 4/4 clusters · 12/12 categories · 33 candidates (25 material root causes after dedupe) · 4 residual limits · Effort: high/xhigh→unavailable (fail-open) · Independence: uniform-effort
> **Freshness**: Coverage as of 2026-12-21; artifacts: RD-13, the RD-13 preflight report, the deliver register, `skills/*`, `_shared/*`, `scripts/codeops_repo.py`, `scripts/codeops_plan.py`, `bin/lib/enhance-command.mjs`, `plugin/index.ts`, relevant tests

| Cluster | Area | Examined | Not examined / limit | Candidates | Notes / limit | Confidence |
|---------|------|----------|----------------------|------------|---------------|------------|
| C1 | Product and scope | RD-13, deliver register, preflight report, make-plan/preflight/exec-plan/git-commit/issues/roadmap skills, shared protocols, adapter, parser, command helper, plugin | Live issue #11 and live GitHub behavior; live TUI/CLI runs | 7 | general-subagent fallback (`preflight-auditor` not offered); merged into AR-4/5/6/7/8/9 | high |
| C2 | Behavior and edges | RD-13, deliver register, preflight report, make-plan/preflight/exec-plan skills and references, git-commit/issues, shared contracts, adapter, parser, command/plugin patterns | Live TUI/CLI and GitHub branch/PR behavior; unwritten plan | 10 | general-subagent fallback; merged into AR-5/6/10/11/12/13/14/15/16/17/18 | high |
| C3 | Technical and data | RD-13, deliver register, preflight report, RD-10, adapter/detect/comment/allowlist/ref validation, parser/migrate/config/schema, skills and real register/report formats | Live `GET /user`, branch endpoint, open-PR filtering, `gh pr create` flags; unwritten plan | 8 | general-subagent fallback; merged into AR-10/13/19/20/21/22/23 | medium |
| C4 | Risk and stakeholders | RD-13, deliver register, preflight report, skills, shared protocols, adapter, parser, command/plugin patterns, installed `opencode v2.5.1` behavior | Live end-to-end OpenCode/TUI; older 2.x binaries; non-GitHub providers; empirical cost | 8 | general-subagent fallback; merged into AR-6/13/16/24/25/26/27/28 | high |

**Source note:** merged `CV-*` IDs per register row are recorded in
[00-ambiguity-register.md](00-ambiguity-register.md) §Coverage Map; AR-29 records the plan-local
helper boundary. No cluster was incomplete and no category was skipped.

## Document Index

| # | Document | Description |
|---|----------|-------------|
| AR | [Ambiguity Register](00-ambiguity-register.md) | Zero-Ambiguity Gate decisions (audit trail) |
| 00 | [Index](00-index.md) | This document — overview and navigation |
| 01 | [Requirements](01-requirements.md) | Thin delta over RD-13 and plan-local decisions |
| 02 | [Current State](02-current-state.md) | Existing adapter/skill/command analysis, file-size verdicts, gaps |
| 03-01 | [Adapter Deliver Extensions](03-01-adapter-deliver-extensions.md) | `detect` reads, `branch get`, `pr create`, comment dedupe scope |
| 03-02 | [Deterministic Deliver Helpers](03-02-deterministic-deliver-helpers.md) | `codeops_deliver.py`, `codeops_deliver_workspace.py`, `codeops_plan.py` extension |
| 03-03 | [Deliver Command and Plugin](03-03-deliver-command-and-plugin.md) | `/deliver` parsing, usage reply, feature-detected registration |
| 03-04 | [Deliver Skill](03-04-deliver-skill.md) | Intake, workspace, decision/answer lifecycle, rerun, finish, follow-ups |
| 03-05 | [Skill Wiring and Documentation](03-05-skill-wiring-and-documentation.md) | Auto-design, make-plan/preflight/exec-plan/ci-watch/issue-capture/git-commit/issues wiring, README, CHANGELOG |
| 07 | [Testing Strategy](07-testing-strategy.md) | Specification test cases, slices, verification |
| 99 | [Execution Plan](99-execution-plan.md) | Phases, steps, task checklist |

## Quick Reference

### Usage Examples

```text
# TUI
/deliver #12
/deliver #12 then open a PR to develop

# Headless (user-owned loop)
opencode run --auto --archived "using CodeOps deliver issue #12"

# Deterministic helper invocations
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_plan.py" deliver-plan --root . --issue 12 --repository org/proj --json
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_deliver.py" preflight-state --root . --plan-dir plans/issue-12
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_repo.py" pr create --payload pr.json --root .
```

### Key Decisions

| Decision | Outcome |
|----------|---------|
| Auto-design chain | Deliver is a supported root workflow; one root context reaches make-plan, preflight, exec-plan (AR-4) |
| Answer store | Plan register `## Deliver questions` section with marker, `Base:` line, fixed table (AR-21) |
| Preflight evidence | Canonical status + plan-design digest; execution bookkeeping does not stale a pass; completed report beats leftover notes (AR-10) |
| Mode signal | Question-tool result only; exact OpenCode 2.5.1 patterns; skip-eligible pauses route through the tool and map cancellation (AR-16) |
| Base freshness | Persisted `Base:` for existing branches; read-only base/branch fetches; fail closed on unreadable base (AR-13) |
| Comment safety | Own-account comment dedupe; security questions stop parking writes/commits/pushes/comments after detection (earlier workspace branch/register may remain local/unpushed) (AR-24, AR-25) |
| Helpers | `codeops_deliver.py` + `codeops_deliver_workspace.py`; ordinary feature-code justification; plan discovery in `codeops_plan.py` (AR-29) |

## Specialist Agents

**None** — the capability-gap check ran against this repository's evidence and found no gap a
standing specialist would close.

_Detection evidence: the affected areas are Markdown skill contracts (`skills/deliver/**`,
existing skills, `_shared/**`), adapter/helper Python (`scripts/codeops_repo.py`,
`scripts/codeops_deliver*.py`, `scripts/codeops_plan.py`), and a small plugin command mirroring
`/enhance`. The catalog correctness-reviewer and security-auditor plus dynamic packets cover the
adapter security, answer-trust, and contract-consistency risks; `agent-pipeline-reviewer` applies
only to agent-template/installer/AGENTS-managed-block changes, which this plan does not make._

## Related Files

- `skills/deliver/SKILL.md` (new) and the coordinated skill/shared files in `03-05`
- `bin/lib/deliver-command.mjs`, `bin/lib/deliver-command.d.mts` (new), `plugin/index.ts`
- `scripts/codeops_deliver.py`, `scripts/codeops_deliver_workspace.py` (new), `scripts/codeops_plan.py`, `scripts/codeops_repo.py`
- `scripts/codeops_repo_detect.spec.test.mjs`, `scripts/codeops_repo_branch.spec.test.mjs`, `scripts/codeops_repo_pr.spec.test.mjs`, `scripts/codeops_repo_comment.spec.test.mjs`, `scripts/codeops_repo_deliver.impl.test.mjs`; `scripts/codeops_deliver_{register,questions,park,park_safety,answers,rederive,digest,classify,report,stage,workspace,workspace_restore}.spec.test.mjs`, `scripts/codeops_deliver.impl.test.mjs`, `scripts/codeops_deliver_workspace.impl.test.mjs`, `scripts/codeops_plan_deliver.spec.test.mjs`, `scripts/codeops_plan_deliver.impl.test.mjs`; `plugin/deliver-command.spec.test.mjs`, `plugin/deliver-command-registration.spec.test.mjs`, `plugin/deliver-command.impl.test.mjs`; `scripts/deliver-{skill-entry,skill-execution,skill-finish}-content.spec.test.mjs`, `scripts/deliver-skill-content.impl.test.mjs`, `scripts/deliver-{auto-design-layout,make-plan,preflight,exec-plan,shared-contracts,docs}-content.spec.test.mjs`, `scripts/deliver-wiring-content.impl.test.mjs` (new)
- `codeops/test-map/content.json`, `README.md`, `CHANGELOG.md`

## Roadmap Sync

`plans/00-roadmap.md` row RD-13 is linked to this plan through the `Implements: RD-13` declaration:
it starts at `Plan Created` (📋) and the preflight pass hook advances it to `Plan Preflighted` (🔬).
