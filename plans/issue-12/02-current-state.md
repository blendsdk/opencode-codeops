# Current State: Deliver Finish Restore

> **Document**: 02-current-state.md
> **Parent**: [Index](00-index.md)

## Existing Implementation

### What Exists

`skills/deliver/SKILL.md` section 4 states the workspace restore contract: after a clean run with
`restoreOriginal` true and a non-null `originalBranch`, call the restore helper and never restore
on a dirty tree or a null branch (`skills/deliver/SKILL.md:167-168`). Its current command text
omits the required `--root .` argument (`scripts/codeops_deliver_workspace.py:402-404`), so the
command must be written as `codeops_deliver_workspace.py restore --root . --branch <originalBranch>`.
The helper computes `restoreOriginal` from the action, dirtiness, and original branch
(`scripts/codeops_deliver_workspace.py:328-333`), and its `restore` command switches back on a
clean worktree and refuses missing/dirty cases (`:371-382`). Existing helper tests cover clean
restore and dirty-tree refusal (`scripts/codeops_deliver_workspace_restore.spec.test.mjs:66-96`).

The finish section (`skills/deliver/SKILL.md:345-380`) covers follow-ups, optional PR creation,
report sections, status-comment dedupe, and the outcome line, but it contains no explicit restore
step. The issue #10 delivery run finished `done` with a clean worktree yet stayed on
`codeops/issue-10`, demonstrating that the section-4-only instruction was skipped.

### Relevant Files

| File | Purpose | Changes Needed |
| ---- | ------- | -------------- |
| `skills/deliver/SKILL.md` | Deliver skill protocol | Fix §4 restore command and add explicit finish restore step and dirty/null guard to §10 (AR-2, AR-3) |
| `scripts/deliver-skill-entry-content.spec.test.mjs` | Workspace content spec tests | Update restore assertion to require `--root .` (AR-4) |
| `scripts/deliver-skill-finish-content.spec.test.mjs` | Finish content spec tests | Add ST-74/ST-75 assertions scoped to §10 (AR-4) |
| `scripts/deliver-skill-content.impl.test.mjs` | Skill helper-boundary impl tests | Add §10 restore-call consistency assertion (AR-4) |
| `CHANGELOG.md` | Release notes | Add Unreleased fix bullet (AR-5) |
| `plans/00-roadmap.md` | Roadmap tracker | Add/link issue-built T-21 row (AR-5) |
| `scripts/codeops_deliver_workspace.py` | Existing restore helper | No change; already implements clean/dirty/null behavior (AR-1) |

### Code Analysis

The finish section runs for every completed delivery; it currently ends with the report/status
contract and the no-default merge/close rule. Section 4's restore sentence is the only mention of
branch restore in the deliver skill, so a reader following the finish flow has no checkpoint after
PR work and before reporting. The content map's `content.guidance` group already runs both target
suites (`codeops/test-map/content.json:7-60`); no new test file or map entry is needed. Existing
content tests are short and under threshold, so adding focused assertions keeps the contract in
its owning suites.

## File-size verdicts

| Path | Lines | Verdict | Reason / AR |
| ---- | ----- | ------- | ----------- |
| `skills/deliver/SKILL.md` | — | excluded (docs-config) | Documentation/config file excluded from source thresholds; one skill protocol (AR-1) |
| `scripts/deliver-skill-entry-content.spec.test.mjs` | 139 | under threshold | Below the 300-line test threshold; one workspace/skill suite (AR-4) |
| `scripts/deliver-skill-finish-content.spec.test.mjs` | 116 | under threshold | Below the 300-line test threshold; one finish-content suite (AR-4) |
| `scripts/deliver-skill-content.impl.test.mjs` | 89 | under threshold | Below the 300-line test threshold; one skill-boundary suite (AR-4) |
| `CHANGELOG.md` | — | excluded (docs-config) | Release notes are documentation |
| `plans/00-roadmap.md` | — | excluded (docs-config) | Tracker documentation |

## Gaps Identified

### Gap 1: Finish section omits the restore checkpoint and §4 omits `--root`

**Current Behavior:** Section 10 describes follow-ups, PR creation, report, status comment, and
outcome line but never calls the restore helper; §4 names the restore command without its
required `--root .` argument (`skills/deliver/SKILL.md:167-168`, `:345-380`;
`scripts/codeops_deliver_workspace.py:402-404`). A clean `done` run can remain on the feature
branch, and the literal §4 command fails argparse.
**Required Behavior:** After follow-up/PR handling (including a `stopped` follow-up result) and
before report rendering, a clean run with `restoreOriginal` true and a non-null `originalBranch`
restores the original branch with the valid command, while report/status branch fields keep
naming `codeops/issue-N` (R1, AR-2).
**Fix Required:** Correct §4 and add the explicit finish step and guard wording to §10, then pin
it with content tests (AR-1, AR-4).

### Gap 2: No content assertion scopes restore to the finish flow

**Current Behavior:** `deliver-skill-entry-content.spec.test.mjs:103-118` asserts the old §4
command without `--root .`, while the finish content spec and skill impl suite do not require
restore in §10.
**Required Behavior:** The entry assertion, ST-74/ST-75, and the impl assertion fail if the
corrected command, §10 restore step, report branch identity, or dirty/null guard disappears (R3,
AR-4).
**Fix Required:** Update the entry spec assertion and extend the finish spec and impl suites.

## Dependencies

### Internal Dependencies

- `scripts/codeops_deliver_workspace.py` `check` and `restore` contracts (unchanged; AR-1).
- `codeops/test-map/content.json` `content.guidance` group runs both target suites (unchanged; AR-4).

### External Dependencies

None.
