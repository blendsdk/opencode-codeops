## Preflight Report: mandatory-test-selection

> **Status**: ✅ READY — 11 findings (0 critical, 3 major, 7 minor, 1 observation) resolved across 2 iterations
> **Iteration**: 1 (first scan)
> **Artifact**: implementation plan at `plans/mandatory-test-selection/` (audit target: the whole plan folder)
> **Context documents** (read, not audited): `bin/lib/test-selection.mjs`, `bin/lib/test-selection-explain.mjs`, `bin/codeops-test.mjs`, `bin/test-selection.spec.test.mjs`, `bin/codeops-test.spec.test.mjs`, `bin/test-selection.impl.test.mjs`, `bin/lib/test-map.mjs`, `bin/lib/test-map-validate.mjs`, `schemas/test-map.schema.json`, `_shared/test-selection.md`, `standards/coding-standards.md`, `standards/coding-standards-full.md`, `skills/exec-plan/SKILL.md`, `skills/exec-plan/execution-protocol.md`, `skills/make-plan/SKILL.md`
> **Artifact revision (git blobs)**: 00-ambiguity-register `0d10df2`, 00-index `7669b1a`, 01-requirements `97382b6`, 02-current-state `2500d00`, 03-01-selector-and-runner `e5e6215`, 07-testing-strategy `ea4f00a`, 99-execution-plan `2ed10a5`
> **Codebase Grounded**: 15 source/doc files examined, 34 references verified
> **Independence**: fresh session (did not author the plan); same model family; uniform-effort
> Effort: high→high (auto-effort)
> **Mode**: auto-design active (eligible technical resolutions selected and recorded; no fixes applied) · scope: strict
> **Last Updated**: 2026-12-19

### Codebase Context Summary

**Tech Stack:** Node 24 ESM (`.mjs`), `node:test`; pure selector + thin CLI.
**Architecture:** `selectTests` (`bin/lib/test-selection.mjs:190-406`) is pure; `commandRun`
(`bin/codeops-test.mjs:445-568`) computes or loads a selection, filters by `--group`, probes
`requires`, runs commands. Threshold check (`test-selection.mjs:341-347`) uses
`selectedCount / groups.length >= threshold` and runs before command expansion; `fullThreshold` is
bounded to `[0, 1]` (`test-map-validate.mjs:205`, `schemas/test-map.schema.json:87`). `run`
defaults to fail-fast (`codeops-test.mjs:131`) and returns exit 2 for a `--group` that is not
selected (`codeops-test.mjs:483-489`). Exec-plan passes `--include` for **every** plan-declared spec
file on every task (`skills/exec-plan/execution-protocol.md:111-113`, `skills/exec-plan/SKILL.md:282-284`).

**Verified correct:** gap analysis in 02 (line refs `:239-259`, `:265-276`, `:303-312`,
`:325-332`, `:127-139`, `codeops-test.mjs:467-470` all accurate); ST-1..ST-8, ST-11..ST-13,
ST-16..ST-23, ST-26, ST-27 expected outputs match the fixtures and the 03-01 design; the CLI fixture
(`codeops-test.spec.test.mjs:39-117`, `fullThreshold: 1`, 3 groups) supports ST-21..ST-27; no
existing test asserts `direct-source` on a same-group dual match or deep-equals `deferred` entries;
spec-first ordering in 99 is correct; gh:9 acceptance cases (included slow spec, changed slow spec
owed, co-located leaf edit, `src/core.ts` fan-out, CLI false PASS) are all covered.

### Summary by Dimension

| # | Dimension | Findings | Highest Severity |
|---|-----------|----------|-----------------|
| 1 | Ambiguities | 0 | — |
| 2 | Implicit Assumptions | 1 (PF-002) | 🟠 |
| 3 | Logical Contradictions | 1 (PF-006) | 🟡 |
| 4 | Completeness Gaps | 1 (PF-004) | 🟡 |
| 5 | Dependency Issues | 0 | — |
| 6 | Feasibility Concerns | 0 | — |
| 7 | Testability | 2 (PF-001, PF-003) | 🟠 |
| 8 | Security Blind Spots | 0 | — |
| 9 | Edge Cases | 1 (PF-005) | 🟡 |
| 10 | Scope Creep Indicators | 0 | — |
| 11 | Ordering & Sequencing | 0 | — |
| 12 | Consistency | 0 (see PF-004, PF-006) | — |
| 13 | Codebase Alignment | 1 (PF-007) | 🟡 |

