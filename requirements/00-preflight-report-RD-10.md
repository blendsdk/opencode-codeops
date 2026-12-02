# Preflight Report: RD-10 — The `issues` Skill and Plans From Issues

> **Status**: ✅ PREFLIGHT PASSED WITH NOTES — all 15 findings resolved (11 MAJOR + 3 MINOR delegated; PF-006 user-chosen A); target-local RD-10 fixes applied; downstream RD-07/RD-09/shared-skill/test revisions remain implementation work.
> **Iteration**: 2 (fix verification)
> **Artifact**: Single requirement document at `requirements/RD-10-issues-skill-and-plans-from-issues.md`
> **Iteration 2 blob**: `2cb92b3d6240f0d3727c15cf1d129c612378d81e`
> **Iteration 2 SHA-256**: `7caf604280e03d75316ff8ceec1cc980d32aeb0a280460f69482fbcc61158968`
> **Iteration 1 blob / SHA-256**: `5e579a92cac96418dfc86d709d4d04c4c083c74a` / `c17f50e05adb132f39366e2d1ca19815eadc7023b8900b9a34bb917aa80d13e6`
> **Codebase Grounded**: ~40 source/config/test documents examined; 40 references mapped, 39 verified, 1 live-provider behavior unverified
> **Independence**: uniform-effort (five fresh-context generic auditor dispatches + one generic challenger; same model/effort; named `preflight-auditor`/`design-challenger` roles were not offered, so complete dynamic packets were used — fallback reported)
> **Auto-design**: active; root invocation ID `pf-rd10-20261202-01`; policy version 1. Complete delegated provenance is in §Delegated authority record.
> **Applied `--auto-commit`**: the RD-10-only fixes, this report, and the RD-10 roadmap row were committed locally; nothing was pushed.
> **Last Updated**: 2026-12-02

---

## Audit scope

| Item | Value |
|---|---|
| **Audit target** | `requirements/RD-10-issues-skill-and-plans-from-issues.md` (single requirement; Status `Review`) |
| **Context documents** (read as evidence, not audited) | RD-07, RD-08, RD-09, RD-11, `requirements/00-ambiguity-register.md`, `requirements/README.md`, `plans/00-roadmap.md`, `plans/repo-provider-script/01-requirements.md`, the affected skills and shared protocols, `scripts/codeops_plan.py`, `scripts/codeops_plan_migrate.py`, `scripts/codeops_repo.py`, `bin/install-skills.mjs`, `bin/lib/opencode-install.mjs`, the affected Node tests, `README.md`, `CHANGELOG.md`, `package.json`, `AGENTS.md` |
| **Modification set** | RD-10, this report, and the RD-10 roadmap row. No RD-07/RD-09/shared-skill/test file was modified; those revisions are recorded in the RD's `Wiring (M)` and remain downstream implementation work. |
| **Scope mode** | strict — no optional additions were reported as findings or proposals |
| **Confirmed baseline** | RD-10 Feature Overview, FR-1 … FR-17, Acceptance Criteria 1 … 13 |
| **Domain lenses** | Data and migration; distributed and concurrent (set register). The new reference grammar was additionally examined under the compiler/language lens (token boundaries, invalid input, parser compatibility). |

### Codebase Context Summary

**Tech stack:** OpenCode 2 plugin; TypeScript entry point; Markdown skills and shared conventions; Python 3.8+ standard-library adapter/tooling; Node `--test` suite (`npm run verify`); React/Fluent Discovery (not touched).

**Architecture:** flat CodeOps layout. Skills live in `skills/`, shared protocols in `_shared/`, Python tooling in `scripts/`, installer in `bin/`, tests beside the code. The repository issue tracker/CI adapter is `scripts/codeops_repo.py`; the plan parser is `scripts/codeops_plan.py`; the legacy plan migration is `scripts/codeops_plan_migrate.py`.

**Key observations verified:**

- `codeops_repo.py` is capture-oriented: `map_issue()` returns number, state, stateReason, title, body, author, authorAssociation, external, labels, url, and timestamps — no assignee, milestone, native issue type, or dependency/sub-issue relations (`scripts/codeops_repo.py:1275-1298`).
- `issue list` accepts only `--label`, `--state`, `--page`, and `--full` (`scripts/codeops_repo.py:2973-2977`); bodies are sliced to 500 characters by default and 2,000 with `--full`.
- `issue link` only adds a sub-issue link; there is no unlink command or DELETE allowlist entry (`scripts/codeops_repo.py:2073-2095`, `:140`, `:2998-3000`). The installed `gh` supports `--remove-sub-issue` (auditor verification).
- No command proves a commit is contained in the default branch or that a PR merged; `pipeline status` reports required checks only (`scripts/codeops_repo.py:2682-2766`). `detect` returns no default branch (`:1513-1523`).
- `_push_default_branch` resolves the push remote's default branch (`:1066-1079`), not the issue repository's default branch, which matters on a fork.
- This repository's history is linear/squash (`git log --merges` is empty), so the original feature-branch SHAs are not ancestors of the default branch after a merge.
- `codeops_plan.py` `TARGET_RE` matches only RD-/T-/REQ- targets and `parse_implements` is read-only (`:28-33`, `:91-96`; module contract `:2-13`).
- `codeops_plan_migrate.py` `_qualify()` prefixes any target without `/`, so `gh:12` becomes `<feature>/gh:12`; its `TARGET_ID_RE` and `_metadata_targets` match RD-/T-/REQ- only (`:37-39`, `:62-63`, `:157-169`, `:226`).
- The roadmap's `T-NN` rows are lightweight tasks with a mini-plan and `⬜→🔄→✅` lifecycle, never Plan-Preflight stages (`skills/roadmap/SKILL.md:87-93`); the flat template has no `T-NN` row (`skills/roadmap/template.md:58`).
- `make-plan` Phase 5 links only an RD row and says a plan with no RD is linked only when the user names an RD or `DEF-n` (`skills/make-plan/SKILL.md:496-501`).
- `_shared/issue-capture.md` says `link` is not a 4.0.0 batch action and the dashboard tracking section renders `_none_` until RD-10 defines its identity (`:234-235`, `:282-283`).
- The plan ledger is `05-findings.md` in both layouts and currently gains only the candidate sections (`skills/exec-plan/execution-protocol.md:317-320`).
- The commit format has no issue-reference line (`skills/exec-plan/commit-modes.md:117-126`; `skills/git-commit/SKILL.md:30-38`).
- `installSkills` writes the marker from currently packaged names and never prunes a skill that the previous marker owned but the package no longer ships (`bin/install-skills.mjs:287-324`).
- `scripts/codeops_repo.spec.test.mjs:988` asserts `README.md` matches `github-issues`; `scripts/issue-capture-content.spec.test.mjs:505` asserts `link` is not an action and `:599` asserts the `_none_` tracking placeholder.

