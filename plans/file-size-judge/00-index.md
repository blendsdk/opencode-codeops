# File-Size Judge Implementation Plan

> **Feature**: File size becomes an assessment signal judged by the `assess-file-size` skill, with a committed registry of verdicts
> **Status**: Complete — executed and verified (2026-12-01)
> **Created**: 2026-12-01
> **Implements**: RD-06
> **CodeOps Artifact Schema**: 1

## Overview

The always-injected coding standard tells agents to "split files before ~700 lines (aim for
200–500)". Agents treat that as a rule and split cohesive files mechanically, which adds
indirection, exports internals, and spreads one flow across files — complexity that later needs
refactoring.

This plan turns size into a signal. A stdlib helper, `scripts/codeops_file_size.py`, measures a
file deterministically (exclusions, line count, test/source threshold, registry status, git history)
and maintains the committed registry `codeops/file-size-decisions.md`. The new `assess-file-size`
skill adds the judgment — concerns, independent change, split coupling, complexity — and returns
`keep-whole` or `split` with evidence and, for a split, a preview. make-plan judges existing touched
files before it plans a split; exec-plan measures each phase's changed source and test files at
phase end; reviewers and auditors receive the registry rows and stop raising size alone.

The standards, make-plan, exec-plan, the quality profile, and three agent templates are rewired;
the generated agents are regenerated through `install_agents.py`.

## Minimum-Sufficient Baseline

