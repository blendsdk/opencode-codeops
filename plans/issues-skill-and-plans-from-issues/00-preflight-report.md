# Preflight Report: issues-skill-and-plans-from-issues — Iteration 1

> **Status**: ✅ PASSED — all 25 findings resolved (5 MAJOR, 17 MINOR, 3 OBSERVATION); fixes applied and re-checked
> **Iteration**: 2 (bounded fix verification after the full scan)
> **Artifact**: implementation plan at `plans/issues-skill-and-plans-from-issues/` (11 documents)
> **Audit target**: `plans/issues-skill-and-plans-from-issues/**`
> **Context documents** (read as evidence, not audited): RD-10, RD-07, RD-08, RD-09, RD-11, `requirements/00-preflight-report-RD-10.md`, `requirements/00-ambiguity-register.md`, `plans/00-roadmap.md`, `AGENTS.md`, `scripts/codeops_repo.py`, `scripts/codeops_plan.py`, `scripts/codeops_plan_migrate.py`, `bin/install-skills.mjs`, `bin/lib/opencode-install.mjs`, `_shared/issue-capture.md`, `_shared/layout-convention.md`, the affected skills, tests, `README.md`, `CHANGELOG.md`, `package.json`, and `codeops/test-map/*`
> **Modification set**: the plan documents, this report, the RD-10 roadmap row, and the recorded context revisions: RD-10 (`Refs`, `--tracking`, the five-column `## Issue closes` ledger) and the two adapter-spec rows in `codeops/file-size-decisions.md`
> **Codebase Grounded**: 30+ files examined, 70 references mapped, 68 verified, 2 live-provider claims marked unverified
> **Independence**: uniform-effort — lead scan plus one fresh-context generic challenger for the critical/major batch; the named `preflight-auditor` and `design-challenger` roles were not offered, so complete dynamic packets were used (fallback reported)
> **Auto-design**: active; root invocation ID `pf-issues-20261202-01`; policy version 1
> **Auto-commit**: `--auto-commit` is not a documented preflight option; this run treats it as the user's authorization to apply the resolved target-local fixes and commit them locally (no push), matching the repository's RD-10 precedent. It grants no scope expansion.
> **Effort**: suggested `high` (not applied; no `--auto-effort`). The plan's `high→high, xhigh→max` is its planning coverage, not this audit.
> **Last Updated**: 2026-12-02

**Same-agent bias note:** the plan was created in an earlier session today, not this one, by the same
model family. Same-agent bias risk is therefore moderate. One independent challenger received the
CRITICAL/MAJOR batch and the late stale-row finding; both verdicts were reconciled before recording
the recommendations.

---

## Codebase Context Summary

**Tech stack:** OpenCode 2 plugin; TypeScript entry; Markdown skills and shared protocols; Python
3.8+ standard-library adapter/tooling; Node `--test`; React/Fluent Discovery (not touched).

**Architecture:** flat CodeOps layout. Skills live in `skills/`, shared protocols in `_shared/`,
Python tooling in `scripts/`, the installer in `bin/`, and tests beside the code. The repository
adapter is `scripts/codeops_repo.py`; the plan parser is `scripts/codeops_plan.py`; legacy-plan
migration is `scripts/codeops_plan_migrate.py`. The current skill is `skills/github-issues/SKILL.md`.

**Key observations verified:**

- `map_issue()` returns number, state, stateReason, title, body, author, authorAssociation,
  `external`, labels, url, and timestamps only (`scripts/codeops_repo.py:1275-1298`). `issue list`
  accepts only `--label`, `--state`, `--page`, and `--full` (`:1789-1808`).
- `issue search` matches the normalized **title** only (`:1810-1826`); the plan's `--search`
  title/body behavior therefore needs its own matcher, not a literal reuse.
- `issue link` only adds a sub-issue (`:2073-2095`); `issue close` overwrites the actual reason on
  an already-closed issue (`:2098-2141`); `detect` returns no default branch (`:1495-1523`).
- The API allowlist has no DELETE, no compare, no `pulls/{n}`, and no pull-list template
  (`:131-165`). `pipeline` subcommands are gated by `require_capture` in the dispatcher
  (`:3147-3153`, `:1263-1271`); the internal `_pipeline_status` (`:2682`) and
  `command_pipeline_status` (`:2764`) are ungated. `_resolve_branch` falls back to the push default
  (`:2425-2466`, `:1066-1079`).
- `parse_implements` returns a tuple of targets (`scripts/codeops_plan.py:91-96`); `TARGET_RE`
  matches RD/T/REQ only (`:28-33`); `PlanStatus` has no warnings field (`:75-89`); `discover_plans`
  is live-only (`:414-418`). `codeops_plan_migrate.py` imports `parse_implements` (`:20-34`),
  `TARGET_ID_RE` is RD/T/REQ-only (`:37-39`), and `_qualify` prefixes any target without `/`
  (`:62-63`).
- `installSkills` writes the marker from currently packaged names and never prunes a removed skill
  (`bin/install-skills.mjs:278-325`); there is no dedicated safe-removal helper — `uninstallSkills`
  uses `rmSync` directly (`:341-374`), and `bin/lib/opencode-install.mjs` exports
  `cleanStaleArtifacts`, `atomicReplace`, and `linkEntry`.
- `scripts/codeops_repo.spec.test.mjs:988` asserts README matches `/github-issues/`. A positive
  `/issues/` replacement also matches the old substring.
- `package.json` ships README, `skills/`, `_shared/`, `references/`, `standards/`, `agents/`,
  `agent-templates/`, `scripts/`, and `bin/`, while excluding `*.spec.test.mjs`. Shipped files
  currently naming `github-issues`: `README.md`, `skills/git-commit/SKILL.md`,
  `skills/roadmap/SKILL.md`, `_shared/reasoning-effort.md`, and `skills/github-issues/SKILL.md`.