**Reference verification:** every file/command/field reference above was checked in the repository. Live GitHub behavior for multi-parent sub-issues and squash-merge PR association is marked unverified; the `gh --remove-sub-issue` capability was verified by an auditor.

---

## Summary by Dimension

| # | Dimension | Findings | Highest Severity |
|---|-----------|----------|-----------------|
| 1 | Ambiguities | 1 | 🟠 MAJOR |
| 2 | Implicit Assumptions | 0 | — |
| 3 | Logical Contradictions | 2 | 🟠 MAJOR |
| 4 | Completeness Gaps | 3 | 🟠 MAJOR |
| 5 | Dependency Issues | 1 | 🟠 MAJOR |
| 6 | Feasibility Concerns | 1 | 🟠 MAJOR |
| 7 | Testability | 1 | 🟠 MAJOR |
| 8 | Security Blind Spots | 2 | 🟠 MAJOR |
| 9 | Edge Cases | 1 | 🟡 MINOR |
| 10 | Scope Creep Indicators | 0 | — |
| 11 | Ordering & Sequencing | 0 | — |
| 12 | Consistency | 1 | 🟡 MINOR |
| 13 | Codebase Alignment | 2 | 🟠 MAJOR |

## Summary by Severity

| Severity | Count | Status |
|----------|-------|--------|
| 🔴 CRITICAL | 0 | — |
| 🟠 MAJOR | 12 | 12 resolved (11 delegated; PF-006 user-chosen A); fixes applied |
| 🟡 MINOR | 3 | 3 delegated; fixes applied |
| 🔵 OBSERVATION | 0 | — |

**Verdict:** ✅ **PASSED WITH NOTES**. All 15 findings are resolved; the target-local RD-10 fixes are applied; the iteration-2 re-scan found no new findings. Downstream RD-07/RD-09/shared-skill/test revisions are recorded in the RD's `Wiring (M)` section and remain implementation work.

## Iteration 2 — Fix verification

The user chose PF-006 Option A (extend `T-NN` for issue-built plans) and authorized target-local RD-10 fixes + commit. The RD-10 document was edited; no RD-07/RD-09/shared-skill/test file was changed.

- **Fix verification:** each PF is reflected in the RD-10 text — FR-4 (PF-013), FR-5 (PF-001/PF-014), FR-7/FR-8 (PF-003/PF-005/PF-009), FR-9/FR-14 (PF-007), FR-10/FR-11 (PF-010), FR-12 (PF-002/PF-004/PF-009), FR-13/FR-15 (PF-008), FR-16 (PF-006), FR-17 (PF-003/PF-004/PF-005/PF-009/PF-015), the Technical Requirements (grammar, adapter extensions, ledger, wiring), Integration Points, Security Considerations, and AC-1 … AC-16 (PF-011/PF-012).
- **Regression check:** re-read the changed sections against the 13 dimensions; no new contradiction, missing dependency, or untestable criterion was introduced. The RD now names the RD-07/RD-09 read revisions it owns, the tracking identity, the ledger states, the T-NN variant, and the expected touch points.
- **Verification:** `npm run verify` passed — typecheck, 1,495 tests (0 failures), and version parity (`3.1.0`).
- **Downstream work:** RD-07/RD-09/shared-skill/test revisions are deliberately not applied in this target-local pass; the RD's `Wiring (M)` section records them so the implementation plan can schedule them first.

---

## Findings

### PF-001: The overview's fields and filters exceed the adapter contract 🟠 MAJOR

**Dimension:** 13 — Codebase Alignment (Stale Assumptions / Dependency Reality); related 5, 2
**Location:** `RD-10:47-51` (FR-5), `RD-10:55-58` (FR-7), `RD-10:202-203` (AC-4), `RD-10:146-147` (Integration with RD-07)
**Codebase Evidence:** `scripts/codeops_repo.py:1275-1298` `map_issue` returns no assignee, milestone, native type, or dependency relations; `:2973-2977` `issue list` accepts only `--label`, `--state`, `--page`, `--full`; `skills/github-issues/SKILL.md:17-21` promises state/label/assignee/author/milestone/search/limit and native relations, and `:38` requires "list open dependents"; `plans/repo-provider-script/01-requirements.md:26-29` explicitly defers "default-branch containment" and the "`github-issues` overview filters" to RD-10 as dependent read extensions.

**The Problem:** FR-5 says the overview is "unchanged" and mandates the `Assignee` column, native Type/Priority/Effort/Deps resolution, and "fetch once with the requested filters." FR-3 forbids direct `gh` calls. With the current adapter, Assignee is permanently empty, the old filters cannot be applied, native dependencies cannot be read, and FR-7's open-dependents guard has no data source. The RD names neither the adapter extension nor a deliberate degradation, so the acceptance criterion can pass on a header check while the behavior is missing.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Extend `issue list`/`issue get` with assignee, milestone, native type, dependency/sub-issue relations, and the assignee/author/milestone/search filters; add adapter tests | Matches the RD-07 plan's deferred read surface; makes FR-5/AC-4 and FR-7 executable; one provider path | Largest adapter expansion in RD-10; native fields vary across GitHub Enterprise versions; needs label/body fallbacks |
| B | Narrow FR-5/FR-7 to adapter-supported fields and remove/annotate the Assignee column; record the degradation | Smallest code change | Changes a Must Have and AC-4; contradicts "unchanged"; weakens the close guard |
| C | Allow a read-only `gh` fallback for the overview | No adapter change | Violates FR-3's single read path; two providers; harder to test |

**Recommendation:** Option A. The RD-07 plan explicitly assigns these read extensions to RD-10; the acceptance criterion includes Assignee; the old skill supported the filters. B is viable only if the user explicitly accepts a degraded overview; C is not viable under FR-3.

**User Decision:** AI — delegated by `--auto-design` (PF-001; root `pf-rd10-20261202-01`; complete provenance in §Delegated authority record).

**Confidence:** High. **Hardening:** Challenger converged on A.

---

### PF-002: No sub-issue unlink, so the partial-link fallback cannot satisfy AC-6 🟠 MAJOR

**Dimension:** 5 — Dependency Issues; related 6, 9
**Location:** `RD-10:77-80` (FR-12), `RD-10:206-208` (AC-6)
**Codebase Evidence:** `scripts/codeops_repo.py:2073-2095` `command_issue_link` only adds via `gh issue edit --add-sub-issue`; `:140` allowlists only `GET …/issues/{n}/sub_issues`; `:2998-3000` exposes only `issue link --parent/--child`; RD-07 FR-8/command table has no unlink. The installed `gh` supports `--remove-sub-issue` (auditor verification). `_shared/issue-capture.md:234-235` says `link` is not a 4.0.0 action and RD-10 owns sub-issue links.