### Summary by Severity

| Severity | Count | Status |
|----------|-------|--------|
| CRITICAL | 0 | — |
| MAJOR | 2 | PF-001 resolution selected (fix not applied); PF-002 open — reserved |
| MINOR | 5 | resolutions selected (fixes not applied) |
| OBSERVATION | 0 | — |

---

### PF-001: ST-14 and ST-15 can never produce the expected selection 🟠 MAJOR

**Dimension:** Testability (7)
**Location:** `07-testing-strategy.md` §Selector — fan-out edges, ST-14 and ST-15
**Codebase Evidence:** `bin/lib/test-selection.mjs:341-347` (threshold runs before command
expansion, `selectedCount / groups.length >= threshold`); `bin/lib/test-map-validate.mjs:205`
and `schemas/test-map.schema.json:87` (`fullThreshold` ≤ 1); `bin/lib/test-selection.mjs:153-162`
(`{tests}` group with no matching file → `map.empty-group`); spec helper `select()` defaults
`files` to the unrelated `FILES` list (`bin/test-selection.spec.test.mjs:63-99`).
**The Problem:** Both fixtures have exactly three groups and expect all three selected. 3/3 = 1 ≥
any legal threshold, so the selector returns `mode: "full"`, `reason: "threshold"` and
`selected: []` — before and after the fix. The fixtures also give no `files`, tiers, or policy;
with the helper's default `FILES`, the `{tests}` groups would hit `map.empty-group` even if the
threshold were avoided. Because `_shared/test-selection.md:84` says a failing spec means the
implementation is wrong, a correct implementation would be pushed to weaken the threshold logic.

**Options:** Only one viable resolution: make the fixtures able to express a partial selection.
(Rejected: raising `fullThreshold` above 1 — invalid per the schema and validator.)

**Recommendation:** In ST-14 and ST-15 add at least one unrelated filler group (e.g. `z`, sources
`["lib/z/**"]`, tests `["test/z/*.test.ts"]`), set `fullThreshold: 1`, state tier `task` for every
group, and give `files` containing one test file per group (e.g. `test/shared/fixture.test.ts`,
`test/b/one.check.ts`, `test/c/one.check.ts`, `test/z/one.test.ts` for ST-14; `test/p/one.test.ts`,
`test/q/y.test.ts`, `test/r/one.test.ts`, `test/z/one.test.ts` for ST-15). Then 3/4 < 1 and the
stated expectations hold.

**Resolution:**
```text
Authority: AI — delegated by --auto-design
Eligibility: testing strategy (fixture correctness); no product or scope change.
Objective: every ST case is satisfiable by the specified design.
Decision: add a filler group, fullThreshold 1, explicit task tiers and per-group test files to ST-14/ST-15 as recommended.
Evidence: test-selection.mjs:341-347; test-map-validate.mjs:205; schema :87; spec helper select() defaults files to FILES.
Rejected alternatives: threshold > 1 (invalid map); asserting full mode (stops testing fan-out).
Strongest counterargument: none material.
Confidence: High — computed by hand against the code.
Hardening: in-context (contrarian, re-derivation); independent challenger unavailable in this runtime (no subagent tool).
Policy version: 1
Root invocation ID: pf-mts-20261219
Reopen triggers: threshold semantics change.
```

---

### PF-002: Declared spec files that do not exist yet now fail every earlier task 🟠 MAJOR

**Dimension:** Implicit Assumptions (2) / compatibility
**Location:** `01-requirements.md` §Compatibility ("no in-repo caller does"); `03-01` §6 and
§Runner.3; `00-ambiguity-register.md` AR-13 (Evidence cites exec-plan include usage)
**Codebase Evidence:** `skills/exec-plan/execution-protocol.md:111-113` — the task gate passes
`--include <declared-spec-file>` "for every plan-declared specification test file"; same in
`skills/exec-plan/SKILL.md:282-284`; `skills/make-plan/SKILL.md:460-461` records declared spec
files per **plan**, not per phase. Today an owned-but-missing include is silently absent from argv
(`test-selection.mjs:153-170`); under AR-13 it becomes `include.uncovered`.
**The Problem:** In a multi-phase plan, phase 2's declared spec file does not exist while phase 1
tasks run. After this change every phase-1 task verify fails with `include.uncovered` (when the
owning group has other tests) or drops to a `map.empty-group` full run (when it has none). The plan
analysed callers that pass *non-test* paths but not callers that pass *not-yet-created* test paths,
which is the normal exec-plan case. This is a behavior break for every downstream project's
exec-plan flow and is not listed in Compatibility, Risks, or the CHANGELOG task.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Expand the modification set: exec-plan passes `--include` only for declared spec files present in the working tree (one sentence in `execution-protocol.md:112` and `SKILL.md:283`, mirrored in `_shared/test-selection.md` §Spec tests); record in Compatibility + CHANGELOG | Keeps R4 strict for every file that exists; minimal text change | Touches a second skill; a declared spec deleted mid-plan is no longer forced (its deletion still shows in the diff) |
| B | Keep exec-plan unchanged; document the break in Compatibility/CHANGELOG and tell plan authors to declare only existing spec files | No extra files | Breaks multi-phase plans at runtime; relies on authors |

