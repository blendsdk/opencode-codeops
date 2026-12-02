# Testing Strategy: The `issues` Skill and Plans From Issues

> **Document**: 07-testing-strategy.md
> **Parent**: [Index](00-index.md)

## Testing Overview

### Coverage Goals

| Code type | Target |
|-----------|--------|
| Adapter commands and data mapping | 90% |
| Plan parser/migrate and roadmap text | 90% |
| Skill/protocol content contracts | 100% of the required phrases/behaviors |
| Installer behavior | 90% |
| Glue/configuration | 70% |

The project uses Node's test runner and fake `gh`/`git` executables; no test contacts GitHub. The
specification oracles are the files below; implementation tests add internals and edge cases.

## Test Slices & Groups

| Slice | Tier | Test Files | Sources | Depends On | Gate |
|-------|------|------------|---------|------------|------|
| adapter-read | task | `scripts/codeops_repo_overview.spec.test.mjs`, `scripts/codeops_repo_close.spec.test.mjs`, their `.impl` suites | `scripts/codeops_repo.py` | — | task |
| capture-protocol | task | `scripts/issue-capture-content.spec.test.mjs`, `scripts/issue-capture-state.impl.test.mjs` | `_shared/issue-capture.md` | — | task |
| issues-skill | task | `scripts/issues-skill-content.spec.test.mjs` | `skills/issues/SKILL.md` | adapter-read, capture-protocol | task |
| plan-references | task | `scripts/codeops_plan.spec.test.mjs`, `scripts/codeops_plan_migrate.spec.test.mjs`, `scripts/issues-plan-content.spec.test.mjs` | `scripts/codeops_plan.py`, `scripts/codeops_plan_migrate.py`, `skills/make-plan`, `skills/exec-plan`, `skills/roadmap`, `_shared/layout-convention.md` | adapter-read | task |
| installer-release | task | `bin/install-skills.spec.test.mjs`, `scripts/codeops_repo.spec.test.mjs`, `scripts/skill-descriptions.spec.test.mjs` | `bin/install-skills.mjs`, `README.md`, `CHANGELOG.md` | issues-skill | task |
| release-gate | release | `npm run verify` | all of the above | all task slices | release |

The new content test files are registered in `codeops/test-map/content.json` in Phase 6;
`codeops/test-map/scripts.json` and `bin.json` use globs and already own their suites. Until then
an unowned file selects the full suite (fail-closed), which is safe during implementation.

## 🚨 Specification Test Cases (MANDATORY — NON-NEGOTIABLE)

> These cases are derived from RD-10, the plan register, and the component docs. They define
> expected behavior before implementation; the implementation is wrong if a case fails. Every case
> cites its owning requirement/AR. The `Source` column stays in this plan; the test's in-code
> traceability comment uses plain language, never an ST/AR id or a planning path.

### Adapter Overview

| # | Input / Scenario | Expected Output / Behavior | Source |
|---|------------------|----------------------------|--------|
| ST-1 | `issue list` against a fake issue with assignee, milestone, type, and `sub_issues_summary` | Result adds `assignees`, `milestone`, `type`, `subIssues`; every existing key/meaning is unchanged | RD-10 FR-5; AR-6 |
| ST-2 | `issue list --assignee alice --author bob --milestone 3` | The fake `gh` records the REST assignee/creator/milestone params; only matching issues are returned | RD-10 FR-5; AR-6 |
| ST-3 | `issue list --search "cache ttl"` against titles/bodies with case/punctuation variants | Local normalized title/body match; no provider search call; cap/truncated reported | RD-10 FR-5; AR-4 |
| ST-4 | One `CONTRIBUTOR` issue and one `OWNER` issue | `external:true` for the contributor and every comment; `false` for the owner; the skill renders `(external)` | RD-10 FR-9; AR-6, AR-31 |
| ST-5 | 450 fake issues without `--full`; 1,050 fake issues with `--full`; 450 with `--full` | 200 items / 500-char bodies / `truncated:true`; then 1,000 items / 2,000-char bodies / `truncated:true`; the 450-issue `--full` case returns 450 / `truncated:false` | RD-07 FR-16; AR-6 |

