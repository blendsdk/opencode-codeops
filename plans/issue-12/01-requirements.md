# Requirements: Deliver Finish Restore

> **Document**: 01-requirements.md
> **Parent**: [Index](00-index.md)

## Feature Overview

Fix the deliver finish flow so a clean `deliver` run that finishes `done` returns the checkout to
the branch active when the run started. The change makes the restore step explicit in
`skills/deliver/SKILL.md` section 10 using the existing workspace restore helper, and pins the
contract in the existing deliver content test suites. It changes no helper behavior, outcome reason
code, report structure, or default merge/close rule.

## Issue sources

| Ref | External | Provenance |
|-----|----------|------------|
| gh:12 | no | Bug found by the issue #10 CLI delivery smoke run; paraphrased from the issue hand-off |

## Functional Requirements

### Must Have

- [ ] **R1** — The deliver workspace and finish flow call
  `codeops_deliver_workspace.py restore --root . --branch <originalBranch>` after follow-up and PR
  handling (including when that handling ends `stopped`) and before the final report/outcome, when
  the workspace check returned `restoreOriginal: true` and a non-null `originalBranch` on a clean
  worktree; report and status-comment `branch` fields still name the delivered
  `codeops/issue-N` branch, not the restored branch (AR-2).
- [ ] **R2** — The finish flow never restores on a dirty worktree or when `originalBranch` is null;
  the existing helper implementation, dirty-tree refusal, reason catalog, and pushed-delivery
  semantics remain unchanged (AR-1, AR-3).
- [ ] **R3** — The deliver skill content tests pin the corrected restore command, new finish-step
  ordering, report/status branch identity, and guards, using the existing entry spec, finish spec,
  and skill impl content suites with no new test file or map entry (AR-4).
- [ ] **R4** — The fix is recorded in `CHANGELOG.md` and linked from the roadmap as the issue-built
  plan row T-21; the tracked change edits the source skill only and leaves the ignored project
  install copy to the installer (AR-5, AR-6).

### Won't Have (Out of Scope)

- Changes to `scripts/codeops_deliver_workspace.py` helper behavior, its command grammar, or its
  existing tests.
- New outcome reason codes, report sections, status-comment fields, or PR/merge/close behavior.
- Changes to `.opencode/` ignored project install state or the skill installer.
- Runtime agent adherence tests outside the content suites.

## Technical Requirements

### Compatibility

`restoreOriginal` and `originalBranch` are existing fields returned by
`scripts/codeops_deliver_workspace.py check` (`:328-333`, `:349-350`). The existing restore command
(`:371-382`) requires `--root . --branch BRANCH` (`:402-404`), refuses dirty trees, and is covered
by helper tests. The skill text references that existing command without changing its contract
(AR-1, AR-3).

### Security

The finish step must not switch a dirty worktree or discard uncommitted work; restore is limited
to a clean worktree and a non-null recorded branch. Restore failure leaves pushed delivery commits
untouched and surfaces the helper error in the run output without changing the closed reason
catalog (AR-3).

## Scope Decisions

| Decision | Options Considered | Chosen | Rationale | AR Ref |
| -------- | ------------------ | ------ | --------- | ------ |
| Change surface | Skill finish flow + tests / helper changes | Skill finish flow + tests | Helper already implements clean/dirty/null behavior with passing tests | AR #1 |
| Finish ordering | After follow-ups/PR, before report / rely on §4 / before follow-ups | After follow-ups/PR, before report | Preserves PR/follow-up work and makes the step actionable in the finish flow | AR #2 |
| Dirty/failure handling | Never switch dirty/null; surface errors without new code / force switch / new reason code | Never switch dirty/null; surface errors | Preserves user work and closed reason catalog | AR #3 |
| Test placement | Existing finish + skill impl suites / new test file | Existing suites | Already mapped in `content.guidance`; avoids duplicate suite ownership | AR #4 |
| Bookkeeping | Changelog + roadmap row / changelog only | Changelog + roadmap row | Mirrors issue-built plan tracking and records the user-facing fix | AR #5 |
| Install copy | Source skill only / edit ignored `.opencode/` | Source skill only | `.opencode/` is ignored install state refreshed by the installer | AR #6 |

> **Traceability:** Every scope decision references the Ambiguity Register entry that resolved it.
> See `00-ambiguity-register.md`.

## Acceptance Criteria

1. [ ] R1: §4 and §10 name the restore call with `--root .` after follow-up/PR handling (including
   a `stopped` follow-up result) and before final reporting, gated on `restoreOriginal`, non-null
   `originalBranch`, and a clean worktree; report/status `branch` still names `codeops/issue-N`.
2. [ ] R2: §10 forbids restore on a dirty tree or null `originalBranch`; helper and reason catalog
   tests remain unchanged and pass.
3. [ ] R3: the entry spec restore assertion and ST-74/ST-75 pass, and the skill impl assertion
   passes with no new test file or map change.
4. [ ] R4: `CHANGELOG.md` and `plans/00-roadmap.md` record the fix and plan.
5. [ ] `npm run verify` passes at plan completion.