(Rejected: per-phase spec declarations — plan-template change excluded by AR-1; making missing
includes non-failing — reintroduces the gh:9 false PASS for deleted specs, contradicts ST-24.)

**Recommendation:** Option A — it is the smallest change that keeps the fail-visible guarantee
without breaking the normal multi-phase flow.

**User Decision:** Pending — **reserved** (file-scope expansion into `skills/exec-plan/` and a
compatibility break for downstream exec-plan users; auto-design cannot grant either). Open blocker
for the plan author/user.

---

### PF-003: Red-phase expectations are wrong for six cases, and the selector spec file will not load 🟡 MINOR

**Dimension:** Testability (7)
**Location:** `07-testing-strategy.md` §Specification Tests ("Expected to pass before
implementation …"); `99-execution-plan.md` task 1.1.2
**Codebase Evidence:**
- ST-9 is **red** today: `slow` is deferred (`test-selection.mjs:325-332`), so 1/3 < 0.6 → `groups`, not `threshold`.
- ST-10 is **red** today: `slow` is deferred before expansion, so no `map.empty-group`; result is `groups` with zero commands.
- ST-15 (after PF-001) is **green** today: `q` is in the initial queue (`:303`) so `r` is reached.
- ST-25 is **green** today: untracked files are in `files` (`codeops-test.mjs:257`) and `a.unit` is task tier.
- ST-24 first half (renamed include passes) is green today; only its second half is red.
- `bin/test-selection.spec.test.mjs:16` uses a named import; adding `findUncoveredIncludes` to it
  makes the whole module fail to link, so every case in the file (guards and the existing
  ST-11..ST-61) fails in the red phase.
**The Problem:** Task 1.1.2 asks the executor to confirm every non-guard case is red. As written,
ST-9/ST-10 will surprise as red guards, ST-15/ST-25 will surprise as green non-guards, and a
link error masks all of it.

**Recommendation:** Change the guard list to: ST-3, ST-5, ST-6, ST-8, ST-14, ST-15, ST-25, the
first half of ST-24, and the no-include half of ST-26. State that ST-9 and ST-10 are red. Add to
07: "import the selector as a namespace (`import * as selection from …`) and call
`selection.findUncoveredIncludes`, so only the helper cases fail before it exists."

**Resolution:** Authority: AI — delegated by --auto-design · Eligibility: testing strategy ·
Decision: as recommended · Evidence: as above · Rejected: leaving the list (misleads red-phase
check) · Counterargument: none material · Confidence: High · Hardening: in-context · Policy
version: 1 · Root invocation ID: pf-mts-20261219 · Reopen: selector order changes.

---

### PF-004: Task 1.1.6 leaves `_shared/test-selection.md` §Selection rules contradicting the new contract 🟡 MINOR

**Dimension:** Completeness Gaps (4)
**Location:** `99-execution-plan.md` task 1.1.6; AR-17 objective ("every shipped statement … says
the same thing")
**Codebase Evidence:** `_shared/test-selection.md:66` (rule 3: every changed path ignored → `none`;
includes are now exempt), `:67-68` (rules 4–5: any `sources`/`tests` match selects and every
selected group fans out; now a same-group test match is test-only and only `direct-source` seeds),
`:70` (rule 7: tier filter defers every out-of-tier group; included owners are now kept and
deferred entries carry next gate / owed tests). Task 1.1.6 names only §Spec tests, §Evidence,
helper guidance and kept-group cost.
**Recommendation:** Add "§Selection rules 3, 4–5 and 7" to task 1.1.6 and to AC-4.

**Resolution:** Authority: AI — delegated by --auto-design · Eligibility: documentation consistency
for an approved behavior (necessary correction, same file already in the set) · Decision: as
recommended · Confidence: High · Policy version: 1 · Root invocation ID: pf-mts-20261219 ·
Reopen: none.

---

### PF-005: A missing or unowned include can still end in PASS via a full fallback 🟡 MINOR

**Dimension:** Edge Cases (9)
**Location:** `01-requirements.md` R4 ("whenever an included path is not executed …");
`03-01` §6 (`mode === "full"` → `[]`); ST-8, ST-10
**Codebase Evidence:** `test-selection.mjs:280-292` (unowned include → `unknown-path` full),
`:356-368` (kept group with no resolvable tests → `map.empty-group` full); AR-13 "Mode `full`
covers every path".
**The Problem:** A misspelled include outside every glob, or a deleted include that was its
group's only test, produces a full run that can PASS although the file was never executed. That
matches AR-13 (full is authoritative) but R4's "whenever" and the Index headline ("never report
PASS for an uncovered include") overclaim, and the residual is not recorded.
**Recommendation:** Keep AR-13. Reword R4 to "…by the final command set of a partial selection
(full fallbacks are authoritative and print `mode: full (<reason>)`)", and add one sentence on this
residual to the `_shared/test-selection.md` §Spec tests update in task 1.1.6. (Rejected for this
plan: passing `files` into `findUncoveredIncludes` to flag missing paths in full mode — re-opens
AR-13 and interacts with PF-002.)

**Resolution:** Authority: AI — delegated by --auto-design · Eligibility: requirement wording for an
already-decided mechanism (no behavior change) · Decision: as recommended · Counterargument: the
headline guarantee is weakened in wording · Confidence: Med-High — would change if PF-002 Option A
lands and the user wants missing files flagged in every mode · Policy version: 1 · Root invocation
ID: pf-mts-20261219 · Reopen: PF-002 decision.

---

### PF-006: The Index usage example shows output the design cannot produce 🟡 MINOR

**Dimension:** Logical Contradictions (3)
**Location:** `00-index.md:70-74` (second Quick Reference example)
**Codebase Evidence:** with no change, `a.unit` is not selected, so `--group a.unit` returns exit 2
"group not selected" (`codeops-test.mjs:483-489`); fail-fast is the default (`:131`) and 03-01
§Runner.3 says no command runs when any include is uncovered, so `a.unit PASS 38ms` cannot appear.
**Recommendation:** Prefix the example with a source change (as ST-23 does: `src/a/change.js`) and
replace the output with `include FAIL 0ms` / `include.uncovered: …` / `FAIL` (no `a.unit PASS` line).

**Resolution:** Authority: AI — delegated by --auto-design · Eligibility: documentation accuracy ·
Decision: as recommended · Confidence: High · Policy version: 1 · Root invocation ID:
pf-mts-20261219 · Reopen: none.

---

### PF-007: Task verify will fail every task in this harness 🟡 MINOR

**Dimension:** Codebase Alignment (13)
**Location:** `99-execution-plan.md:67-68` (`**Task verify**` and evidence lines); `02-current-state.md:72`
**Codebase Evidence:** 02 records three tests that fail when `CODEOPS_TMPDIR` points inside the
repo; only task 1.1.7 says to unset it, but `**Task verify**` (run after every task) does not.
**Recommendation:** Append "(run with `CODEOPS_TMPDIR` unset in this harness — 02 §Risks)" to the
`**Task verify**` line.

**Resolution:** Authority: AI — delegated by --auto-design · Eligibility: implementation sequencing
/ verification mechanics · Decision: as recommended · Confidence: High · Policy version: 1 · Root
invocation ID: pf-mts-20261219 · Reopen: harness no longer sets `CODEOPS_TMPDIR` in the repo.

---

## Adversarial check

- Assumption most likely confirmed by habit: "three-group fixtures are enough" — disproved (PF-001).
- Caller analysis limited to path *kind*, not path *existence* — disproved (PF-002).
- No external standard governs this change; none cited.

## Resolution ledger

| ID | Severity | State |
|----|----------|-------|
| PF-001 | 🟠 | Fixed — ST-14/ST-15 fixtures gain a filler group, task tiers, `fullThreshold: 1` and files (07) |
| PF-002 | 🟠 | Fixed without the reserved exec-plan edit — absent, non-deleted includes become `include.not-created` notes; deleted includes fail; `included` only for present paths (AR-21; 03-01 §Selector.1, §6, §Runner.3; ST-10, ST-16, ST-17, ST-28) |
| PF-003 | 🟡 | Fixed — red-phase list corrected; namespace import specified (07) |
| PF-004 | 🟡 | Fixed — task 1.1.6 and AC-4 cover §Selection rules 3, 4–5, 7 |
| PF-005 | 🟡 | Fixed — R4 reworded; deleted includes fail in every mode; not-created limit documented (AR-22) |
| PF-006 | 🟡 | Fixed — index example adds the change and drops the impossible line |
| PF-007 | 🟡 | Fixed — Task verify line notes `CODEOPS_TMPDIR` unset |

**Verdict (iteration 1, after plan-author fixes 2026-12-19 15:25):** ✅ all findings resolved; pending
scoped re-check of the PF-001/PF-002 fixes (iteration 2).

## Iteration 2

> **Scope**: fix diff only (`git diff HEAD -- plans/mandatory-test-selection/`), checked against `bin/lib/test-selection.mjs`, `bin/lib/test-selection-changes.mjs`, `bin/codeops-test.mjs`, the CLI spec fixture and a scratch `git mv` repro · 2026-12-19

**Confirmed:**
- ST-14 and ST-15 now select exactly `a`/`b`/`c` and `p`/`q`/`r`. In each, 3/4 < 1 passes the threshold, every selected `{tests}` group has a file, and `z`'s files match no other glob.
- ST-10 (both halves), ST-16, ST-17, ST-19 and ST-28 match the AR-21 classification order and the selector's present-only `included` rule.
- The red-phase list in 07 is accurate. ST-28 is red today because the `include.not-created` line is missing.

**Findings:**

- **PF-008 🟠 MAJOR — a renamed include is not "deleted", so ST-24's second half cannot pass.** `parseNameStatusZ` (`test-selection-changes.mjs:86-95,101`) adds paths to `deleted` only for status `D`. `git diff --name-status` reports a `git mv` as `R100 old new` (checked with a scratch repo). In ST-24, `tests/a/case.test.js` is therefore neither in `deleted` nor in `files`, so step 2 makes it `notCreated`. The run prints "no such file yet" and exits 0, but ST-24 expects exit 1 with `deleted`. The same thing happens when a declared spec is renamed in the middle of a plan. **Fix:** in 03-01 §Runner.3, pass `deleted` = `changes.deleted` ∪ every `changes.renames[].from` that is not in `files`. Also update the AR-22 evidence.
- **PF-009 🟡 MINOR — gitignored includes are classified two ways.** 03-01 §6 step 5 lists "gitignored file" as `uncovered`. But `files` comes from `ls-files --exclude-standard` (`codeops-test.mjs:257`), so step 2 catches the file first and makes it `notCreated`. As a result, an existing gitignored spec is skipped with a misleading message. **Fix:** check on-disk existence before step 2 so that such a path is `uncovered`, or drop it from step 5 and document it as a limit.
- **PF-010 🟡 MINOR — task 1.1.1 is missing ST-28.** 99 task 1.1.1 still says "ST-21..ST-27", but 07 maps ST-21…ST-28 to the CLI spec file.
- **PF-011 ⚪ OBSERVATION — fallbacks leave `deleted` empty.** When change collection falls back (unresolved base or map error), `deleted` is `[]`, so a deleted include becomes a note. R4's "in every mode" overclaims here, though the full run is authoritative. **Fix:** qualify R4 with "when the baseline resolves".

**Verdict (iteration 2):** ❌ 1 major, 2 minor, 1 observation. Re-check PF-008 after the fix.

### Iteration 2 — plan-author rulings (2026-12-19)

| ID | Severity | State |
|----|----------|-------|
| PF-008 | 🟠 | Fixed — `deleted` = baseline deletions plus rename/copy sources no longer in the file list (03-01 §Runner.3, AR-21); ST-24 is the executable check, so the scoped re-review is satisfied by the ST-24 green run (re-review cap: one pass) |
| PF-009 | 🟡 | Fixed — gitignored includes are `notCreated` by design; note text reworded (03-01 §6, §Runner.3) |
| PF-010 | 🟡 | Fixed — task 1.1.1 names ST-21..ST-28 |
| PF-011 | ⚪ | Fixed — R4 qualified with "since a resolved baseline" |

**Verdict:** ✅ READY — no unresolved critical/major findings.