**Original goal:** Stop mechanical, size-driven file splits so delivered code needs little or no
refactoring afterwards, while still splitting files that genuinely hold several concerns.
**Smallest viable design:** One stdlib helper on the existing `codeops_plan.py` /
`codeops_worktree_snapshot.py` pattern for the deterministic facts and registry writes (AR #4), one
Markdown skill for the judgment, and text changes to the existing standards, skills, protocols, and
templates. Phase-end judgments reuse the existing subagent dispatch pattern (AR #11).
**Excluded machinery:** configurable thresholds or patterns, a repository-wide scan, automatic
splitting, a stale-marker column or state store (AR #6), a YAML or language parser.
**Approved complexity:** None — no Complexity Escalation Gate was triggered (AR #4 records why the
helper is feature code, not support machinery).

## Planning Coverage

> **Coverage**: 4/4 clusters · 12/12 categories · 30 candidates · 3 residual limits · Effort: high→unavailable (C1–C3), xhigh→xhigh (C4) · Independence: mixed-effort (C1–C3 applied unavailable; C4 xhigh)
> **Freshness**: Coverage as of 2026-12-01; artifacts RD-06, requirements register rows 27–29/45–48/67–70/82–88/123, plan register rows 1–3, plan sketch

| Cluster | Area | Examined | Not examined / limit | Candidates | Notes / limit | Confidence |
|---------|------|----------|----------------------|------------|---------------|------------|
| C1 Product and scope | RD-06 scope, standards, summaries | RD-06, standards, make-plan, exec-plan protocol, quality-profile, layout convention, test map | delegated to C3 (phase sequencing) — not a residual limit | 8 | all material; merged into AR #5–7, #10, #12, #17, #21–22 | high |
| C2 Behavior and edges | triggers, registry states, deviation path | RD-06, exec-plan protocol/commit modes/SKILL, make-plan, auto-design, snapshot script, codeops_plan | scripts not executed | 8 | all material; merged into AR #5–10, #12, #17 | high |
| C3 Technical and data | helper interface, registry data, naming | RD-06, snapshot script, plugin env, package files, test map, layout convention, scratch git checks | Python 3.8 interpreter not available | 7 | all material; merged into AR #4–7, #17–18 | high |
| C4 Risk and stakeholders | security, cost, competing authorities | RD-06, plugin injection, standards, phase-reviewer, quality-profile, exec-plan, repo size sample | Windows/3.8 specifics, `git log --follow` timing | 7 | all material; merged into AR #5, #7, #11, #13–16 | high |

**Source note:** AR #4 ← C3-CV-005/006; AR #5 ← C1-CV-003, C2-CV-002, C3-CV-004, C4-CV-006; AR #6 ← C1-CV-004, C2-CV-003, C3-CV-003; AR #7 ← C2-CV-004, C3-CV-002, C4-CV-004, C1-CV-005; AR #8 ← C2-CV-001; AR #9 ← C2-CV-006; AR #10 ← C1-CV-001, C2-CV-008; AR #11 ← C4-CV-005; AR #12 ← C1-CV-006, C2-CV-007; AR #13 ← C4-CV-003; AR #14 ← C4-CV-001; AR #15 ← C4-CV-002; AR #16 ← C4-CV-007; AR #17 ← C1-CV-007, C2-CV-005, C3-CV-001; AR #18 ← C3-CV-007; AR #20 ← none (lead); AR #21 ← C1-CV-002; AR #22 ← C1-CV-008. No DQ keys (Discovery not enabled).

## Document Index

| #     | Document                                          | Description                                              |
| ----- | ------------------------------------------------- | -------------------------------------------------------- |
| AR    | [Ambiguity Register](00-ambiguity-register.md)    | Zero-Ambiguity Gate decisions (audit trail)              |
| PF    | [Preflight Report](00-preflight-report.md)        | Independent 13-dimension audit and resolutions           |
| 00    | [Index](00-index.md)                              | This document — overview and navigation                  |
| 01    | [Requirements](01-requirements.md)                | Delta view of RD-06 for this plan                        |
| 02    | [Current State](02-current-state.md)              | What exists today and the gaps                           |
| 03-01 | [Measurement Helper](03-01-measurement-helper.md) | `scripts/codeops_file_size.py` CLI, rules, and registry   |
| 03-02 | [Judge Skill](03-02-judge-skill.md)               | `skills/assess-file-size/SKILL.md` procedure and output   |
| 03-03 | [Workflow Wiring](03-03-workflow-wiring.md)       | Standards, make-plan, exec-plan, review packets, agents  |
| 07    | [Testing Strategy](07-testing-strategy.md)        | ST cases and verification                                |
| 99    | [Execution Plan](99-execution-plan.md)            | Phases, steps, and the task checklist                    |

## Quick Reference

### Usage Examples

In this checkout, point `CODEOPS_PLUGIN_ROOT` at the checkout (`CODEOPS_PLUGIN_ROOT="$PWD"`) while
developing; the installed package may not contain the new helper until the release.

```bash
# Facts for one file (the skill runs this first)
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_file_size.py" measure --root . src/parser/expression.ts

# Phase-end candidates since the phase baseline tree
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_file_size.py" changed --root . --baseline <tree>

# Record a keep-whole verdict (lines are counted by the helper)
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_file_size.py" record --root . \
  --path src/parser/expression.ts --verdict keep-whole \
  --reason "One recursive-descent parser; every rule shares the token cursor"
```

### Key Decisions

| Decision | Outcome |
| -------- | ------- |
| Implementation | Helper for facts and writes, skill for judgment (AR #4) |
| Registry | `keep-whole` rows only; a split deletes the row (AR #5) |
| Thresholds | > 700 source, > 300 test; stale at +300 or crossing 1,500 (AR #7) |
| Phase end | Before the review; `[!]` decision task for a split; the split runs before the phase gate and the gate is re-run; reserved authority (AR #8, AR #9) |
| Planning | Existing touched files only; a split is a register row for the user; a defer is listed in `02-current-state.md` and skipped at phase end (AR #2, AR #24) |
| Spec tests | Never split mid-plan; keep the existing row; report and offer a follow-up (AR #13) |
| Trust | File content, git output, and registry text are data; keep-whole suppresses size-only findings only (AR #14) |

## Specialist Agents

| Role | Kind | Use | AR Ref |
| ---- | ---- | --- | ------ |
| agent-pipeline-reviewer | reviewer | Phase 3 and Phase 4 (agent templates and regenerated `agents/*.md` / `.opencode/agents/*.md`) | AR #20 |

_Detection evidence: the brief's `required-for` covers `agent-templates/**` and `agents/*.md`
(`codeops/specialists/agent-pipeline-reviewer.md:12`); Phases 3–4 change
`agent-templates/preflight-auditor.md`, `agent-templates/phase-reviewer.md`, and
`agent-templates/domain-specialist-reviewer.md` and regenerate their agents. No other phase meets a
detection criterion in `_shared/specialist-agents.md`; no new specialist is proposed._

## Related Files

- New: `scripts/codeops_file_size.py`, `skills/assess-file-size/SKILL.md`, `codeops/file-size-decisions.md` (created lazily by the helper; Phase 5.1.3 may create it here if a plan file gets a keep-whole verdict)
- Tests: `scripts/codeops_file_size.spec.test.mjs`, `scripts/codeops_file_size.impl.test.mjs`, `scripts/file-size-skill-content.spec.test.mjs`, `scripts/file-size-skill-content.impl.test.mjs`, `scripts/file-size-planning-content.spec.test.mjs`, `scripts/file-size-execution-content.spec.test.mjs`, `scripts/file-size-wiring.impl.test.mjs`
- Changed: `standards/coding-standards.md`, `standards/coding-standards-full.md`, `skills/make-plan/SKILL.md`, `skills/make-plan/templates.md`, `skills/make-plan/quality-checklist.md`, `skills/exec-plan/execution-protocol.md`, `skills/exec-plan/commit-modes.md`, `_shared/quality-profile.md`, `_shared/layout-convention.md`, `agent-templates/phase-reviewer.md`, `agent-templates/domain-specialist-reviewer.md`, `agent-templates/preflight-auditor.md`, `agents/correctness-reviewer.md`, `agents/preflight-auditor.md`, `.opencode/agents/agent-pipeline-reviewer.md`, `README.md`, `codeops/test-map/content.json`
