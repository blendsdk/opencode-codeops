# Deliver Finish Restore: Finish-Step and Content-Test Specification

> **Document**: 03-01-deliver-finish-restore.md
> **Parent**: [Index](00-index.md)

## Overview

This component owns the deliver skill finish-flow wording and the content test assertions that pin
it. There is no runtime code change: the product surface is the shipped Markdown read by agents
and users, plus the existing deliver content suites that pin it (AR-1, AR-2, AR-4).

## Architecture

### Current Architecture

`skills/deliver/SKILL.md` is the deliver protocol. Section 4 owns the workspace restore rule,
section 10 owns finish order (follow-ups, PR, report, status comment, outcome line), and the
content suites read the Markdown directly to assert required behavior. The workspace helper
already exposes `restoreOriginal`, `originalBranch`, and the `restore --branch` command.

### Proposed Changes

1. Update the `skills/deliver/SKILL.md` §4 restore command and add one explicit clean-tree restore
   paragraph to §10 after the follow-up/PR paragraphs and before the report paragraph.
2. Update the existing restore assertion in `scripts/deliver-skill-entry-content.spec.test.mjs`
   and add ST-74/ST-75 assertions in `scripts/deliver-skill-finish-content.spec.test.mjs`,
   scoped to §10.
3. Extend `scripts/deliver-skill-content.impl.test.mjs` with a section-scoped consistency
   assertion that the finish flow names the restore helper call.
4. Record the fix in `CHANGELOG.md`; confirm the existing roadmap T-21 row and let plan-end sync
   mark it Done.
5. Leave `scripts/codeops_deliver_workspace.py`, its tests, the reason catalog, and `.opencode/`
   project install state unchanged (AR-1, AR-3, AR-6).

## Implementation Details

### Updated File: `skills/deliver/SKILL.md`

Correct the §4 command to include the required `--root .` argument, and add this finish-flow step
after the optional PR paragraph and before `Render the report...` (AR-2, AR-3):

> After follow-up and PR handling (including when that handling ends `stopped`), and before
> rendering the report and outcome, restore the original branch when the workspace check returned
> `restoreOriginal` true and a non-null `originalBranch` and the worktree is clean: run
> `codeops_deliver_workspace.py restore --root . --branch <originalBranch>`. Never restore on a
> dirty tree or when `originalBranch` is null; report and status-comment `branch` fields still
> name the delivered `codeops/issue-N` branch, not the restored branch. An unexpected restore
> failure is reported in the run output without changing the pushed delivery or adding a new
> reason code.

The paragraph is concise, references the existing helper and workspace fields, and preserves the
existing finish section ordering. It adds no direct shell/git command beyond the helper call
already named by the skill (AR-2).

### Updated Files: Content Tests

- `scripts/deliver-skill-entry-content.spec.test.mjs`: update the existing restore assertion to
  require `restore --root . --branch <originalBranch>` (AR-4).
- `scripts/deliver-skill-finish-content.spec.test.mjs`: add ST-74 (restore call after follow-up/PR
  handling, including stopped, and before report, gated on clean tree and
  `restoreOriginal`/`originalBranch`, with report/status branch still `codeops/issue-N`) and
  ST-75 (never restore on dirty/null; no new reason code; pushed delivery preserved) scoped to
  section 10 (AR-4).
- `scripts/deliver-skill-content.impl.test.mjs`: add an impl assertion extracting section 10 and
  requiring the restore helper invocation with `--root .`, the `restoreOriginal`/`originalBranch`
  guard text, and the report/status branch wording, so the finish-step contract is not
  accidentally satisfied only by section 4 (AR-4).

No new test file or `codeops/test-map/content.json` change is needed; the map already runs all
three suites in `content.guidance` (AR-4).

### Updated Files: Release and Roadmap

- `CHANGELOG.md`: add an Unreleased Fixes bullet: deliver finish restores the original branch
  after a clean run (AR-5).
- `plans/00-roadmap.md`: confirm the existing T-21 issue-built row linked to
  `plans/issue-12/00-index.md`; plan-end sync marks it Done (AR-5).

## Error Handling

- Dirty worktree: never switch; leave user changes untouched (AR-3).
- `originalBranch` null or `restoreOriginal` false: skip restore (AR-3).
- Follow-up or PR handling ends `stopped`: still run the clean-tree restore before the stopped
  report/status/outcome (AR-2).
- Unexpected restore failure: surface the helper error in the run output; pushed commits and
  outcome reporting stay intact; no new reason code (AR-3).
- Report and status-comment `branch` fields always name the delivered `codeops/issue-N` branch,
  including after the checkout returns to the original branch (AR-2).

## Security

Restore is limited to a clean worktree and a non-null recorded branch, so it cannot discard user
work or guess a branch. The change introduces no input handling, credentials, network calls, or
tracker mutations (AR-3).

## Compatibility

Uses the existing `restoreOriginal`/`originalBranch` fields and `restore --branch` helper command;
no CLI or artifact schema change. Source skill only; ignored `.opencode/` install copy is refreshed
by the installer (AR-1, AR-6).
