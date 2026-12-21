## Preflight Report: issue-10

> **Status**: ✅ PREFLIGHT PASSED — all 8 findings resolved
> **Iteration**: 1 (first scan; plan-document fixes applied and checked)
> **Artifact**: implementation plan at `plans/issue-10/` (audit target: the whole plan folder)
> **Context documents** (read, not modified): `skills/organize-tests/SKILL.md`, `skills/organize-tests/references/*.md`, `_shared/test-selection.md`, `_shared/spec-first-ordering.md`, `standards/coding-standards-full.md`, `scripts/organize-tests-content.spec.test.mjs`, `scripts/organize-tests-content.impl.test.mjs`, `codeops/test-map/content.json`, `bin/install-skills.mjs`, `CHANGELOG.md`, `plans/00-roadmap.md`, `AGENTS.md`, `package.json`
> **Codebase Grounded**: 18 source/doc files examined, all plan references verified
> **Independence**: fresh session (did not author the plan); same model family; uniform-effort
> Effort: high→unavailable (fail-open)
> **Mode**: deliver + auto-design active (eligible in-scope plan-document fixes authorized; no scope expansion) · scope: strict
> **Plan digest**: cc4c55f170fab074bc0866cb850cedbd4e242bde2fc6c564f75701139ac40baa
> **Last Updated**: 2026-12-21

### Codebase Context Summary

**Tech Stack:** Node 24 ESM (`.mjs`), `node:test`; Python stdlib helpers; Markdown skills and shared protocols.
**Architecture:** `skills/organize-tests/SKILL.md` is the skill entry protocol; seven reference documents live under `skills/organize-tests/references/`; content tests read the Markdown directly. The installer copies `_shared/` and `references/` beside `skills/` (`bin/install-skills.mjs:51-59`), so links must use the installed depth.
**Key Files Examined:** all seven plan documents; `skills/organize-tests/SKILL.md` and all references; `_shared/test-selection.md`; `_shared/spec-first-ordering.md`; `standards/coding-standards-full.md`; `scripts/organize-tests-content.spec.test.mjs`; `scripts/organize-tests-content.impl.test.mjs`; `codeops/test-map/content.json`; `bin/install-skills.mjs`; `plans/00-roadmap.md`; `package.json`; `AGENTS.md`.
**Domain Lenses:** None selected — `.opencode/references/domains/selection.md:5-19` lists compiler/language, financial, web application, distributed/concurrent, and data/migration evidence; this is Markdown guidance and content tests only. Universal 12 ambiguity categories were checked.

### Summary by Dimension

| # | Dimension | Findings | Highest Severity |
|---|-----------|----------|-----------------|
| 1 | Ambiguities | 0 | — |
| 2 | Implicit Assumptions | 0 | — |
| 3 | Logical Contradictions | 1 (PF-006) | 🟡 |
| 4 | Completeness Gaps | 0 | — |
| 5 | Dependency Issues | 0 | — |
| 6 | Feasibility Concerns | 0 | — |
| 7 | Testability | 2 (PF-005, PF-007) | 🟡 |
| 8 | Security Blind Spots | 0 | — |
| 9 | Edge Cases | 0 | — |
| 10 | Scope Creep Indicators | 0 | — |
| 11 | Ordering & Sequencing | 1 (PF-001) | 🟠 |
| 12 | Consistency | 3 (PF-002, PF-004, PF-008) | 🟡 |
| 13 | Codebase Alignment | 1 (PF-003) | 🟡 |

### Summary by Severity

| Severity | Count | Status |
|----------|-------|--------|
| CRITICAL | 0 | — |
| MAJOR | 1 | PF-001 resolved |
| MINOR | 5 | PF-002..PF-006 resolved |
| OBSERVATION | 2 | PF-007, PF-008 resolved |

---

### PF-001: Content-test registration conflicted with the spec-first green phase and had no assigned task 🟠 MAJOR