**The Problem:** If link 3 of 5 fails, links 1–2 remain. Writing the task list into the parent body does not remove them, so the parent mixes both modes. AC-6's "no member remains linked as a sub-issue" and FR-12's "one parent never mixes both modes" are impossible. A user declining a link batch line has the same effect.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Add `issue unlink --parent --child` (DELETE/`--remove-sub-issue`) and a rollback step: unlink links added in this run, then write the task list; report each result | Only option that satisfies the confirmed one-mode invariant; symmetric with `link`; small command | Rollback can itself fail (permissions, rate limit); needs an honest residual state |
| B | Pre-validate sub-issue support and every link, and use the task list from the start when support is uncertain | No unlink; avoids predictable failures | A runtime failure after the first link still leaves links; cannot satisfy AC-6 |
| C | Relax FR-12/AC-6 to accept a mixed parent | No adapter change | Contradicts AR-105 and the stated invariant |

**Recommendation:** Option A. Only A satisfies the confirmed invariant; B is a useful additional pre-check but not sufficient. Add the residual "unlink failed" state and never claim AC-6 when it occurs.

**User Decision:** AI — delegated by `--auto-design` (PF-002; root `pf-rd10-20261202-01`; see §Delegated authority record).

**Confidence:** High. **Hardening:** Challenger converged on A.

---

### PF-003: The close gate cannot prove merge/default-branch, and it uses the wrong repository for forks 🟠 MAJOR

**Dimension:** 6 — Feasibility Concerns; related 1, 5, 9, 13
**Location:** `RD-10:59-62` (FR-8), `RD-10:98-106` (FR-17), `RD-10:214-217` (AC-9), `RD-10:218-219` (AC-10)
**Codebase Evidence:** `scripts/codeops_repo.py:1513-1523` `detect` returns no default branch; `:2747-2766` exposes only pipeline list/status/watch/logs; `:2682-2744` `_pipeline_status` returns runs/required/state, never merge/ancestry; `:1066-1079` `_push_default_branch` returns the push remote's default; `:2425-2466` `_resolve_branch` returns a branch for required checks only; `API_TEMPLATES:131-157` has `commits/{sha}/pulls` and `branches-where-head`, no compare or merge command; `plans/repo-provider-script/01-requirements.md:28-29` defers default-branch containment to RD-10. This repository's `git log --merges` is empty (linear/squash), so the recorded feature-branch SHAs are not ancestors after merge.

**The Problem:** FR-8/FR-17 say "checks through the script whether their commits are on the default branch," but no command answers containment or merge state. `pipeline status` can be green on a feature branch and never proves a merge. Under squash/rebase merges, the original SHAs are rewritten, so the check never passes and issues stay "awaiting merge" forever. In a fork, the push remote's default branch can be the fork's `main`, not the issue repository's; a gate keyed to the push default can close upstream issues before the change lands upstream. The RD also leaves `required: "unknown"` and `state: "none"` undefined.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Add a read command that resolves the linked PR(s) and returns `merged`, `mergeCommit`, `baseRef`, the issue repository's default branch, and the merge commit's required-check state; define `none`/`unknown` | Covers squash/rebase and direct pushes; uses the issue repository; makes AC-9/AC-10 testable | Per-issue network reads; needs a fresh default-branch read; `unknown` must fail closed |
| B | Keep commit ancestry and require merge commits | Simple local check | Not viable for squash/rebase; this repository's own history is linear |
| C | Use a merged-PR check only, no ancestry | Simple if every landing goes through a PR | False negatives on direct pushes; false positives if a PR merges to a release branch |
| D | A plus an explicit containment proof: compare the commit to the issue repository's default branch, resolve the linked PR, and close on `contained` or `merged && baseRef == defaultBranch` | Covers both landing styles and the fork case; gives the test a concrete oracle | Per-issue compare/PR read; `unknown` must fail closed; the PR association must be reliable |

