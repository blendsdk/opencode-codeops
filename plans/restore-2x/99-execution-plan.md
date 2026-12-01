# Task T-10: Restore the 2.x process and back-port the quality-neutral 3.x changes (4.0.0, part A)

> **Type**: Task (lightweight) · **CodeOps Artifact Schema**: 1
> **Progress**: 8/8 tasks (100%)
> **Reasoning**: high — replaces every shipped protocol; verified by a line-by-line diff against v2.8.1
> **Last Updated**: 2026-12-01 12:36

## Objective

Quality and correctness come first: delivered work should need little or no refactoring or fixing
afterwards. 2.x delivered that; 3.x (lean delivery, T-08, and right-sized verification) cut cost
by removing rigor at the standard tier. Return every shipped path to `v2.8.1` and re-apply only
the 3.x changes that cost no quality: the release guard, trigger-style skill descriptions,
compaction place-keeping, the `mark` command, and `/enhance`. The benchmark kit
(`scripts/bench/`, dev-only) and the plan records stay. Not back-ported: verification tiers and
standard single-document plans, the refute pass, the verification balance, per-phase executor
dispatch, and the reading lists. 4.0.0 parts B (file-size judge) and C (GitHub repo integration)
follow the full 2.x process separately.

## Tasks

- [x] T-10.1 Create the persistent private smoke sandbox `blendsdk/codeops-sandbox` (README, `codeops-smoke` label, `smoke` workflow) ✅ (completed: 2026-12-01 11:52)
- [x] T-10.2 Get one-batch approval for the 3.x-only tests the restore removes ✅ (completed: 2026-12-01 11:52)
- [x] T-10.3 Restore the shipped paths and the content test map to `v2.8.1`, keeping `scripts/bench/` ✅ (completed: 2026-12-01 11:52)
- [x] T-10.4 Back-port the release guard and the trigger-style skill descriptions (guard moved to `skill-descriptions.spec.test.mjs`) ✅ (completed: 2026-12-01 11:52)
- [x] T-10.5 Back-port compaction place-keeping and the `mark` command (no single-document parsing) ✅ (completed: 2026-12-01 11:52)
- [x] T-10.6 Back-port `/enhance` (README note says 4.0.0) ✅ (completed: 2026-12-01 11:52)
- [x] T-10.7 Close T-08 lean delivery as withdrawn and record the reason ✅ (completed: 2026-12-01 11:52)
- [x] T-10.8 Gate: line-by-line diff against `v2.8.1` shows only the back-ports; `npm run verify`; map check; installer dry run; `agent-pipeline-reviewer` review ✅ (completed: 2026-12-01 12:36; diff vs v2.8.1 = back-ports only; verify 1106/1106; pipeline + correctness reviews: 7 minor findings fixed)

**Verify**: `npm run verify`