### Adapter Relations and Close Proof

| # | Input / Scenario | Expected Output / Behavior | Source |
|---|------------------|----------------------------|--------|
| ST-6 | `issue get` with sub-issues, a parent, and native blocked-by/blocking | Returns `subIssues`, `parent`, `blockedBy`, `blocking`; a 404/403 relation endpoint returns `null` + warning | RD-10 FR-5/FR-7; AR-28 |
| ST-7 | `issue unlink --parent 10 --child 12` on a linked child; repeat | First `changed:true` and one removal; repeat `changed:false`; no extra mutation | RD-10 FR-12; AR-25 |
| ST-8 | A five-link batch where link 3 fails; then an unlink failure | The adapter reports the link failure and the unlink result; the skill rollback/content cases (ST-27) cover the task-list fallback and residual report | RD-10 FR-12/AC-6; AR-25 |
| ST-9 | `close-check --issue 12 --pr 42 --commit 4f1c2a9` with no `repo` section; PR merged to `main`, merge commit green | `pr.merged:true`, `baseRef:main`, `checks.green:true`, `green:true`; the explicit request does not exit 3 | RD-10 FR-8/FR-17; AR-29 |
| ST-10 | Squash merge: original commit is not an ancestor, PR merged, merge commit green | `containment` false for the original; `pr.merged:true` and merge-commit checks make `green:true` | RD-10 FR-17; AR-29 |
| ST-11 | Direct push: commit contained in the default branch, pushed commit green; a feature-branch commit is not contained | `compare/4f1c2a9...main` returns `status:ahead`/`behind_by:0` → `containment:true`; a feature-branch commit returns `status:diverged`/`behind_by>0` → `containment:false`; checks on the pushed commit; `green:true` only for the contained case | RD-10 FR-8; AR-29 |
| ST-12 | Feature-branch commit with no PR | `pr:null`, `green:false`, a reason; the skill does not propose a close | RD-10 FR-8; AR-29 |
| ST-13 | `required:"unknown"` or `state:"none"`, or an unreadable/truncated compare | `green:false`; `contained:false` for the compare case; no close line | RD-10 FR-17; AR-29 |
| ST-14 | `issue close` on an already-closed issue closed as `not planned`; with and without a new comment | Actual `stateReason` preserved; `changed:false` for the issue state; a new comment is reported separately; no duplicate comment | RD-10 FR-8/AC-10; AR-24 |

### Capture, Dashboard, and Batch

| # | Input / Scenario | Expected Output / Behavior | Source |
|---|------------------|----------------------------|--------|
| ST-15 | Tracking create payload | `kind:task`, title `Tracking: cache-ttl`, body starts with the marker, provenance label; repeat create returns the match | RD-10 FR-12; AR-25 |
| ST-16 | Dashboard with an open marker issue | Tracking section lists the parent; the kind tables exclude it; no stored number | RD-09 FR-20; AR-25 |
| ST-17 | Batch with two links and two pre-selected closes | `approve all` performs the links only; `approve 3,4` performs the closes; no close under `approve all` | RD-10 FR-17; AR-30 |
| ST-18 | Parent-last batch where a member close fails | The parent line is not executed; the batch names the blocking member | RD-10 FR-12/FR-17; AR-25 |
| ST-19 | Plan-end close with a duplicate target, an open dependent, and an already-satisfied issue | Duplicate rejected; dependent pauses; satisfied skipped; each outcome recorded | RD-10 FR-7/AC-15; AR-24 |
| ST-20 | Security-marked issue in overview/cluster/plan intake | Excluded everywhere; only `N security issues held privately`; dashboard excludes it | RD-10 FR-9; AR-31 |

### Issues Skill Content