- `skills/exec-plan/execution-protocol.md:311-313` says there is no end-of-plan commit in
  `--auto-commit`; `_shared/layout-convention.md` says flat tasks may have a `T-NN` row, while
  `skills/roadmap/SKILL.md:87-93` documents the task lane for nested layout only.
- `references/domains/selection.md` selects compiler/language for grammar/parser work and
  data/migration for serialized or durable format changes; `skills/make-plan/SKILL.md:94` requires
  re-running the lens selection before decomposition. Other plans record a `## Domain lenses`
  section (for example `plans/discovery-ui-redesign/00-index.md:63`).
- `codeops/test-map/policy.json` ignores `plans/**` and `requirements/**`; the current selection of
  `content.guidance` is caused by the modified `codeops/file-size-decisions.md`, not by the plan
  documents. `codeops/file-size-decisions.md` still records `scripts/codeops_repo.py` at 3,091
  lines; the file is 3,284.

**Reference verification:** every file, command, field, and test reference above was checked in the
repository. Live GitHub behavior for native dependency fields and squash-merge PR association is
unverified and marked; `gh --remove-sub-issue` was verified against the installed `gh` 2.103.0.
**Baseline:** `npm run verify` passed (1,495 tests, 0 failures, version 3.1.0); `node
bin/codeops-test.mjs check --strict` passed.

---

## Summary by Dimension

| # | Dimension | Findings | Highest Severity |
|---|-----------|----------|-----------------|
| 1 | Ambiguities | 4 | 🟠 MAJOR |
| 2 | Implicit Assumptions | 0 | — |
| 3 | Logical Contradictions | 3 | 🟠 MAJOR |
| 4 | Completeness Gaps | 1 | 🟡 MINOR |
| 5 | Dependency Issues | 1 | 🟡 MINOR |
| 6 | Feasibility Concerns | 0 | — |
| 7 | Testability | 2 | 🟠 MAJOR |
| 8 | Security Blind Spots | 0 | — |
| 9 | Edge Cases | 2 | 🟡 MINOR |
| 10 | Scope Creep Indicators | 1 | 🟡 MINOR |
| 11 | Ordering & Sequencing | 1 | 🟠 MAJOR |
| 12 | Consistency | 5 | 🟡 MINOR |
| 13 | Codebase Alignment | 5 | 🟡 MINOR |

## Summary by Severity

| Severity | Count | Status |
|----------|-------|--------|
| 🔴 CRITICAL | 0 | — |
| 🟠 MAJOR | 5 | 5 resolved |
| 🟡 MINOR | 17 | 17 resolved |
| 🔵 OBSERVATION | 3 | 3 resolved |

**Verdict:** ✅ **PASSED**. All 25 findings are resolved in the audit target; no critical/major
finding remains. The plan is ready for `exec-plan`.

---

## Delegated authority record

> **Authority**: AI — delegated by `--auto-design`
> **Policy version**: 1
> **Root invocation ID**: `pf-issues-20261202-01`
> **Mode**: strict scope (no `--explore-scope`)
> **Eligibility**: every finding is a technical correction, clarification, or test-oracle correction inside RD-10's confirmed FR-1…FR-17 / AC-1…AC-16 and the plan's recorded AR decisions. None changes product behavior, scope, acceptance criteria, priority, security policy, data ownership, a public compatibility break, or a destructive action. `--tracking` is the mechanism for the already-approved `Tracking issue` line (AR-25); `issue search` stays title-only so RD-09's dedupe is unchanged.
> **Objective**: make the plan executable and codebase-accurate before execution without expanding its scope.
> **Evidence**: the Codebase Context Summary and each finding's codebase evidence.
> **Rejected alternatives**: recorded per finding.
> **Strongest counterargument**: a plan-level audit can overfit to implementation detail and turn a planning document into a code review. The findings that survive are those where the plan's stated behavior contradicts the current code or its own rules (the close proof, the tracking body, the stale-row scan, the rename guard, and the missing make-plan task); the remaining items are precise document corrections, not redesign.
> **Confidence**: High for the document/test corrections; Med for PF-006 until the no-`repo` close-check test exists.
> **Hardening**: one fresh-context generic challenger received the MAJOR batch (PF-001…PF-006); it converged on the selected option for all six and supplied the `status` + `behind_by == 0` containment check and the RD-10 FR-12 citation. The late PF-007 was sent back to the same challenger session; it converged on adding `stale`, with the write-back only on new evidence, stale-last ordering, and a no-evidence no-op. No second challenger spawn was needed.
> **Reopen triggers**: a live provider check shows the native dependency, compare, or PR endpoints behave differently; the user changes an AR decision; the no-`repo` close-check test fails; the `gh` minimum drops below 2.103.0.

---

## Findings

### PF-001: The plan does not record its domain-lens selection or the 4.0.0 compatibility boundary 🟡 MINOR

**Dimension:** 4 — Completeness Gaps
**Location:** `00-index.md` (no `## Domain lenses` section); `00-ambiguity-register.md` (no lens row)
**Codebase Evidence:** `references/domains/selection.md:7,11` selects compiler/language for
grammar/parser work and data/migration for durable format changes; `skills/make-plan/SKILL.md:94`
requires re-running the selection; `plans/discovery-ui-redesign/00-index.md:63` shows the required
section; `scripts/codeops_plan.py:259-261` reports an issue-only plan as missing an `Implements`
target when an older parser reads it.