**Dimension:** Ordering & Sequencing
**Location:** `07-testing-strategy.md` ST-72; `99-execution-plan.md` tasks 1.1.1, 1.2.3, 1.3.1; `03-01-organize-tests-guidance.md` §Updated Files
**Codebase Evidence:** `scripts/organize-tests-content.impl.test.mjs:110-125` is the impl-suite leak list; `scripts/organize-tests-content.spec.test.mjs:171-200` holds the spec-suite hardcoded reference and leak lists; `codeops/test-map/content.json:32-33` runs both files.
**The Problem:** ST-72 required both hardcoded leak lists before the green phase, but the impl-file update was scheduled after it in Step 1.3.1; the spec-file list update was also unassigned.
**Options:** Narrow ST-72 to the spec-owned lists and assign the impl-list check to Step 1.3.1 (only viable); or move impl-file edits before the green run, which blurs the spec/impl boundary.
**Recommendation:** Narrow ST-72 and assign each list edit to its owning step.
**Resolution:** Fixed — ST-72 covers the spec suite's lists; task 1.1.1 updates the spec suite's hardcoded reference/leak lists during specification testing; task 1.3.1 updates the impl suite's leak list during implementation testing; the green command runs the spec file only. Authority: AI — delegated by --auto-design; Eligibility: plan ordering and test wiring inside the confirmed docs-only scope; Confidence: High.

---

### PF-002: SKILL.md `_shared` link requirement differed between ST-69 and the component spec 🟡 MINOR

**Dimension:** Consistency
**Location:** `07-testing-strategy.md` ST-69; `03-01-organize-tests-guidance.md` §Updated File; `01-requirements.md` R2
**Codebase Evidence:** `skills/organize-tests/SKILL.md:171` already uses `../../_shared/workspace-hygiene.md`; the canonical protocols are `_shared/spec-first-ordering.md:5-7` and `_shared/test-selection.md:5-7`.
**The Problem:** ST-69 required both `_shared` links in `SKILL.md`, but the SKILL change list named only the new reference link.
**Options:** Add both links to the SKILL change list and clarify R2 (only viable); weaken ST-69, which loses discoverability.
**Recommendation:** Add both `_shared` links to `SKILL.md` and R2.
**Resolution:** Fixed — `03-01` now lists `references/test-design.md`, `../../_shared/spec-first-ordering.md`, and `../../_shared/test-selection.md`; R2 states both entry and reference link the canonical protocols. Authority: AI — delegated by --auto-design; Eligibility: documentation consistency; Confidence: High.

---

### PF-003: File-size verdict table mislabeled excluded/under-threshold files and listed an unmodified file 🟡 MINOR

**Dimension:** Codebase Alignment
**Location:** `02-current-state.md` §File-size verdicts; `00-index.md` §Specialist Agents
**Codebase Evidence:** `codeops_file_size.py measure` returns `excluded: docs-config` for Markdown files and `under-threshold` for the 201-line and 126-line test files; `_shared/test-selection.md` is a read-only link target.
**The Problem:** The table called excluded and under-threshold files keep-whole and listed an unmodified link target as touched.
**Options:** Use the helper's classifications and omit the read-only link target from the touched list (only viable).
**Recommendation:** Correct the table and specialist wording.
**Resolution:** Fixed — table now says `excluded (docs-config)` or `under threshold`, notes `_shared/test-selection.md` is a read-only link target, and `00-index.md` distinguishes modified files from linked protocols. Authority: AI — delegated by --auto-design; Eligibility: plan accuracy; Confidence: High.

---

### PF-004: New reference spec omitted the sibling document schema stamp 🟡 MINOR

**Dimension:** Consistency
**Location:** `03-01-organize-tests-guidance.md` §New File; `07-testing-strategy.md` ST-70
**Codebase Evidence:** Every existing organize-tests reference carries `> **CodeOps Artifact Schema**: 1` on line 3.
**The Problem:** The new reference spec did not require the stamp shared by all sibling references.
**Options:** Require and assert the stamp (only viable).
**Recommendation:** Add the stamp to the reference spec and ST-70.
**Resolution:** Fixed — `03-01` requires the stamp and ST-70 asserts it. Authority: AI — delegated by --auto-design; Eligibility: documentation consistency; Confidence: High.

---

### PF-005: R1 "no implementation-mirroring tests" was not pinned by any ST case 🟡 MINOR

**Dimension:** Testability
**Location:** `07-testing-strategy.md` ST-69, ST-70; `01-requirements.md` R1
**Codebase Evidence:** Existing content tests pin documents with phrase assertions (`scripts/organize-tests-content.spec.test.mjs:29-35`).
**The Problem:** R1 and the component spec required avoiding implementation-mirroring tests and real-object fixture rules, but ST-69/ST-70 did not pin all of them.
**Options:** Extend ST-69/ST-70 to pin every required phrase (only viable).
**Recommendation:** Add the missing phrases to both ST cases.
**Resolution:** Fixed — ST-69 and ST-70 now pin no implementation-mirroring tests and real local objects/fixed fixtures/reproducible seeds/no behavior-under-test mocks; `03-01` lists them in the SKILL section. Authority: AI — delegated by --auto-design; Eligibility: test coverage for documentation guidance; Confidence: High.