| # | Input / Scenario | Expected Output / Behavior | Source |
|---|------------------|----------------------------|--------|
| ST-21 | `skills/issues/SKILL.md` frontmatter and body | Description starts `Use when`, names all six modes; links `_shared/issue-capture.md` and workspace hygiene | RD-10 FR-1; AR-1 |
| ST-22 | Overview content | Seven columns; native→label→body; external suffix; cap disclosure; no direct `gh` | RD-10 FR-5; AR-6, AR-31 |
| ST-23 | Create content | Infer/confirm kind/severity/path/PUBLIC; full hand-off template; scrub; fingerprint; no-section warning | RD-10 FR-6/AC-14; AR-23 |
| ST-24 | Create without `repo` | Exact fingerprint match suppresses; missing provenance label warned; no duplicate | RD-10 AC-14; AR-23 |
| ST-25 | Cluster input content | Page to 1,000; exclude dashboard/tracking/security/in-flight; `unclustered`; 40 full-body cap; single/zero | RD-10 FR-10/FR-11; AR-22, AR-24, AR-31 |
| ST-26 | Cluster grouping content | Path→root cause→dependency; two clusters + unclustered; ties; no mutation before choice | RD-10 FR-11/AC-5; AR-28 |
| ST-27 | Tracking content | Marker/label/title; fingerprint lookup; link rollback; declined link; parent excluded from `Implements` | RD-10 FR-12/FR-13; AR-25 |
| ST-28 | Close/reopen content | Numeric ids, reasons, duplicate target, echo, skip, dependents pause, outcomes | RD-10 FR-7/AC-15 |
| ST-29 | Pending-close content | Explicit mode; recursive live/archive scan; `stale`/`blocked` rows re-checked after the active states; a stale row with a new non-null PR/commit association rewrites to `awaiting merge`, no association leaves it `stale`; close-check; states; second run no re-propose; already closed; 25-check cap | RD-10 FR-8/AC-10; AR-24 |
| ST-30 | Foreign refs, approve-all, Refs, security | Foreign ref rejected; pre-selected closes excluded from approve-all; `Refs` not `Closes`; security excluded | RD-10 FR-15/FR-17; AR-30, AR-31 |

### Plan References and Roadmap

| # | Input / Scenario | Expected Output / Behavior | Source |
|---|------------------|----------------------------|--------|
| ST-31 | `Implements: gh:12, #15, RD-10` | `parse_implements` returns `gh:12, gh:15, RD-10`; `#15` produces a warning | RD-10 FR-15; AR-27 |
| ST-32 | Issue-only `Implements` | No missing-target error; `rd_delivery` excludes gh; warning does not fail the command | RD-10 FR-15; AR-27 |
| ST-33 | Migrate a nested plan with `gh:12`, `gh:owner/repo#12`, `feature/gh:12` | Preserves canonical refs; never writes `feature/gh:12`; no feature qualification; fixture covers all three | RD-10 AC-7; AR-27 |
| ST-34 | `make-plan --issues gh:12,gh:15 --tracking gh:10` | Full bodies read; `## Issue sources`; `Implements: gh:12, gh:15`; parent on Tracking line; full process | RD-10 FR-14/AC-16; AR-26 |
| ST-35 | Task token `(gh:12)`; a tokenless task; a malformed token | Commit `Refs: #12`; a tokenless task uses `Refs: #12, #15` for all members, never the parent; malformed token reported; make-plan assigns tokens | RD-10 FR-17/AC-8; AR-25 |
| ST-36 | Nested and flat issue-built plans | Next `T-NN` / flat sequence; full plan stages; title with refs; the row links the plan through the Plan column; mixed plan keeps RD row; excluded from RD progress | RD-10 FR-16/AC-12; AR-27 |
| ST-37 | Plan-end ledger write and commit order | `## Issue closes` has Issue/PR/Commits/Branch/State; `awaiting merge` before the plan-end batch; the end commit (when present), the `--auto-commit` follow-up, or the user's later commit in `--no-commit` carries it; states correct | RD-10 FR-17; AR-24, AR-29 |
| ST-38 | Pending close with a partial member set | Members close first; parent last only when all are completed; otherwise parent stays open and blockers are named; second run no re-propose; a `stale` row is re-checked and rewritten only on new evidence | RD-10 FR-12/FR-17; AR-25 |

### Installer and Release