**The Problem:** the plan changes a reference grammar (`gh:` targets), a durable plan/ledger
format (`## Issue sources`, `## Issue closes`, `Implements`), and the migration path, but it never
records which lenses applied. The missing 4.0.0 compatibility ruling is concrete: a 3.x parser
does not recognize `gh:` targets and reports an issue-only plan as invalid.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Add `## Domain lenses` (compiler/language, data/migration, light distributed/concurrent) and the 4.0.0 compatibility boundary; note it in the register | Matches make-plan's required plan shape; records the mixed-version ruling | One more section |
| B | Add only compiler/language and rely on C3 | Smaller | Leaves data/migration and the 3.x compatibility unstated |
| C | Leave as-is | No edit | The missing plan section and compatibility ruling remain |

**Recommendation:** Option A. The parser and format changes make both lenses evidence-backed, and
the compatibility boundary is a one-paragraph ruling.
**User Decision:** AI — delegated by `--auto-design` (root `pf-issues-20261202-01`; provenance above).
**Confidence:** High.

---

### PF-002: The make-plan Phase 5 `T-NN` row creation is not scheduled 🟠 MAJOR

**Dimension:** 11 — Ordering & Sequencing
**Location:** `99-execution-plan.md` Phase 4 Step 4.2 task 4.2.3; `03-04` §3; `02-current-state.md:41`
**Codebase Evidence:** `skills/make-plan/SKILL.md:496-501` Phase 5 links only an RD row and says a
plan with no RD is linked only when the user names an RD or `DEF-n`; RD-10's `Wiring (M)` lists the
Phase 5 `T-NN` hook under `skills/make-plan/SKILL.md`.

**The Problem:** `03-04` §3 says Phase 5 creates/links the `T-NN` row and `02-current-state.md:41`
lists "T-NN Phase 5" as a make-plan change, but task 4.2.3 does not include it and task 4.2.5 covers
only the roadmap skill/template/stage-hooks/layout-convention. The executor following the checklist
will not implement FR-16/AC-12.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Fold the Phase 5 `T-NN` create/link into task 4.2.3 and name ST-36 as its evidence | Minimal; the task already owns the make-plan files | Task 4.2.3 gets slightly larger |
| B | Add a separate Phase 4 task | Isolates the hook | Changes the 55-task count and success criteria |
| C | Rely on roadmap `update` to infer the row | No make-plan change | FR-16 says make-plan Phase 5 creates/links it |

**Recommendation:** Option A. The task already owns `skills/make-plan/SKILL.md` and
`templates.md`; ST-36 already names the row and its Plan link.
**User Decision:** AI — delegated by `--auto-design` (root `pf-issues-20261202-01`).
**Confidence:** High. **Hardening:** Challenger converged.

---

### PF-003: AC-1's “no old name in shipped files” invariant is not enforced 🟠 MAJOR

**Dimension:** 7 — Testability
**Location:** `03-05` §4; `07-testing-strategy.md` ST-40; `99-execution-plan.md` task 3.1.2
**Codebase Evidence:** `scripts/codeops_repo.spec.test.mjs:988` uses
`assert.match(readme, /github-issues/)`; a positive `/issues/` still matches the substring inside
`github-issues`. Shipped files currently naming the old skill: `README.md:27,417`,
`skills/git-commit/SKILL.md:6`, `skills/roadmap/SKILL.md:8`, `_shared/reasoning-effort.md:115`.
`package.json` ships those files and excludes `*.spec.test.mjs`.

**The Problem:** the plan only updates the README assertion and the skill-description guard. It
does not scan the other shipped files, and the proposed positive `/issues/` assertion cannot fail
when the old name remains. AC-1 can pass while the rename is incomplete.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | One content test scans package-shipped Markdown (excluding `CHANGELOG.md`) for `github-issues`, plus positive assertions for the four renamed files; README assertion becomes negative + positive | Enforces AC-1; one oracle | A scan is broader than per-file checks |
| B | Per-file `doesNotMatch` assertions | Simple | Easy to miss a new file |
| C | Manual acceptance check | No test | AC-1 stays untested |

**Recommendation:** Option A. Scan exactly the shipped surface from `package.json`; do not scan
`.opencode/` or `requirements/`, which are not shipped.
**User Decision:** AI — delegated by `--auto-design` (root `pf-issues-20261202-01`).
**Confidence:** High. **Hardening:** Challenger converged.

---

### PF-004: The tracking-issue payload mixes sub-issue links and a task list 🟠 MAJOR

**Dimension:** 3 — Logical Contradictions
**Location:** `03-02` §Tracking issue payload; `03-02` §Proposed Changes 2; `03-03` Cluster step 5
**Codebase Evidence:** RD-10 FR-12 requires “one parent never mixes both modes”; `03-02:132`
repeats it. The adapter appends the fingerprint last (`scripts/codeops_repo.py:1876-1883`).

**The Problem:** the only “Tracking issue payload” example includes `- [ ] #12` and `- [ ] #15`.
The normal path links members as sub-issues; the task list is only the fallback after a failed or
declined link. A create that uses the example body would produce a mixed parent, violating the core
invariant.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Show two payloads: normal marker-only body and fallback task-list body; state the normal body has no task list | Testable; no copy-paste trap | Slightly longer |
| B | Keep one payload and add a normative sentence | Shorter | The example still contradicts the rule |
| C | Remove the task list from the example | Shortest | The fallback body has no example |

**Recommendation:** Option A. The fix cites RD-10 FR-12 and makes both paths explicit.
**User Decision:** AI — delegated by `--auto-design` (root `pf-issues-20261202-01`).
**Confidence:** High. **Hardening:** Challenger converged.

---

### PF-005: The close-proof containment direction and field are undefined 🟠 MAJOR