---

### PF-006: "Does not edit tests" contradicted extending the content test files 🟡 MINOR

**Dimension:** Logical Contradictions
**Location:** `01-requirements.md` §Feature Overview, R3, Acceptance Criterion 2
**Codebase Evidence:** The plan extends `scripts/organize-tests-content.spec.test.mjs` and `.impl.test.mjs` while the advisory rule forbids editing project tests.
**The Problem:** The blanket wording could be read as forbidding the plugin's own content-test updates.
**Options:** Scope the rule to product/runtime and project tests while explicitly allowing this plugin's existing content test files (only viable).
**Recommendation:** Reword the overview, R3, and criterion 2.
**Resolution:** Fixed — wording now limits the no-edit rule to product, runtime, and project tests and explicitly allows extending the plugin's existing organize-tests content test files. Authority: AI — delegated by --auto-design; Eligibility: requirement consistency; Confidence: High.

---

### PF-007: `$CODEOPS_TMPDIR`-only test probes diverged from repository test convention 🔵 OBSERVATION

**Dimension:** Testability
**Location:** `07-testing-strategy.md` §Test Data
**Codebase Evidence:** Existing suites use `process.env.CODEOPS_TMPDIR || tmpdir()` when a fixture must write; ST-71 can resolve links in place.
**The Problem:** The plan mentioned temporary probes only under `$CODEOPS_TMPDIR` while also saying no generated fixtures were needed.
**Options:** State that link checks resolve in place with no temporary files (only viable).
**Recommendation:** Remove the temporary-probe wording.
**Resolution:** Fixed — Test Data now says repository files are read in place with no generated or temporary fixtures. Authority: AI — delegated by --auto-design; Eligibility: test-strategy clarity; Confidence: High.

---

### PF-008: Step 1.1 cited a section name from 07 for 03-01 🔵 OBSERVATION

**Dimension:** Consistency
**Location:** `99-execution-plan.md` §Step 1.1 Reference
**Codebase Evidence:** `03-01` sections are Overview, Architecture, Implementation Details; `§Organize-Tests Guidance` is in `07-testing-strategy.md`.
**The Problem:** The reference combined the 07 heading with the 03-01 document name.
**Options:** Cite `03-01 §Implementation Details` and `07-testing-strategy.md §Organize-Tests Guidance` separately (only viable).
**Recommendation:** Correct the citation.
**Resolution:** Fixed — the reference line now cites both owning documents and sections. Authority: AI — delegated by --auto-design; Eligibility: traceability accuracy; Confidence: High.

---

## Adversarial check

- Assumption most likely confirmed by habit: "Updating both content test files before the green run keeps ordering simple" — disproved; the green command executes the spec file, and the impl-file update belongs after implementation (PF-001).
- Assumption: "Every sibling reference carries the schema stamp" — confirmed by line 3 of all seven existing references; added to the spec (PF-004).
- Assumption: "That wording means product tests only" — disproved by literal reading; narrowed the requirement (PF-006).

## Resolution ledger

| ID | Severity | State |
|----|----------|-------|
| PF-001 | 🟠 | Fixed — ST-72 narrowed; task 1.1.1 covers spec-suite lists, task 1.3.1 covers impl-suite leak list; green runs spec file |
| PF-002 | 🟡 | Fixed — SKILL change list and R2 include both installed `_shared` links |
| PF-003 | 🟡 | Fixed — file-size table uses helper classifications; read-only link target excluded from touched list |
| PF-004 | 🟡 | Fixed — new reference requires the schema stamp; ST-70 asserts it |
| PF-005 | 🟡 | Fixed — ST-69/ST-70 pin implementation-mirroring and real-object/fixture/seed/mock rules |
| PF-006 | 🟡 | Fixed — no-edit rule scoped to product/runtime and project tests; plugin content-test extension explicit |
| PF-007 | 🔵 | Fixed — link checks resolve in place; no temporary fixtures |
| PF-008 | 🔵 | Fixed — Step 1.1 cites 03-01 §Implementation Details and 07 §Organize-Tests Guidance |

**Verdict:** ✅ PASSED — no unresolved critical or major findings; plan digest matches the fixed plan.
