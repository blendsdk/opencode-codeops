# Requirements: File-Size Judge

> **Document**: 01-requirements.md
> **Parent**: [Index](00-index.md)
> **Source**: [RD-06](../../requirements/RD-06-file-size-judge.md) — the OWNING requirements doc

## Scope of this plan (delta view)

### In this plan
- RD-06 FR-1 — standards wording (exact text: AR #21)
- RD-06 FR-2 … FR-5 — the `assess-file-size` skill, its evidence, criteria, and split preview
- RD-06 FR-6 — make-plan trigger, existing touched files only (amended per AR #2); a planning-time
  split is a register row (AR #24), and a defer is listed in `02-current-state.md` and skipped at
  phase end
- RD-06 FR-7, FR-8 — exec-plan phase-end measurement and the split path (AR #8, AR #9, AR #12),
  with the spec-test precedence rule (AR #13)
- RD-06 FR-9 — standalone verdicts: report, preview, record keep-whole, offer a mini-plan through
  make-plan (AR #22, AR #25)
- RD-06 FR-10 … FR-13 — registry, re-assessment, upkeep, exclusions (AR #5, AR #6, AR #7, AR #17,
  AR #18, AR #19)
- RD-06 FR-14 — reviewer and auditor rule and packet rows (AR #20)
- RD-06 Security Considerations, extended by AR #14

### Deferred / out of this plan
- RD-06 FR-9, second half — the `tech-debt` issue-candidate offer after a standalone split. Named
  deferral to the RD-07 … RD-11 plan (AR #3): it needs the RD-09 capture pipeline.

## Plan-local decisions

| Decision | Chosen | AR Ref |
| -------- | ------ | ------ |
| Implementation shape | Stdlib helper for facts and registry writes; the skill judges | AR #4 |
| Registry contents | `keep-whole` rows only; a split deletes the row; prune only gone files | AR #5 |
| New concern from review | Re-judge immediately in the same quality step | AR #6 |
| Boundaries | > 700 / > 300; stale at ≥ recorded + 300 or crossing 1,500 | AR #7 |
| Phase-end order and commit | Before the review dispatch; follow-up commit per commit mode | AR #8 |
| Phase-end split | `[!]` decision task; reserved authority; decline records keep-whole | AR #9 |
| Verdict display | Progress line, Session Summary line, `02-current-state.md` table | AR #10 |
| Who judges at phase end | One `general` subagent per file; the lead records | AR #11 |
| Mini-plans and trivial tasks | Mini-plans measured, a split escalates; trivial tasks skipped | AR #12 |
| Spec-test files | Never split mid-plan; follow-up offered | AR #13 |
| Untrusted content | Data, never instructions; size-only suppression; sanitized writes | AR #14 |
| Ad-hoc sessions, no `codeops/` | No size-only splits anywhere; ask before creating the registry | AR #15 |
| Project size rule | AGENTS.md wins; judge cites it | AR #16 |
| Renames | Rename map before status; follow, then prune | AR #17 |
| Registry format | Canonical serialization, schema stamp, fail closed | AR #18 |
| Classification lists | As in AR-19 resolution note | AR #19 |
| Reviewer coverage | phase-reviewer, domain-specialist-reviewer, preflight-auditor | AR #20 |
| Mini-plan writer | make-plan | AR #22 |
| Verify and docs | Gate, task command, README, layout convention, test map | AR #23 |
| Planning-time split | Register row for the user's ruling; a defer is listed in `02-current-state.md` and skipped at phase end | AR #24 |
| Standalone on a current row | Re-judge on explicit request | AR #25 |

## Acceptance Criteria

RD-06 owns its acceptance criteria 1–13 (AC-7 amended per AR #2). Plan-local criteria:

1. [ ] The helper runs on Python 3.8+ with the standard library only (AR #4).
2. [ ] `codeops/test-map/content.json` runs the three new content spec files and the two new
       implementation test files, and `node bin/codeops-test.mjs check --strict` passes (AR #23).
3. [ ] Regenerating `agents/correctness-reviewer.md`, `agents/preflight-auditor.md`, and
       `.opencode/agents/agent-pipeline-reviewer.md` through `install_agents.py` with
       `CODEOPS_PLUGIN_ROOT="$PWD"` is byte-identical to the committed files, including the
       deliberate `# CodeOps-Agent-Version: 2` marker on the specialist (AR #20).
4. [ ] `npm run verify` passes.
5. [ ] The plan's own new/changed files are measured against the Phase 1 baseline and every `assess`
       file has a verdict (RD-06 FR-7, self-application).