**Dimension:** 1 — Ambiguities
**Location:** `03-01` §4; `07-testing-strategy.md` ST-10/ST-11
**Codebase Evidence:** the adapter has no compare endpoint today (`scripts/codeops_repo.py:131-165`);
the plan adds `GET /repo/compare/{base}...{head}`. GitHub compare returns `status`, `ahead_by`, and
`behind_by`; the direction changes the meaning. ST-10/ST-11 only assert true/false.

**The Problem:** “proves commit containment with the compare endpoint” does not say which compare
direction or which field proves containment. A reversed implementation can pass the happy-path
oracle and falsely mark a feature-branch commit as contained on an irreversible close path.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Pin `GET /compare/{commit}...{defaultBranch}`; contained only when `status` is `ahead` or `identical` and `behind_by == 0`; add a false direct-push case | Correct and testable; fails closed | Two fields to check |
| B | Rely on `pr.merged` only | Simpler | A direct push has no PR |
| C | Use the commits API or local `git merge-base` | Exact locally | New tool path; the plan already adds compare |

**Recommendation:** Option A. It matches the challenger's correction and covers squash, rebase,
and direct pushes.
**User Decision:** AI — delegated by `--auto-design` (root `pf-issues-20261202-01`).
**Confidence:** High. **Hardening:** Challenger converged.

---

### PF-006: close-check reuses a gated command and the push-default branch fallback 🟡 MINOR

**Dimension:** 5 — Dependency Issues
**Location:** `03-01` §Integration Points; `03-03` §Error Handling; `07` ST-9
**Codebase Evidence:** `run_command` gates every `pipeline` subcommand with `require_capture`
(`scripts/codeops_repo.py:3147-3153`), which exits 3 when `repo.enabled` is not true
(`:1263-1271`). `_pipeline_status` (`:2682`) and `command_pipeline_status` (`:2764`) are ungated;
`_resolve_branch` falls back to `_push_default_branch` (`:2425-2466`, `:1066-1079`).

**The Problem:** the plan says “the existing `pipeline status` aggregation is reused.” If the
implementation calls the command, pending closes exit 3 without the `repo` section, contradicting
FR-4 and the plan's own error table. The branch fallback also uses the push default rather than the
issue repository's default. No test covers the no-`repo` path.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Call the internal `_pipeline_status` (or an ungated helper), add an issue-default-branch override, and add a no-`repo` ST-9 case | Keeps the explicit-request model; fails closed on an unknown default | One helper extension |
| B | Require `repo.enabled` for pending closes | Simpler | Contradicts FR-4 |
| C | Duplicate the check logic | Independent | A second check path the plan wants to avoid |

**Recommendation:** Option A. The gate is only in the dispatcher; the aggregation is already
ungated, so this is an underspecification plus a missing test.
**User Decision:** AI — delegated by `--auto-design` (root `pf-issues-20261202-01`).
**Confidence:** Med — the no-`repo` test is future work. **Hardening:** Challenger converged (Med).

---

### PF-007: `stale` ledger rows are never rescanned, so the recovery transition is unreachable 🟠 MAJOR

**Dimension:** 3 — Logical Contradictions
**Location:** `03-02` §Ledger and transitions; `03-03` §Pending Closes steps 1 and 5
**Codebase Evidence:** `03-02` defines `stale` → `awaiting merge` when “new evidence: a new
PR/commit association appears”; `03-03` step 1 scans only `awaiting merge` or `blocked`, and step 5
only says a second run does not re-propose `declined`/`closed`.

**The Problem:** the only reader that can discover new evidence never reads `stale`, so the
documented recovery transition cannot fire. A stale issue stays open forever unless a user edits the
ledger by hand. Rescanning alone is not enough: the scanner must rewrite the ledger to
`awaiting merge` when close-check finds a new non-null PR/commit association, and leave it `stale`
when no evidence appears.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Add `stale` to the scan set; rewrite to `awaiting merge` only on a new non-null association; process active states first; test both the transition and the no-evidence no-op | Makes the state machine coherent and bounded | A stale row may still consume a check |
| B | Make `stale` terminal and remove the transition | Consistent | Loses recovery from a later PR |
| C | Add a separate recovery command | Isolates recovery | A second command and consent surface |

**Recommendation:** Option A. Process `awaiting merge` and `blocked` before `stale` so a permanently
stale row cannot starve an active one; the 25-check cap applies across the run.
**User Decision:** AI — delegated by `--auto-design` (root `pf-issues-20261202-01`).
**Confidence:** High. **Hardening:** Late finding sent to the same challenger session; converged on A
with the write-back, stale-last ordering, and no-evidence no-op refinements.

---

### PF-008: The plan calls the skill “five modes” in one place and “six modes” in another 🟡 MINOR

**Dimension:** 12 — Consistency
**Location:** `03-03` §Proposed Changes; `03-05` §3; `07` ST-21
**Codebase Evidence:** the plan's own table has five rows when overview/triage and close/reopen are
grouped; `03-05` and ST-21 say six.

**The Problem:** the canonical mode count is ambiguous, so the content test “names all six modes”
has no stable list.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Name six modes and split the table (overview and triage separate; close/reopen one row) | Consistent with ST-21/03-05 | A longer table |
| B | Call it five modes and update ST-21/03-05 | Smaller | The description names six |
| C | Leave | No edit | The inconsistency remains |

**Recommendation:** Option A. The six names are already in the skill description.
**User Decision:** AI — delegated by `--auto-design` (root `pf-issues-20261202-01`).
**Confidence:** High.

---

### PF-009: The `--issues` and `Refs:` examples conflict with the stated grammar 🟡 MINOR