| # | Input / Scenario | Expected Output / Behavior | Source |
|---|------------------|----------------------------|--------|
| ST-39 | Marker lists `github-issues`, package lacks it; a user dir with no marker; dry run | Marker-owned dir removed before the marker rewrite; user dir untouched; dry run reports only | RD-10 FR-2/AC-2; AR-1, AR-2 |
| ST-40 | README/CHANGELOG and the full suite | README does not contain `github-issues` and does contain `issues`; a scan of package-shipped Markdown finds no `github-issues` (CHANGELOG exempt) and the four renamed reference files name `issues`; Unreleased entry; `npm run verify` passes | RD-10 AC-1; AR-1, AR-5 |

## Test Categories

### Specification Tests

| Test File | ST Cases | Component |
|---|---|---|
| `scripts/codeops_repo_overview.spec.test.mjs` | ST-1…ST-5 | Adapter overview |
| `scripts/codeops_repo_close.spec.test.mjs` | ST-6…ST-14 | Adapter relations/close |
| `scripts/issue-capture-content.spec.test.mjs` | ST-15…ST-20, ST-37–ST-38 | Capture/dashboard/batch |
| `scripts/issues-skill-content.spec.test.mjs` | ST-21…ST-30; ST-40 shipped-reference scan | Issues skill |
| `scripts/codeops_plan.spec.test.mjs` | ST-31–ST-33 | Parser |
| `scripts/codeops_plan_migrate.spec.test.mjs` | ST-33 | Migration |
| `scripts/issues-plan-content.spec.test.mjs` | ST-34–ST-36; ST-37–ST-38 added in Phase 5 | make-plan/exec-plan/roadmap |
| `bin/install-skills.spec.test.mjs` | ST-39 | Installer |
| `scripts/codeops_repo.spec.test.mjs` | ST-40 README assertion | Release/README |

### Implementation Tests

| Test File | Description | Priority |
|---|---|---|
| `scripts/codeops_repo_overview.impl.test.mjs` | Filter params, null relations, malformed payloads, allowlist rejection | High |
| `scripts/codeops_repo_close.impl.test.mjs` | Unlink fallback, close-check branch/PR edge cases, already-closed reason | High |
| `scripts/issue-capture-state.impl.test.mjs` | Ledger transitions, declined-link rollback, marker preservation | High |
| `scripts/issues-plan-content.impl.test.mjs` | Token validation, T-NN numbering, source-table edges | Med |

### Integration / End-to-End

| Test | Components | Description |
|---|---|---|
| Fake-`gh` issue flow | issues skill + adapter + capture protocol | Overview → create → cluster → tracking → `--issues` → close-check → pending close |
| Fake-`git` plan flow | parser + make-plan + exec-plan + roadmap | `Implements` → task token → `Refs` → ledger → T-NN row |
| Installer upgrade | installer + README | Marker-owned removal and reference update |

## Test Data

### Fixtures Needed

- Issue objects with assignees/milestone/type/sub-issues/parent/dependencies and external authors.
- A merged PR (merge commit and squash) with green/red/unknown/none checks.
- A direct-push commit with a compare result.
- A five-member cluster with a failing link; a tracking parent.
- Nested and flat plan trees with live and archived `05-findings.md` ledgers, including a `stale` row with and without a new association and more than 25 rows.
- A marker-owned `github-issues` install and a user-owned directory; a symlinked stale entry.
- A package-shipped tree with `github-issues` in one reference file and `issues` in another, for the ST-40 scan.

### Mock Requirements

Use the existing fake `gh`/`git` harness; no network. The fake records argv and returns canned JSON.
No new mock library.

## Verification Checklist

- [ ] All ST cases defined with concrete input/output pairs
- [ ] Every ST case traces to a requirement/AR
- [ ] Spec tests written before implementation
- [ ] Red phase verified
- [ ] Green phase verified
- [ ] Implementation tests written for edges/internals
- [ ] All unit/integration/E2E cases pass
- [ ] No regressions in the existing adapter, capture, installer, parser, roadmap, or content suites
- [ ] Test-map registration updated for the new files
- [ ] `npm run verify` passes
