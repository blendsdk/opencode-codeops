## Preflight Report: issue-12

> **Status**: ✅ PREFLIGHT PASSED — all 5 findings resolved
> **Iteration**: 1 (first scan; plan-document fixes applied and checked)
> **Artifact**: implementation plan at `plans/issue-12/` (audit target: the whole plan folder)
> **Context documents** (read, not modified): `skills/deliver/SKILL.md`, `scripts/codeops_deliver_workspace.py`, `scripts/codeops_deliver_workspace_restore.spec.test.mjs`, `scripts/codeops_deliver.py`, `scripts/deliver-skill-entry-content.spec.test.mjs`, `scripts/deliver-skill-finish-content.spec.test.mjs`, `scripts/deliver-skill-content.impl.test.mjs`, `codeops/test-map/content.json`, `.gitignore`, `bin/install-skills.mjs`, `CHANGELOG.md`, `plans/00-roadmap.md`, `AGENTS.md`
> **Codebase Grounded**: 13 source/doc files examined; helper parser, workspace fields, restore tests, and content-test hooks verified
> **Independence**: fresh subagent audit (general-subagent fallback; preflight-auditor not offered); same model family; uniform-effort
> Effort: high→unavailable (fail-open)
> **Mode**: deliver + auto-design active (eligible in-scope plan-document fixes authorized; no scope expansion) · scope: strict
> **Plan digest**: 46877bb7543a838f4827ea1b04250f2e0e7631f5ac0046ec675377b2ab5aee1a
> **Last Updated**: 2026-12-21

### Codebase Context Summary

**Tech Stack:** Node 24 ESM (`.mjs`), `node:test`; Python stdlib helpers; Markdown skills and shared protocols.
**Architecture:** `skills/deliver/SKILL.md` owns deliver entry, workspace, execution, and finish rules. Section 4 states the workspace restore contract; section 10 owns finish ordering (follow-ups, PR, report, status, outcome). `scripts/codeops_deliver_workspace.py` computes `restoreOriginal`/`originalBranch` in `check` and implements `restore --root . --branch BRANCH`. Content suites read the skill Markdown directly; `content.guidance` already runs the entry, finish, and impl suites.
**Key Files Examined:** all seven plan documents; `skills/deliver/SKILL.md:120-185,345-382`; `scripts/codeops_deliver_workspace.py:328-382,402-404`; `scripts/codeops_deliver.py:49-99`; `scripts/deliver-skill-entry-content.spec.test.mjs:103-118`; `scripts/deliver-skill-finish-content.spec.test.mjs:45-116`; `scripts/deliver-skill-content.impl.test.mjs:1-89`; `codeops/test-map/content.json:7-66`; `.gitignore:19-21`; `bin/install-skills.mjs`; `CHANGELOG.md:1-18`; `plans/00-roadmap.md:1-61`.
**Domain Lenses:** Behavioral and Integration points selected in the register; code/content test change only, no web/compiler/finance/data-migration surface.

### Summary by Dimension

| # | Dimension | Findings | Highest Severity |
|---|-----------|----------|-----------------|
| 1 | Ambiguities | 0 | — |
| 2 | Implicit Assumptions | 0 | — |
| 3 | Logical Contradictions | 1 (PF-002) | 🟡 |
| 4 | Completeness Gaps | 1 (PF-003) | 🟡 |
| 5 | Dependency Issues | 2 (PF-001, PF-004) | 🟠 |
| 6 | Feasibility Concerns | 0 | — |
| 7 | Testability | 1 (PF-003) | 🟡 |
| 8 | Security Blind Spots | 0 | — |
| 9 | Edge Cases | 1 (PF-002) | 🟡 |
| 10 | Scope Creep Indicators | 1 (PF-005) | 🟡 |
| 11 | Ordering & Sequencing | 0 | — |
| 12 | Consistency | 2 (PF-002, PF-004) | 🟡 |
| 13 | Codebase Alignment | 2 (PF-001, PF-004) | 🟠 |

### Summary by Severity

| Severity | Count | Status |
|----------|-------|--------|
| CRITICAL | 0 | — |
| MAJOR | 1 | PF-001 resolved |
| MINOR | 4 | PF-002..PF-005 resolved |
| OBSERVATION | 0 | — |

---

### PF-001: Restore command omitted required `--root` argument 🟠 MAJOR

**Dimension:** Codebase Alignment / Dependency Issues
**Location:** `plans/issue-12/03-01-deliver-finish-restore.md:43`; `01-requirements.md`; `00-ambiguity-register.md:63`; `07-testing-strategy.md`
**Codebase Evidence:** `scripts/codeops_deliver_workspace.py:402-404` requires both `--root` and `--branch`; `skills/deliver/SKILL.md:168` currently omits `--root .`; `deliver-skill-entry-content.spec.test.mjs:117` pins the old wording.
**The Problem:** Following the proposed command literally fails argparse, so restore never runs; the existing §4 command has the same defect.
**Options:** Add `--root .` to both §4 and §10 commands, align R1/AR-2/ST-74, and update the entry spec assertion (only viable); omit `--root` (broken).
**Recommendation:** Correct both skill commands and the assertions.
**Resolution:** Fixed — plan now specifies `codeops_deliver_workspace.py restore --root . --branch <originalBranch>` in §4 and §10, updates R1/AR-2/ST-74, and adds the entry spec assertion update to tasks and testing strategy. Authority: AI — delegated by --auto-design; Eligibility: plan-document correction within confirmed issue scope; Confidence: High.