**Dimension:** 12 — Consistency
**Location:** `07` ST-34 and ST-35; `03-04` §3; RD-10 AC-16
**Codebase Evidence:** RD-10 FR-13 and `03-04` §3 say `--issues` takes one comma-separated list
with no spaces; ST-34 used `gh:12, gh:15`; ST-35 used `Refs:#12` while the plan's commit example
uses `Refs: #12`.

**The Problem:** a test input that violates the grammar makes the expected behavior ambiguous; the
missing space in `Refs:` is a different literal from the example.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Fix the examples to `gh:12,gh:15` and `Refs: #12`; keep the no-spaces grammar | One grammar; test matches | None |
| B | Allow optional spaces after commas | More forgiving | Changes the approved grammar |
| C | Leave | No edit | The oracle is ambiguous |

**Recommendation:** Option A.
**User Decision:** AI — delegated by `--auto-design` (root `pf-issues-20261202-01`).
**Confidence:** High.

---

### PF-010: The ledger timing rule contradicts `--auto-commit` and `--no-commit` 🟡 MINOR

**Dimension:** 3 — Logical Contradictions
**Location:** `03-02` §Close ledger; `03-04` §exec-plan; `99` task 5.2.3; ST-37
**Codebase Evidence:** `skills/exec-plan/execution-protocol.md:311-313` says all task commits are
done in `--auto-commit` and there is no end-of-plan commit; `--no-commit` has no commit at all.

**The Problem:** “write `awaiting merge` before the end-of-plan commit” is inapplicable in
`--auto-commit` and `--no-commit`. The intent (the ledger is never lost) is still satisfiable, but
the plan must name the commit that carries it.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Write before the plan-end batch; the end commit (when present), the auto-commit follow-up, or the user's later commit in no-commit carries it | Covers all modes | Wording is longer |
| B | Create an end-of-plan commit in auto-commit | One rule | Contradicts the exec-plan protocol |
| C | Leave | No edit | The contradiction remains |

**Recommendation:** Option A.
**User Decision:** AI — delegated by `--auto-design` (root `pf-issues-20261202-01`).
**Confidence:** High.

---

### PF-011: The roadmap example uses a code span instead of a Markdown link 🟡 MINOR

**Dimension:** 12 — Consistency
**Location:** `03-04` §Roadmap row
**Codebase Evidence:** the roadmap template's Plan column is a Markdown link; the migration's
`MARKDOWN_LINK_RE` (`scripts/codeops_plan_migrate.py:41`) matches only `[text](path)`.

**The Problem:** the example `| ... | `cache-ttl/00-index.md` | ...` is not a link; a copied row
would not be matched by the roadmap parser.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Use `[cache-ttl](cache-ttl/00-index.md)` | Matches the template and the parser | None |
| B | Keep the code span and change the parser | Not desired | Violates the template |
| C | Remove the example | No copy-paste trap | Loses the illustration |

**Recommendation:** Option A.
**User Decision:** AI — delegated by `--auto-design` (root `pf-issues-20261202-01`).
**Confidence:** High.

---

### PF-012: The plan promises `issue search` title/body parity, but the command is title-only 🟡 MINOR

**Dimension:** 13 — Codebase Alignment
**Location:** `03-01` §1; AR-4; `03-03` §Overview; `07` ST-3
**Codebase Evidence:** `command_issue_search` matches `item.get("title")` only
(`scripts/codeops_repo.py:1810-1826`).