**Recommendation:** Option D (the challenger's addition to the option set): A plus an explicit containment proof. Return `contained` from a compare of the commit to the issue repository's default branch and `merged` from the PR record; close when `contained` is true, or when `merged` is true and `baseRef == defaultBranch`; check the merge commit for squash/rebase, the commit itself for a direct push. Treat `none`/`unknown` as not green. This covers both landing styles and the fork case; C misses direct pushes, B is unusable here.

**User Decision:** AI — delegated by `--auto-design` (PF-003; root `pf-rd10-20261202-01`; see §Delegated authority record).

**Confidence:** High that containment plus PR state is required; Med on D vs A if the user confirms every landing goes through a PR. **Hardening:** Challenger diverged — added Option D; adopted D.

---

### PF-004: The tracking issue has no identity or plan role, and the parent is treated as a member 🟠 MAJOR

**Dimension:** 4 — Completeness Gaps; related 5, 9, 12
**Location:** `RD-10:77-80` (FR-12), `RD-10:81-82` (FR-13), `RD-10:100-102` (FR-17), `RD-10:149-151` (Integration with RD-09), AC-6/AC-9/AC-12
**Codebase Evidence:** `_shared/issue-capture.md:282-283` says the tracking section renders `_none_` until RD-10 defines its identity; RD-09 FR-20 (`requirements/RD-09-issue-capture.md:128-134`) requires the dashboard to list open tracking issues; `scripts/codeops_repo.py:1861-1866` requires a `kind` in the closed `KINDS` set on every create, and `_resolve_create_labels` (`:1844-1853`) adds the kind and provenance labels; `map_issue`/`issue get` expose no parent or sub-issue relations.

**The Problem:** RD-10 owns the tracking-issue identity but defines no title, marker, label, kind, or plan role. The dashboard cannot find the parent and will list it in the normal kind table if it carries a kind. Because FR-13 includes the parent in `--issues`, FR-17's tokenless "references all of the plan's issues" makes every task reference the parent, and the pre-ticked close can close it before the members. A crash/retry can create a second parent, and "every member is closed" has no rule for not-planned or duplicate members.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Define a hidden `<!-- codeops:tracking v1 -->` first body line + provenance label + title convention, a plan `Tracking issue: gh:n` line, exclude the parent from member refs/pre-selected closes/kind tables, and close it last only when every member is closed with the completion reason | Uses the established marker pattern; no new config; stable identity; dashboard and plan agree | Marker is user-editable; needs a fingerprint/label fallback and a "missing marker" report; needs RD-09 dashboard update |
| B | Use a dedicated tracking label instead of a marker | Simpler query | A label is mutable and not confirmable; new label/config surface |
| C | Infer parents from sub-issue relations | No new identity | No cheap parent read; the task-list fallback creates no relation; ambiguous |

**Recommendation:** Option A. It reuses the dashboard marker/fingerprint pattern, needs no new configuration field, and gives the plan a stable role. Add an AC that the dashboard lists exactly the open tracking issues and that the parent closes last.

**User Decision:** AI — delegated by `--auto-design` (PF-004; root `pf-rd10-20261202-01`; see §Delegated authority record).

**Confidence:** High. **Hardening:** Challenger converged on A.

---

### PF-005: The `## Issue closes` ledger has no file, writer, states, or scan scope 🟠 MAJOR

**Dimension:** 4 — Completeness Gaps; related 1, 3, 9
**Location:** `RD-10:59-62` (FR-8), `RD-10:98-106` (FR-17), `RD-10:132-140` (Technical Requirements — Ledger record), AC-10
**Codebase Evidence:** `skills/exec-plan/execution-protocol.md:317-320` defines the plan ledger as `05-findings.md` and currently gains only the candidate sections; RD-11 FR-5 explicitly names `05-findings.md` for `## CI watches`; RD-10 does not name the file. `_shared/issue-capture.md:335-357` defines candidate states but no issue-close states. `scripts/codeops_repo.py:2125-2129` posts the comment on an already-closed issue and overwrites the reported reason with the requested one.

**The Problem:** Implementers must guess which file holds `## Issue closes`, who writes it and when, which plans the `issues` skill scans (flat/nested/archived), and what happens after a close. The table has only `awaiting merge`; a rerun re-proposes a closed issue, and an already-closed issue is re-commented and reported with a false reason. The "pending closes" capability is also absent from the skill description's mode list.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Name `05-findings.md` in both layouts; exec-plan writes the `## Issue closes` table at plan end; define states `awaiting merge`, `closed #n`, `declined`, `stale`; define the scan scope (both layouts, including archived plans); re-read state at proposal/approval and record `already closed` with the actual reason; no duplicate comment | Reuses the existing ledger; makes FR-8 idempotent; one audit trail | The ledger is a findings file with a no-prose rule; needs a compact table and lazy creation; RD-09's state model expands |
| B | Create a new `06-issue-closes.md` artifact | Clean separation | More plan artifacts, templates, and scan rules; violates the smallest-design baseline |
| C | Leave the ledger immutable and re-check issue state on every run | No ledger states | Still re-proposes; no durable audit trail; doesn't close the loop |

**Recommendation:** Option A. It matches the existing ledger, makes the pending-close loop idempotent, and gives the user one place to read. Add "pending closes" to the `issues` description and a test that a second run does not re-propose a closed issue.

**User Decision:** AI — delegated by `--auto-design` (PF-005; root `pf-rd10-20261202-01`; see §Delegated authority record).

**Confidence:** High. **Hardening:** Challenger converged on A.

---

### PF-006: A `T-NN` roadmap row for a full plan conflicts with the task lane, flat layout, and make-plan Phase 5 🟠 MAJOR

**Dimension:** 3 — Logical Contradictions; related 11, 12, 13
**Location:** `RD-10:84-89` (FR-14), `RD-10:96-97` (FR-16), `RD-10:223` (AC-12)
**Codebase Evidence:** `skills/roadmap/SKILL.md:87-93` defines `T-NN` as a lightweight task with a mini-plan and `⬜→🔄→✅`, never Plan-Preflight stages; `skills/roadmap/template.md:58` describes `T-NN` as nested-layout only, and the flat template has no `T-NN` row; `skills/make-plan/SKILL.md:496-501` Phase 5 links only an RD row and says a plan with no RD is linked only when the user names an RD or `DEF-n`; `skills/roadmap/SKILL.md:148-153` repeats that rule; `_shared/layout-convention.md:203-206` defines a task as a mini-plan with no RD, no 00–07 doc set, and no Zero-Ambiguity Gate.

**The Problem:** A plan built from issues runs the full make-plan process (00–07 documents, Zero-Ambiguity Gate, coverage hunt, preflight) but FR-16 gives it a lightweight `T-NN` row with a three-stage lifecycle. The flat layout has no `T-NN` row, and make-plan has no hook to create one; a mixed RD+issue plan can get both an RD row and a `T-NN` row for the same plan. The row's feature, ID, lifecycle, and owner are undefined.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Extend the `T-NN` variant for issue-built plans in both layouts: full plan stages, a defined feature/numbering rule, Phase 5/stage-hooks support; mixed plans keep only the RD row unless the user asks for a T-NN row | Preserves FR-16's `T-NN` name; one row type; reuses the existing linking hook | Changes the documented "T-NN never uses plan stages" contract; needs legend/template updates |
| B | Add a distinct issue-plan row type with the full stage machine | Clean semantics; no T-NN overload | New namespace, parsing, and roadmap template work; changes FR-16 |
| C | Require an RD for every plan | No new row type | Contradicts FR-14/AR-103 |

**Recommendation:** Option A, if the `T-NN` lane is meant to cover all non-RD plans; Option B is cleaner if `Plan Preflighted` must be visible without overloading `T-NN`. **This was a reserved decision**: it changes the documented task/roadmap convention.

**User Decision:** User chose Option A (2026-12-02): extend `T-NN` for issue-built plans in both layouts. Applied to FR-16/AC-12.

**Confidence:** Med. **Hardening:** Challenger recommended A; user chose A.

---

### PF-007: Issue text enters committed plan documents unscrubbed and loses external provenance 🟠 MAJOR

**Dimension:** 8 — Security Blind Spots; related 3
**Location:** `RD-10:63-67` (FR-9), `RD-10:86-89` (FR-14), `RD-10:180-181` (Security — Data sensitivity), AC-11
**Codebase Evidence:** `scripts/codeops_repo.py:1275-1298` `map_issue` returns the raw body (`"body": body`); `:1781-1786` `issue get` does not scrub; RD-07 FR-19 scopes scrubbing to every *outbound* text; `_shared/issue-capture.md:83-86` scrubs drafts before writing/sending but has no plan-intake rule; `skills/make-plan/templates.md:155-168` makes `01-requirements.md` the owning requirements document, and plan documents are committed; `external` is per issue (`scripts/codeops_repo.py:1293`) but no plan field carries it; the plan gate is an ambiguity register, not a content review.

**The Problem:** An issue body containing an email, token, home path, or customer name can be copied into a committed plan document. The RD's security statement says issue text is "shown, never stored outside the plan ledger's scrubbed drafts" — that is false once FR-14 uses the bodies as requirements input. The `external` flag is lost, so an injected step in an external issue can become a requirement or task without a trust marker. The 500/2,000-character read cap is not a security control.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Paraphrase every issue-derived requirement; scrub every quoted excerpt with `codeops_repo.py scrub` before writing; carry an `external`/`gh:n` source annotation; keep verbatim excerpts only in a data-only section that exec-plan ignores | Satisfies the security statement and keeps provenance; no raw text in normative sections | Paraphrase can lose detail or launder an instruction; the plan gate must review each source; extra scrub step |
| B | Allow verbatim bodies only in a fixed "Untrusted issue excerpts (data)" section; correct the security statement to name it | Preserves exact evidence | Committed raw text can still contain secrets/PII; requires a new section and an exec-plan ignore rule |
| C | Keep raw issue text in plan documents | No work | Directly contradicts the security statement and leaks data |

**Recommendation:** Option A. Paraphrase for normative requirements, scrub every quoted excerpt, and annotate the source and `external` flag. B is viable only if the security baseline is explicitly amended to allow a delimited data section.

**User Decision:** AI — delegated by `--auto-design` (PF-007; root `pf-rd10-20261202-01`; see §Delegated authority record).

**Confidence:** Med-High. **Hardening:** Challenger converged on A (with B as the only acceptable alternative).

---

### PF-008: Reference normalization has no owner, and migration would feature-qualify issue references 🟠 MAJOR

**Dimension:** 13 — Codebase Alignment (Migration & Compatibility / Phantom References); related 1, 4, 11
**Location:** `RD-10:81-82` (FR-13), `RD-10:84-89` (FR-14), `RD-10:90-95` (FR-15), `RD-10:130` (Technical Requirements), `RD-10:209-211` (AC-7)
**Codebase Evidence:** `scripts/codeops_plan.py:91-96` `parse_implements` returns raw matches; the module contract says the only write is `mark` (`:2-13`); `scripts/codeops_plan_migrate.py:37-39` `TARGET_ID_RE` matches RD-/T-/REQ- only; `:62-63` `_qualify` prefixes any target without `/` (so `gh:12` → `<feature>/gh:12`); `:226` qualifies declared targets; `:157-169` `_metadata_targets` matches RD-/T-/REQ- only; `:181-192` writes the `Implements` line; `skills/make-plan/templates.md:49` requires RD identifiers; `make-plan` has no `--issues` argument contract.

**The Problem:** FR-15 says `#12` is "written back normalized," but the parser is read-only and no writer is named. The Technical Requirements name only `TARGET_RE`; `codeops_plan_migrate.py` would still feature-qualify `gh:12` and would not recognize issue refs in its metadata path, directly violating AC-7. Make-plan's authoring/readiness is RD-only, and the `--issues` grammar and tracking-issue-before-make-plan order are undefined.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Make make-plan the normalizer writing canonical `gh:` refs; update `TARGET_ID_RE`, `_qualify`, `_metadata_targets`, and tests; define `--issues` as one comma-separated list, reject repeats/unknown refs, require the tracking-issue decision before make-plan; add a parser warning for `#n` | Keeps the parser read-only; one writer; makes AC-7 testable | Make-plan is prose, not a validator; hand-edited `#n` needs read-time canonicalization plus a warning |
| B | Add a normalize/rewrite mode to `codeops_plan.py` and keep make-plan dumb | One tool owns normalization | Turns a read-only module into a second writer; new CLI surface; duplicates the authoring path |
| C | Accept `#n` unnormalized and weaken FR-15/AC-7 | No work | Drops the canonical reference decision and the migration guarantee |

**Recommendation:** Option A. It keeps `codeops_plan.py` read-only, gives normalization one owner, and makes AC-7 testable. Add a read-time canonicalizer and a warning for unnormalized hand edits.

**User Decision:** AI — delegated by `--auto-design` (PF-008; root `pf-rd10-20261202-01`; see §Delegated authority record).

**Confidence:** High. **Hardening:** Challenger converged on A.

---

### PF-009: The plan-end close/link/pre-tick batch conflicts with the shared protocol and bypasses the FR-7 guards 🟠 MAJOR

**Dimension:** 3 — Logical Contradictions; related 8, 12
**Location:** `RD-10:55-58` (FR-7), `RD-10:77-80` (FR-12), `RD-10:100-102` (FR-17), `RD-10:184-185` (Security), AC-6/AC-9
**Codebase Evidence:** `_shared/issue-capture.md:204-217` defines the batch with approve all/by number, no tick state; `:234-235` says `link` is not a 4.0.0 action, `close` is the duplicate action; `:215` lists the actions; `skills/exec-plan/execution-protocol.md:305-315` owns the plan-end batch; `scripts/issue-capture-content.spec.test.mjs:505` pins the link exclusion and `:599` pins `_none_`.

**The Problem:** RD-10 adds `link` lines, a completed-close meaning, and "pre-ticked" rows without updating the shared protocol. The FR-7 guards (echo title/state/action, skip satisfied, pause on open dependents, record every outcome) are not wired to the plan-end close path. "Pre-ticked" is undefined and could imply default approval, conflicting with explicit authorization; parent-last execution and failure/rollback results are undefined.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Extend `_shared/issue-capture.md` with `link` and `close completed` actions, a pre-selected marker, parent-last order, result states, and run FR-7 guards before offering a close line; update the content test | One consent surface; makes the guards load-bearing; matches FR-17's plan-end batch | The shared batch is used by phases/preflight that have no plan-end close; new fields must stay optional |
| B | Give the `issues` skill its own approval list for links/closes | Smaller protocol change | Two consent surfaces; contradicts the shared protocol's single-owner rule |
| C | Keep the protocol and drop the link/pre-tick lines | No protocol change | Contradicts FR-12/FR-17 |

**Recommendation:** Option A. Keep the new fields optional and put the plan-end rules in a clearly marked subsection. "Pre-ticked" means pre-selected but still explicitly approved, never included in `approve all` by default.

**User Decision:** AI — delegated by `--auto-design` (PF-009; root `pf-rd10-20261202-01`; see §Delegated authority record).

**Confidence:** High. **Hardening:** Challenger converged on A.

---

### PF-010: Cluster grouping has no deterministic rule, and its input data is truncated or in-flight 🟠 MAJOR

**Dimension:** 1 — Ambiguities; related 4, 6, 9
**Location:** `RD-10:69-72` (FR-10), `RD-10:73-76` (FR-11), `RD-10:204-205` (AC-5)
**Codebase Evidence:** `_shared/issue-capture.md:93-110` defines Evidence as free-form `file:line`, an excerpt, and reproduction steps — no structured path; `scripts/codeops_repo.py:90-96` caps bodies at 500/2,000 characters; `:1800-1807` slices bodies and sets `truncated`; `:1285-1298` `map_issue` returns no path; `:140` allowlists only parent→children; there is no child→parent read and no scan of open plans' `Implements`/`## Issue closes`.

**The Problem:** "Grouped by component (shared paths), root cause, and dependency" has no precedence. An issue can share a component with one cluster and a root cause with another; multiple or missing paths, unclustered issues, and dependency edges that cross clusters are undefined. AC-5's exactly-two result is not a specification two correct implementations can reproduce. The list slice can omit the Evidence path and the last-line fingerprint, and an issue already in another open plan can be clustered again, causing duplicate work and double closes.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Define precedence: shared primary path → root-cause reason within the component → dependency merge/order; every open issue lands in exactly one cluster or an explicit `unclustered` bucket; a cluster needs at least two members; ties by lowest number; use `issue get` for the shortlist; exclude issues named in open plans' `Implements`/`## Issue closes` | Deterministic enough for AC-5; keeps all three signals; prevents in-flight duplicates; bounded context cost | "Root cause" remains a semantic judgment; needs a full-body shortlist and a plan scan |
| B | Make clustering advisory and change AC-5 to "proposes at least the two component clusters; the user may merge/split" | Simpler, honest | Weakens FR-11/AC-5; less deterministic |
| C | Group by component only and show root cause/dependency as reasons | Deterministic | Ignores two of the three named signals |

**Recommendation:** Option A. The component and dependency layers are deterministic; the root-cause step is presented as a proposed reason, not an algorithm. The user still chooses the cluster.

**User Decision:** AI — delegated by `--auto-design` (PF-010; root `pf-rd10-20261202-01`; see §Delegated authority record).

**Confidence:** Med. **Hardening:** Challenger converged on A.

---

### PF-011: Acceptance criteria omit create mode, close/reopen guards, and the make-plan hand-off; task tokens are optional 🟠 MAJOR

**Dimension:** 7 — Testability; related 4, 11
**Location:** `RD-10:52-54` (FR-6), `RD-10:55-58` (FR-7), `RD-10:81-82` (FR-13), `RD-10:84-89` (FR-14), `RD-10:98-106` (FR-17), `RD-10:196-225` (AC list)
**Codebase Evidence:** AC 1–13 contain no create-mode case; AC-3 only says close/reopen "still work"; AC-8 tests a hand-written token line; `skills/github-issues/SKILL.md` has no create mode; `_shared/issue-capture.md:202` expects an explicit `issues create` batch; `skills/exec-plan/commit-modes.md:117-126` has no issue-reference line; `skills/git-commit/SKILL.md:30-38` has no trailer; make-plan has no rule to assign `(gh:n)` tokens, and `TASK_RE` treats the token as plain text.

**The Problem:** A skill that creates directly with `gh`, skips dedupe/scrubbing, omits the PUBLIC flag, drops the close guards, or ignores `--issues` can pass all 13 acceptance criteria. The task token is optional with no make-plan requirement; malformed tokens are silent; the commit reference has no defined placement. These are headline behaviors with no oracle.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Add end-to-end ACs for create (fingerprint/dedupe/scrub/PUBLIC/one create), close guards (duplicate-target, open dependents, skip satisfied), and `make-plan --issues` (full body as data, `Implements`, parent, gates); add a content test for the skill; require make-plan to assign a token per issue or record a mapping; validate tokens; add a `Refs:`/`Issue:` trailer to the commit format | Makes the headline behaviors testable; uses the existing fake-`gh`/fake-`git` harness; pins the commit contract | Duplicates some RD-07/RD-09 adapter tests; harness cost |
| B | Add only content tests pinning the skill prose | Cheap; follows the content-test pattern | Proves prose, not behavior; cannot catch a skipped dedupe or PUBLIC flag |
| C | Enumerate the guards in AC-3 and leave the rest to the plan | Small | Leaves create and the hand-off untested; the plan can evade the precision goal |

**Recommendation:** Option A. These are the capabilities the RD exists to deliver; the fake-`gh`/fake-`git` harness already exists. Keep the RD-10 ACs focused on the entry point and hand-off, and rely on the adapter spec tests for provider mechanics.

**User Decision:** AI — delegated by `--auto-design` (PF-011; root `pf-rd10-20261202-01`; see §Delegated authority record).

**Confidence:** High. **Hardening:** Challenger converged on A.

---

### PF-012: The RD has no wiring/impact list, so the integration surface is implicit and two existing tests will fail 🟠 MAJOR

**Dimension:** 4 — Completeness Gaps; related 7, 13
**Location:** `RD-10:120-141` (Technical Requirements), `RD-10:144-157` (Integration Points), `RD-10:196-199` (AC-1)
**Codebase Evidence:** `skills/make-plan/templates.md:49` requires RD identifiers; `skills/make-plan/SKILL.md:496-501` Phase 5 and `:59-66` readiness; `skills/exec-plan/commit-modes.md:117-126` has no issue reference; `skills/exec-plan/execution-protocol.md:317-320` has only candidate sections; `_shared/issue-capture.md:204-235` owns the batch/link rules; `skills/roadmap/template.md:58` and `skills/roadmap/stage-hooks.md:26`; `bin/install-skills.mjs:287-324` installs then writes the marker with no stale-skill removal; `scripts/codeops_repo.spec.test.mjs:988` asserts the README mentions `github-issues`; `scripts/issue-capture-content.spec.test.mjs:505` asserts link is not an action and `:599` asserts `_none_`; the installer tests need the FR-2 case; `AGENTS.md` requires user-facing behavior changes in `CHANGELOG.md`.

**The Problem:** The FRs name behavior but not the files and tests that must change. A plan can implement the `issues` skill and parser in isolation and leave make-plan, exec-plan, the shared protocol, the roadmap, the installer, the README, the issue-capture content test, and the CHANGELOG inconsistent. Two existing tests will fail: the README assertion and the link/`_none_` protocol assertions. `npm run verify` will be red.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Add a `Wiring (M)` section listing every file and test by surface: make-plan + templates; exec-plan + commit-modes + execution-protocol; `_shared/issue-capture.md`; roadmap + template + stage-hooks; `scripts/codeops_repo.py` + tests; `scripts/codeops_plan.py`/migrate + tests; `bin/install-skills.mjs` + tests; README + the two affected content tests; CHANGELOG | Matches RD-09/RD-11's format; makes the impact reviewable; names the failing tests | A wiring list can drift; mark it "expected touch points" and let the plan own exact edits |
| B | Rely on the plan's Phase 1.2 current-state analysis | No RD change | Leaves the integration surface implicit; acceptance does not require it |
| C | Narrow the RD | Less surface | Drops FR-16/FR-17 wiring |

**Recommendation:** Option A. Mark the section "expected touch points" so it does not become a second specification.

**User Decision:** AI — delegated by `--auto-design` (PF-012; root `pf-rd10-20261202-01`; see §Delegated authority record).

**Confidence:** High. **Hardening:** Challenger converged on A.

---

### PF-013: "Create works without the repo section" conflicts with RD-09 FR-1's capture gate 🟡 MINOR

**Dimension:** 12 — Consistency; related 3
**Location:** `RD-10:44-46` (FR-4), `RD-10:52-54` (FR-6)
**Codebase Evidence:** RD-09 FR-1 (`requirements/RD-09-issue-capture.md:35-37`) says capture runs only when the `repo` section is enabled and lists `issues create` as a capturing workflow; `_shared/issue-capture.md:37-39` exempts an explicit `issues create` from `--capture`; RD-10 says "No opt-in needed" and "works without the `repo` section."

**The Problem:** The requirement documents disagree. An implementer may gate `issues create` on `repo.enabled` or apply the capture gate and skip an explicit user request. The shared protocol already resolves this, but RD-10 does not state the exemption.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | State in FR-4/FR-6 that an explicit `issues create` does not pass `--capture` and works without the section, citing the shared protocol | Matches the implemented behavior and AR #100 | Adds a sentence |
| B | Gate create on `repo.enabled` | Simpler gate | Contradicts AR #100 and the user's explicit-request consent |

**Recommendation:** Option A.

**User Decision:** AI — delegated by `--auto-design` (PF-013; root `pf-rd10-20261202-01`).

**Confidence:** High.

---

### PF-014: External marking has no place in the fixed overview table 🟡 MINOR

**Dimension:** 8 — Security Blind Spots; related 1
**Location:** `RD-10:47-51` (FR-5), `RD-10:63-67` (FR-9), `RD-10:202-203` (AC-4)
**Codebase Evidence:** The fixed columns `# · Title · Type · Priority · Effort · Deps · Assignee` have no external indicator; `scripts/codeops_repo.py:1293` returns `external` per issue; the current skill's overview has no external column.

**The Problem:** FR-9 says text is "shown as external," but the overview's fixed columns have no place for it. An implementer may omit the marker, so the user cannot distinguish untrusted from trusted text.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Append a short `(external)` suffix to the title or a `!` marker without truncating the title; document it in FR-5/AC-4 | Preserves the fixed columns and no-truncation rule; visible | Adds a title suffix |
| B | Show external only in detail views | No table change | Only works if the detail view is always used before planning |
| C | No display | No work | Violates FR-9 |

**Recommendation:** Option A.

**User Decision:** AI — delegated by `--auto-design` (PF-014; root `pf-rd10-20261202-01`).

**Confidence:** High.

---

### PF-015: A cross-repository `Closes #n` PR line targets the wrong issue on a fork 🟡 MINOR

**Dimension:** 9 — Edge Cases; related 12
**Location:** `RD-10:90-95` (FR-15), `RD-10:105-106` (FR-17), `RD-10:216-217` (AC-9)
**Codebase Evidence:** FR-15 makes `gh:owner/repo#n` the canonical form when the issue repository differs from the push repository; `scripts/codeops_repo.py:1764-1776` `issue ref` returns `owner/repo#n`; AC-9 says the summary contains `Closes #12`.

**The Problem:** On a fork, `Closes #12` in the PR description targets the fork's issue #12, not the upstream issue. The close line will not close the intended issue.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Use the `issue ref` form for the PR line: `Closes #12` or `Closes owner/repo#12` | Matches `issue ref` and FR-15; correct on a fork | Slightly longer line |
| B | Always qualify the reference | Uniform | Unnecessary for same-repository issues |
| C | Keep `#n` | No work | Broken on a fork |

**Recommendation:** Option A.

**User Decision:** AI — delegated by `--auto-design` (PF-015; root `pf-rd10-20261202-01`).

**Confidence:** High.

---

## Delegated authority record

**Authority:** AI — delegated by `--auto-design`.
**Root invocation ID:** `pf-rd10-20261202-01`.
**Policy version:** 1.
**Objective (all decisions):** Make RD-10 implementable, testable, and internally consistent without changing its confirmed product behavior, scope, priorities, or acceptance criteria.
**Eligibility (all decisions):** A technical or documentation mechanism inside RD-10's confirmed behavior and acceptance criteria; no product/scope expansion; no priority or acceptance change; no reserved-authority consequence; no Complexity Escalation Gate surface (the adapter/command extensions reuse the existing one-script adapter and the existing two shared protocols; they add no layer, service, dependency, or harness). The reserved items (PF-006 roadmap convention and any modification-set expansion) are not delegated.

| Finding | Decision | Evidence summary | Rejected alternatives | Strongest counterargument | Confidence | Reopen triggers |
|---|---|---|---|---|---|---|
| PF-001 | Extend the adapter read surface (A) | `map_issue`/`issue list` gaps; RD-07 plan defers the read surface to RD-10 | B (narrow) changes a Must Have; C violates FR-3 | Native type/dependency fields vary on older GitHub Enterprise; keep label/body fallbacks | High | Adapter extension rejected, or the user accepts a degraded overview |
| PF-002 | Add `issue unlink` and roll back (A) | `command_issue_link` only adds; `gh --remove-sub-issue` exists | B cannot cover runtime failure; C contradicts AR-105 | Rollback can fail; report the residual honestly | High | Minimum `gh` drops below the flag, or the user accepts a mixed parent |
| PF-003 | Containment + merged-PR proof (D) | No default-branch/merge command; squash/linear history; fork uses push default | B fails squash/rebase; C misses direct pushes; A alone misses direct pushes | Compare is a network read; `unknown` must fail closed | High (Med on D vs A) | Every landing goes through a PR, or the adapter cannot compare |
| PF-004 | Hidden tracking marker + plan line + parent exclusions (A) | Dashboard placeholder; create requires a kind; no parent read | B label-only; C no parent read and task-list fallback | Marker is editable; keep a label/fingerprint fallback | High | Marker cannot be made durable, or the dashboard cannot exclude it |
| PF-005 | `05-findings.md` + states + scan scope + already-closed (A) | Ledger is `05-findings.md`; no close states; adapter re-comments closed issues | B new artifact; C immutable ledger | The findings ledger has a no-prose rule; keep the table compact | High | The user prefers a separate close artifact |
| PF-006 | Extend `T-NN` for issue plans (A) — **user chose** | T-NN is a lightweight task; flat template lacks it; Phase 5 links RD only | B new row type; C require an RD | Changes the "T-NN never uses plan stages" contract | Med | User reverses the convention or chooses B/C |
| PF-007 | Paraphrase + scrub + external source annotation (A) | Raw bodies; plan docs committed; `external` lost | B allows committed untrusted text; C leaks | Paraphrase can launder an instruction; gate must review each source | Med-High | User amends the security statement for a data section |
| PF-008 | Make-plan normalizes; migrate preserves refs (A) | Parser read-only; `_qualify` prefixes `gh:12`; templates RD-only | B adds a second writer; C weakens AC-7 | Hand-edited `#n` needs read-time canonicalization | High | The migration is declared out of scope |
| PF-009 | Extend the shared batch and run the FR-7 guards (A) | `link` excluded; no tick state; no guard wiring | B splits consent; C drops FR-12/FR-17 | The shared batch serves phases without a plan-end close; keep fields optional | High | The batch owner rejects the new actions |
| PF-010 | Precedence + unclustered + full-body shortlist + in-flight exclusion (A) | Evidence is free-form; bodies sliced; no plan scan | B weakens AC-5; C ignores two signals | Root cause is a judgment; present it as a reason | Med | The user accepts advisory clustering (B) |
| PF-011 | Add end-to-end ACs, token rule, commit trailer (A) | No create/close/hand-off ACs; no token rule; no ref line | B prose only; C leaves behavior untested | Duplicates some adapter tests; keep ACs focused | High | Harness cost is rejected by the user |
| PF-012 | Add a `Wiring (M)` section (A) | Concrete touch points and two failing tests | B implicit; C narrows the RD | A wiring list can drift; mark it "expected touch points" | High | The plan's current-state analysis is preferred |
| PF-013 | State the explicit-create exemption (A) | RD-09 FR-1 vs shared protocol | B contradicts AR #100 | Adds a sentence | High | The user wants create gated |
| PF-014 | Add an external marker to the overview (A) | Fixed columns have no external place | B detail-only; C violates FR-9 | A title suffix is a small display change | High | The user prefers a separate column |
| PF-015 | Use the `issue ref` form in the PR line (A) | `issue ref` returns `owner/repo#n`; AC-9 uses `#12` | B always qualify; C broken on a fork | Slightly longer line | High | The user prefers always-qualified refs |

**Note:** PF-006 appears in the table only for completeness. It was **reserved**, not delegated: the challenger recommendation (A) was advisory and the user chose A on 2026-12-02.

**Reopen triggers (all):** new repository evidence contradicts a decision; the user changes the confirmed scope or acceptance criteria; an implementation attempt shows the selected mechanism is infeasible; a governing context document changes the referenced contract.

---

## Resolution ledger

| Finding | Severity | Decision | Authority | Fix status |
|---------|----------|----------|-----------|------------|
| PF-001 | 🟠 MAJOR | Option A — extend adapter read surface | Delegated (`pf-rd10-20261202-01`) | Applied (RD-10) |
| PF-002 | 🟠 MAJOR | Option A — add unlink + rollback | Delegated | Applied (RD-10) |
| PF-003 | 🟠 MAJOR | Option D — containment + merged-PR proof | Delegated | Applied (RD-10) |
| PF-004 | 🟠 MAJOR | Option A — tracking marker + plan line + exclusions | Delegated | Applied (RD-10) |
| PF-005 | 🟠 MAJOR | Option A — `05-findings.md` states/scan/already-closed | Delegated | Applied (RD-10) |
| PF-006 | 🟠 MAJOR | Option A — extend `T-NN` for issue plans | User (2026-12-02) | Applied (RD-10) |
| PF-007 | 🟠 MAJOR | Option A — paraphrase + scrub + external annotation | Delegated | Applied (RD-10) |
| PF-008 | 🟠 MAJOR | Option A — make-plan normalizes; migrate preserves | Delegated | Applied (RD-10) |
| PF-009 | 🟠 MAJOR | Option A — extend shared batch + FR-7 guards | Delegated | Applied (RD-10) |
| PF-010 | 🟠 MAJOR | Option A — precedence + unclustered + shortlist + in-flight | Delegated | Applied (RD-10) |
| PF-011 | 🟠 MAJOR | Option A — add ACs + token rule + commit trailer | Delegated | Applied (RD-10) |
| PF-012 | 🟠 MAJOR | Option A — add `Wiring (M)` | Delegated | Applied (RD-10) |
| PF-013 | 🟡 MINOR | Option A — explicit-create exemption | Delegated | Applied (RD-10) |
| PF-014 | 🟡 MINOR | Option A — external marker | Delegated | Applied (RD-10) |
| PF-015 | 🟡 MINOR | Option A — `issue ref` form in PR line | Delegated | Applied (RD-10) |

**Pass state:** ✅ **PASSED WITH NOTES.** All 15 findings are resolved; the RD-10 text carries the fixes; `npm run verify` passed. Downstream RD-07/RD-09/shared-skill/test revisions are recorded in the RD's `Wiring (M)` and remain implementation work.

---

## Previous decisions and accepted risks

| Item | Decision | Treatment |
|---|---|---|
| AR #113 — ready `Closes #n` line for the PR | User adopted the line (challenger had diverged) | Not reopened. The auto-close consequence is a recorded decision; the cross-repository reference edge remains PF-015. |
| AR #105 — one mode per tracking parent | User accepted the task-list fallback | PF-002 implements it with unlink; the invariant is kept, not reopened. |
| AR #103 — `make-plan --issues` and the parent included | User accepted | PF-004/PF-008 define the parent's role and the hand-off order; the "parent included" decision is kept. |
| Complexity Escalation Gate | No material new layer/service/harness is required | The adapter/command extensions reuse the existing `codeops_repo.py`; the shared protocols remain the two existing documents. No escalation. |

---

## Issue capture

`python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_config.py" read --root .` found no `repo` section. Repo integration is off: the one-line hint was shown once at the start of the audit, no candidate sections were written, and no `codeops_repo.py` call was made. No issue candidates exist for this run.

## Independence and same-agent bias

- The RD was authored in commit `77b2cef` (not this session); no same-session warning applies.
- Five fresh-context auditor dispatches and one independent challenger ran with the complete dynamic packet. The named `preflight-auditor` and `design-challenger` roles were not offered in this session, so generic subagents were used; this is a reported fallback.
- Model and effort were uniform across the lead and the auditors (`uniform-effort`). Fresh context reduces, but does not eliminate, shared model-prior bias.
- The challenger diverged on PF-003, adding Option D; the lead adopted it. The challenger converged on the remaining MAJOR findings.

## Roadmap sync

PASSED WITH NOTES → RD-10 advanced to `RD Preflighted` (🔎) in `plans/00-roadmap.md` with `Last Updated: 2026-12-02`. The progress fraction is unchanged (9/12) because progress counts only `Done` RD rows. No other roadmap cell was changed.

## Next actions (owner)

| Action | Owner |
|---|---|
| Schedule the RD-07/RD-09 read extensions and the shared-skill/test updates recorded in the RD's `Wiring (M)` before implementing RD-10 | CodeOps (next plan) |
| Push the local commit if repository policy requires it | User |
| Plan RD-10 with make-plan; the full process, coverage hunt, and preflight apply | CodeOps |