---

### PF-002: Wording skipped restore when follow-up/PR ends `stopped` 🟡 MINOR

**Dimension:** Edge Cases / Consistency
**Location:** `plans/issue-12/03-01-deliver-finish-restore.md:40`; `01-requirements.md`; `00-ambiguity-register.md` AR-2; `07-testing-strategy.md` ST-74
**Codebase Evidence:** `skills/deliver/SKILL.md:347-359` ends a failed follow-up `stopped` with `follow-up-failed` and still emits report/outcome; §4 restores at end of every clean run with `restoreOriginal` true.
**The Problem:** "After follow-ups and any requested PR work complete" implied restore is skipped when follow-up/PR handling fails and ends `stopped`.
**Options:** Restore after follow-up/PR handling regardless of done/stopped outcome and before report/outcome (only viable); limit restore to `done` (contradicts §4).
**Recommendation:** Reword to cover `stopped` follow-up handling.
**Resolution:** Fixed — component spec, R1, AR-2, and ST-74 now say after follow-up/PR handling including when it ends `stopped`. Authority: AI — delegated by --auto-design; Eligibility: plan wording consistency; Confidence: High.

---

### PF-003: Report/status branch identity after restore was unspecified 🟡 MINOR

**Dimension:** Completeness Gaps / Testability
**Location:** `plans/issue-12/03-01-deliver-finish-restore.md:37`; `07-testing-strategy.md` ST-74
**Codebase Evidence:** `skills/deliver/SKILL.md:361-377` requires report/status `branch` fields; `scripts/codeops_deliver.py:1722-1729` renders the supplied branch.
**The Problem:** Restoring before report changes the checked-out branch; an agent could report `main` instead of the delivered `codeops/issue-N`.
**Options:** Require report/status branch to stay `codeops/issue-N` in §10 and pin it in tests (only viable); restore after report (breaks finish ordering and could leave checkout wrong on last step).
**Recommendation:** Keep branch fields naming the delivered branch.
**Resolution:** Fixed — component spec, R1, AR-2, ST-74, impl-test description, and success criteria now state report/status `branch` remains `codeops/issue-N`. Authority: AI — delegated by --auto-design; Eligibility: plan completeness and test coverage; Confidence: High.

---

### PF-004: Plan evidence citations had stale/phantom references 🟡 MINOR

**Dimension:** Codebase Alignment / Consistency
**Location:** `plans/issue-12/00-ambiguity-register.md:128`; `02-current-state.md:13-17`
**Codebase Evidence:** Actual installer is `bin/install-skills.mjs`; `.opencode/` is ignored at `.gitignore:19-21`; `REASON_CATALOG` is lines 49-99; `plans/00-roadmap.md` is 61 lines; restore logic is lines 328-333 and tests are 66-96.
**The Problem:** Several `file:line` citations were wrong or off by one.
**Options:** Correct citations against current files (only viable).
**Recommendation:** Fix citations.
**Resolution:** Fixed — AR-3/AR-5/AR-6 citations and current-state line ranges now match the files. Authority: AI — delegated by --auto-design; Eligibility: plan traceability accuracy; Confidence: High.

---

### PF-005: Plan said to create T-21 although row already exists 🟡 MINOR

**Dimension:** Scope Creep Indicators / Consistency
**Location:** `plans/issue-12/03-01-deliver-finish-restore.md:68`; `00-ambiguity-register.md` AR-5; `99-execution-plan.md`
**Codebase Evidence:** `plans/00-roadmap.md:40` already has T-21 linked to `plans/issue-12/00-index.md` with stage Plan Created.
**The Problem:** Wording "add/create T-21" could cause a duplicate roadmap row.
**Options:** Confirm/reuse the existing T-21 row and let plan-end sync mark it Done (only viable).
**Recommendation:** Use confirm/reuse wording.
**Resolution:** Fixed — component spec, AR-5, and task 1.3.3 now say confirm the existing row. Authority: AI — delegated by --auto-design; Eligibility: roadmap bookkeeping consistency; Confidence: High.

---

## Adversarial check

- Assumption most likely confirmed by habit: "The helper command syntax in §4 is correct" — disproved by parser (`:402-404`); fixed in §4 and §10 (PF-001).
- Assumption: "Follow-up wording only concerns done runs" — disproved by §10's stopped status rule; fixed (PF-002).
- Assumption: "Restoring before reporting has no effect on report content" — disproved by the branch field requirement; fixed (PF-003).
- Assumption: "AR citations were taken from current files" — disproved by stale line ranges and installer path; fixed (PF-004).
- Assumption: "Roadmap row needed creation" — disproved by existing T-21; wording corrected (PF-005).

## Resolution ledger

| ID | Severity | State |
|----|----------|-------|
| PF-001 | 🟠 | Fixed — §4/§10 command includes `--root .`; R1/AR-2/ST-74 and entry spec assertion aligned |
| PF-002 | 🟡 | Fixed — restore wording covers follow-up/PR handling ending `stopped` |
| PF-003 | 🟡 | Fixed — report/status branch remains `codeops/issue-N`; pinned in ST-74/impl plan |
| PF-004 | 🟡 | Fixed — citations corrected to current files/lines |
| PF-005 | 🟡 | Fixed — confirm/reuse existing T-21 row; no duplicate |

**Verdict:** ✅ PASSED — no unresolved critical or major findings; plan digest matches the fixed plan.