**The Problem:** “the same normalized title/body matching as `issue search`” is false. Either the
old command changes (affecting RD-09's near-title dedupe) or the overview uses its own title/body
matcher; the plan schedules neither.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | `--search` uses `normalize_title` over title and body; `issue search` stays title-only; test both | Honors AR-4 without changing RD-09 | Two matchers |
| B | Extend `issue search` to bodies too | One matcher | Changes RD-09 near-title behavior |
| C | Narrow `--search` to titles | Smallest | Contradicts AR-4 |

**Recommendation:** Option A. AR-4 requires title/body for the overview filter; keeping
`issue search` title-only preserves the established dedupe behavior.
**User Decision:** AI — delegated by `--auto-design` (root `pf-issues-20261202-01`).
**Confidence:** High.

---

### PF-013: Current-state contains three stale assumptions 🟡 MINOR

**Dimension:** 13 — Codebase Alignment
**Location:** `02-current-state` §Code Analysis, §File-size verdicts, §External Dependencies
**Codebase Evidence:** `_shared/layout-convention.md` says flat tasks may have a `T-NN` row
(gained in 3.2.0); `scripts/codeops_repo.py:131-165` has no `pulls/{n}` or compare template; the
registry row records 3,091 lines while the file is 3,284.

**The Problem:** the plan says the task lane is nested-only, that PR APIs are already allowlisted,
and that the registry row is current. The first two mislead the executor; the third is a stale
measure.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Correct all three statements; keep the keep-whole verdict | Accurate; no split | None |
| B | Leave the verdict and fix only the APIs | Smaller | The nested-only claim remains |
| C | Split the adapter | Not authorized | Contradicts AR-21 |

**Recommendation:** Option A.
**User Decision:** AI — delegated by `--auto-design` (root `pf-issues-20261202-01`).
**Confidence:** High.

---

### PF-014: The installer plan cites a safe-removal helper that does not exist 🟡 MINOR

**Dimension:** 13 — Codebase Alignment
**Location:** `03-05` §Installer flow
**Codebase Evidence:** `bin/lib/opencode-install.mjs` exports `cleanStaleArtifacts`,
`atomicReplace`, and `linkEntry`; `uninstallSkills` uses `rmSync` directly
(`bin/install-skills.mjs:341-374`). There is no dedicated safe-removal helper.

**The Problem:** the executor will look for a helper that does not exist. The symlink-containment
requirement is real, but the mechanism must be named.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Reuse the `uninstallSkills` `rmSync` pattern, guard with `entryExists`/`isSymlink`, add a small shared helper only if needed | Honest; contained | A small helper may be added |
| B | Add a new safe-removal helper unconditionally | Explicit | Extra surface |
| C | Use `atomicReplace` | Existing | It replaces, not removes |

**Recommendation:** Option A.
**User Decision:** AI — delegated by `--auto-design` (root `pf-issues-20261202-01`).
**Confidence:** High.

---

### PF-015: `feature/gh:12` has no defined behavior 🟡 MINOR

**Dimension:** 1 — Ambiguities
**Location:** `03-04` §2; `07` ST-33
**Codebase Evidence:** `TARGET_RE` has an optional feature prefix
(`scripts/codeops_plan.py:29-33`); `_qualify` prefixes any target without `/`
(`scripts/codeops_plan_migrate.py:62-63`). A feature-prefixed `gh:` form could therefore match and
be written unchanged.

**The Problem:** the plan says “`feature/gh:12` rejection” but does not say whether the parser
must not match it, `_qualify` must strip the prefix, or migration must reject it. A test named
“rejection” could assert three different behaviors.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Define it invalid; the issue alternative is outside the feature-prefix group; the fixture asserts it is never written | One rule; testable | None |
| B | Canonicalize it to `gh:12` | Forgiving | A feature prefix is not meaningful for an issue |
| C | Leave | No edit | Ambiguous |

**Recommendation:** Option A.
**User Decision:** AI — delegated by `--auto-design` (root `pf-issues-20261202-01`).
**Confidence:** High.

---

### PF-016: `--tracking` is a new interface not declared in RD-10 or the plan's wiring 🟡 MINOR

**Dimension:** 1 — Ambiguities
**Location:** `00-index` usage; `03-04` §3; `01-requirements`; RD-10 FR-13/Wiring
**Codebase Evidence:** RD-10 FR-13 originally said “the parent included when there is one” while
FR-12 excludes the parent from the member set; the plan's examples add `--tracking gh:10` but the
Wiring row did not name it.

**The Problem:** the parent hand-off mechanism is ambiguous and the RD's Wiring does not list the
new flag, so the plan's claim that the Wiring surfaces are updated together is incomplete.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Document `--tracking <ref>`; `--issues` is members-only; update RD-10 FR-13 and Wiring | One clear contract | A small RD revision |
| B | Accept the parent in `--issues` and move it to the Tracking line | No new flag | The member list would be misleading |
| C | Infer the parent from a body marker | No CLI change | Fragile |

**Recommendation:** Option A. The plan already uses `--tracking` in its examples; the fix records
it in the owning requirements.
**User Decision:** AI — delegated by `--auto-design` (root `pf-issues-20261202-01`).
**Confidence:** High.

---

### PF-017: Adding `PlanStatus.warnings` has no stated contract for `parse_implements` 🟡 MINOR

**Dimension:** 5 — Dependency Issues
**Location:** `03-04` §1; `03-04` §Parser types
**Codebase Evidence:** `parse_implements` returns `tuple[str, ...]`
(`scripts/codeops_plan.py:91-96`); `codeops_plan_migrate.py` imports it (`:20-34`). A signature
change would break the migration.

**The Problem:** the plan says a non-canonical `#n` produces a warning but does not say where the
warning is computed. If `parse_implements` changes shape, the migration import breaks.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Keep `parse_implements` pure; compute warnings in `inspect_plan`/a small helper | No migration break | One extra pass |
| B | Return `(targets, warnings)` and update the migration | One return | A signature change |
| C | Warn only in make-plan | No parser change | The parser's own warning is lost |

**Recommendation:** Option A.
**User Decision:** AI — delegated by `--auto-design` (root `pf-issues-20261202-01`).
**Confidence:** High.

---

### PF-018: The T-NN row-to-plan link key is not defined for the stage hooks 🟡 MINOR

**Dimension:** 1 — Ambiguities
**Location:** `03-04` §5; `skills/roadmap/stage-hooks.md`; `07` ST-36
**Codebase Evidence:** make-plan Phase 5 links an RD row from the `Implements` line
(`skills/make-plan/SKILL.md:496-501`); an issue plan's `Implements` is `gh:12`, not the `T-NN` id.

**The Problem:** a T-NN full-plan row needs a deterministic link to its plan. The plan says the
stage hooks match the row but does not name the key.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Match the row by its Plan-column Markdown link; make-plan Phase 5 writes it | Uses the existing Roadmap link; deterministic | Requires the Plan link |
| B | Write a `> **Roadmap**: T-NN` line into the plan | Explicit | A new plan field |
| C | Match by the gh refs in the title | No new field | Ambiguous with mixed plans |

**Recommendation:** Option A.
**User Decision:** AI — delegated by `--auto-design` (root `pf-issues-20261202-01`).
**Confidence:** High.

---

### PF-019: The plan edited RD-10 outside its declared modification set 🟡 MINOR

**Dimension:** 10 — Scope Creep Indicators
**Location:** `00-ambiguity-register` §Planning scope baseline; the working-tree RD-10 diff
**Codebase Evidence:** the register's modification set named the plan documents plus implementation
changes; RD-10 is listed as a context artifact. The working tree changes RD-10's FR-13, FR-17,
Wiring, ledger example, and AC-9/AC-16 for AR-30/AR-25.

**The Problem:** the recorded scope and the actual changes disagree. The changes themselves are
authorized by AR-30/AR-25, but the audit trail is wrong.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Record the RD-10 revisions in the modification set and finish the alignment (ledger columns, `--tracking`) | Honest; consistent | A context revision |
| B | Revert RD-10 and keep the decisions only in the plan | Narrower | The owning requirements would contradict the plan |
| C | Leave | No edit | The scope record stays inaccurate |

**Recommendation:** Option A.
**User Decision:** AI — delegated by `--auto-design` (root `pf-issues-20261202-01`), grounded in the
user's AR-25/AR-30 decisions.
**Confidence:** High.

---

### PF-020: The pending-close archive scan and batch cap are underspecified 🟡 MINOR

**Dimension:** 9 — Edge Cases
**Location:** `03-03` §Pending Closes step 1; `02-current-state` §Risks
**Codebase Evidence:** `_shared/layout-convention.md` archives are `plans/_archive/<set>/` and
`codeops/_archive/<f>/`; a ledger can sit two levels deeper. The risk table names a “close-check
batch cap” that no step defines.

**The Problem:** “scan `plans/_archive/` and `codeops/_archive/*`” does not name the actual ledger
depth, and an unbounded ledger can trigger many API calls.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Scan recursively and cap `close-check` at 25 per run; leave the remainder unchanged | Bounded and testable | A fixed cap |
| B | Scan only live plans | Cheap | Archived rows never close |
| C | No cap | Simple | Unbounded cost |

**Recommendation:** Option A.
**User Decision:** AI — delegated by `--auto-design` (root `pf-issues-20261202-01`).
**Confidence:** High.

---

### PF-021: The test-plan inputs and map registration are inaccurate 🟡 MINOR

**Dimension:** 7 — Testability
**Location:** `07` ST-5 and §Test Slices; `99` task 6.1.1
**Codebase Evidence:** `command_issue_list` caps at 200 without `--full` and 1,000 with `--full`
(`scripts/codeops_repo.py:1789-1808`); 450 issues cannot produce 1,000 items. `scripts.json` and
`bin.json` test groups use globs (`scripts/**/*.test.mjs`, `bin/**/*.test.mjs`); only
`content.json` lists tests explicitly.

**The Problem:** ST-5's 450/1,000 expectation is impossible, and Phase 6 asks for three map-file
registrations where only one is needed.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Use 1,050 issues for the 1,000 cap and a 450-issue non-truncated case; register only the new content tests in `content.json` | Correct and smaller | None |
| B | Keep 450 and assert the cap constant only | Simpler | The truncation path is untested |
| C | Leave | No edit | A failing/inaccurate oracle |

**Recommendation:** Option A.
**User Decision:** AI — delegated by `--auto-design` (root `pf-issues-20261202-01`).
**Confidence:** High.

---

### PF-022: The “plan-only” task-verify evidence is inaccurate 🔵 OBSERVATION

**Dimension:** 13 — Codebase Alignment
**Location:** `99-execution-plan.md` §Task verify evidence
**Codebase Evidence:** `codeops/test-map/policy.json` ignores `plans/**`; the current
`content.guidance` selection is caused by `codeops/file-size-decisions.md`.

**The Problem:** the evidence says “plan-only”; the change also included the registry, and a
plans-only change would select no groups.

**Options:** A correct the wording; B remove the evidence; C leave.
**Recommendation:** Option A.
**User Decision:** AI — delegated by `--auto-design`.
**Confidence:** High.

---

### PF-023: Already-closed `changed:false` is undefined when a new comment is posted 🔵 OBSERVATION

**Dimension:** 9 — Edge Cases
**Location:** `03-01` §5; `command_issue_close` contract; ST-14
**Codebase Evidence:** the current already-closed path returns the `_ensure_comment` result as
`changed` (`scripts/codeops_repo.py:2098-2141`); a new comment can make it true.

**The Problem:** the plan says `changed:false` but a comment is still a mutation. The contract must
say whether `changed` means issue state or any mutation.

**Options:** A define `changed` as issue-state change and report a comment separately; B return
true for a new comment; C never comment on an already-closed issue.
**Recommendation:** Option A.
**User Decision:** AI — delegated by `--auto-design`.
**Confidence:** High.

---

### PF-024: The baseline calls `issues` an “existing skill” 🔵 OBSERVATION

**Dimension:** 12 — Consistency
**Location:** `00-index` §Minimum-Sufficient Baseline
**Codebase Evidence:** `skills/issues/` does not exist; the current skill is `skills/github-issues/`.

**The Problem:** the sentence says the plan extends “the existing skills (`issues`, …)” while
`issues` is new.

**Options:** A say “the new `issues` skill and the existing …”; B leave.
**Recommendation:** Option A.
**User Decision:** AI — delegated by `--auto-design`.
**Confidence:** High.

---

### PF-025: The dashboard's “marker is the only exclusion mechanism” sentence becomes false 🟡 MINOR

**Dimension:** 12 — Consistency
**Location:** `_shared/issue-capture.md:276-283`; `03-02` §1; `03-02` §Dashboard tracking section
**Codebase Evidence:** the current protocol says the security marker is the only exclusion
mechanism; the plan adds a second marker for tracking issues.

**The Problem:** after the change, the protocol sentence is false unless it is scoped to security
exclusion. The plan's task 2.2.1 says “dashboard exclusion” but does not name the sentence.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Scope the sentence to security exclusion and state the tracking marker's separate kind-table exclusion | Accurate | One sentence |
| B | Leave the sentence | No edit | A contradictory protocol |
| C | Remove all markers | No | Breaks the identity |

**Recommendation:** Option A.
**User Decision:** AI — delegated by `--auto-design` (root `pf-issues-20261202-01`).
**Confidence:** High.

---

## Considered and dismissed

| Item | Reason |
|------|--------|
| `doctor` capability check for `--remove-sub-issue` | The scheduled REST DELETE fallback is the real mitigation; the plan's error table covers it. A `doctor` probe is optional and not needed for correctness. |
| `issue search` title-only itself as a repository defect | AR-4 requires the overview filter, not a change to the RD-09 near-title path. The plan now reuses `normalize_title` for `--search` and leaves `issue search` unchanged. |
| `T-NN` per-feature numbering and flat sequence | AR-27/PF-006 decisions; not re-litigated. |
| File-size split of `scripts/codeops_repo.py` | AR-21 keep-whole is accepted; the plan now records that the registry count (3,091) is the verdict-date measure while the file is 3,284. Growth stays tracked at phase end. |
| `--auto-commit` as a preflight option | Not a documented option; treated as local fix/commit authorization, not scope. |
| Live GitHub behavior: native dependency fields, multi-parent sub-issues, squash-merge PR association | Unverified against the live provider; marked in the context and the tests use fake fixtures. |
| 4.0.0 version bump | Owned by `scripts/release.mjs`; never hand-edited. |
| Roadmap `Progress` count | RD-10 is not `Done`; the count is unchanged. |

---

## Resolution log (iteration 2)

| PF | Decision | Fix applied | Verified |
|----|----------|-------------|----------|
| PF-001 | A | `00-index` §Domain lenses and compatibility boundary; register note | Section present; lens evidence cited |
| PF-002 | A | Task 4.2.3 now includes `--tracking` and the Phase 5 T-NN hook; ST-36 evidence | Task and ST-36 agree |
| PF-003 | A | `03-05` and ST-40 require a shipped-reference scan and a negative README assertion; task 3.1.1/3.1.2 updated | Scan surface matches `package.json` |
| PF-004 | A | `03-02` shows normal and fallback payloads; normal body has no task list | RD-10 FR-12 cited |
| PF-005 | A | `03-01` pins `compare/{commit}...{defaultBranch}` + `status`/`behind_by`; ST-11 has a negative case | ST-10/ST-11 consistent |
| PF-006 | A | `03-01` uses the internal `_pipeline_status` and the issue default branch; ST-9 covers no-`repo` | Error table and ST-9 agree |
| PF-007 | A | `03-02`/`03-03` add `stale` to the scan set, rewrite to `awaiting merge` only on a new non-null association, and process stale after active states; ST-29/ST-38 test the transition and the no-op | Transition reachable; no-evidence no-op |
| PF-008 | A | `03-03` lists six modes with six rows | ST-21/03-05 agree |
| PF-009 | A | ST-34 no spaces; ST-35 `Refs: #12`; RD-10 AC-16 no spaces | Grammar and examples agree |
| PF-010 | A | `03-02`/`03-04`/`99`/ST-37 cover ask, auto-commit, and no-commit | Exec-plan protocol cited |
| PF-011 | A | Roadmap example uses a Markdown link | Matches the template/parser |
| PF-012 | A | `03-01`/`03-03` use `normalize_title` over title/body; `issue search` stays title-only; AR-4 updated | Code evidence cited |
| PF-013 | A | `02-current-state` and `03-04` corrections; registry count clarified | Current code cited |
| PF-014 | A | `03-05` names the `uninstallSkills` `rmSync` pattern; no phantom helper | Installer code cited |
| PF-015 | A | `03-04` defines `feature/gh:12` invalid; ST-33 covers it | Grammar rule explicit |
| PF-016 | A | `--tracking` recorded in `01-requirements`, RD-10 FR-13/Wiring, examples | One contract |
| PF-017 | A | `03-04` keeps `parse_implements` pure; warnings in `inspect_plan` | Migration import unchanged |
| PF-018 | A | `03-04`/ST-36 match the T-NN row by the Plan link | Deterministic |
| PF-019 | A | Register modification set records the RD-10 revisions; RD-10 ledger/Wiring aligned | Scope trail accurate |
| PF-020 | A | `03-03`/`03-04` scan archives recursively; 25-check cap | ST-29/test data |
| PF-021 | A | ST-5 uses 1,050 issues plus a 450 non-truncated case; task 6.1.1 registers only `content.json` | Map globs cited |
| PF-022 | A | Task-verify evidence names the plan-plus-registry change | Policy ignore cited |
| PF-023 | A | Already-closed contract separates issue-state change from a new comment | ST-14 |
| PF-024 | A | Baseline says “the new `issues` skill and the existing …” | No phantom skill |
| PF-025 | A | `03-02` scopes the “only exclusion mechanism” sentence | Protocol sentence covered |

**Fix verification:** every PF is reflected in the plan text; the changed sections were re-read
against the 13 dimensions. No new contradiction, missing dependency, or untestable criterion was
introduced. The full suite was already green before the edits (1,495 tests); the edits are
documentation-only and do not change executable code. After the edits,
`node bin/codeops-test.mjs check --strict` passes and
`node bin/codeops-test.mjs run --gate task --baseline HEAD` passes (`content.guidance`); the plan's
`Task verify` gate covers the implementation phases.

---

## Roadmap

`plans/00-roadmap.md` row `RD-10` advances from `Plan Created` (📋) to **`Plan Preflighted`** (🔬) on
2026-12-02. The plan's `00-index.md` status is set to `Plan Preflighted`.

---

## Issue candidates

None. Repository integration is off in this repository (no `repo` section in
`codeops/codeops.json`), so this audit writes no candidate section and makes no adapter call. No
finding was Deferred as a repository defect with `file:line` evidence outside the audit target.

> Repo integration is off — run setup-repo to enable issue capture and CI watching.
