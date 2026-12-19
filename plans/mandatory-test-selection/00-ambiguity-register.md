## Ambiguity Register: Mandatory Test Selection

> **Status**: ✅ GATE PASSED — all 22 items resolved
> **Last Updated**: 2026-12-19 15:20
> **Mode**: auto-design (root invocation ID `mp-mts-20261219-1427`, policy version 1) · scope: strict

| # | Category | Ambiguity / Gap | Options Presented | User Decision | Status |
|---|----------|-----------------|-------------------|---------------|--------|
| 1 | Scope | How much of issue gh:9 does this plan deliver? | M (two selector bugs + no-false-PASS guard + docs) / full six-section issue | User: M scope — items 1–5 of the goal; issue sections 3–6 out of scope; no shadow mode, timing percentiles, new map schema fields or plan-template changes | ✅ Resolved |
| 2 | Behavioral | Can tier deferral remove a group that owns an explicitly included path? | Never / only when the gate tier list allows | User: an included path's owning group stays selected at every gate; tier deferral removes only groups selected as dependents or through direct-source matches | ✅ Resolved |
| 3 | Behavioral | What happens to a changed (not included) test whose group is a slower tier? | Run it now / defer and list it as owed | User: defer it, and the selection output lists it as owed with its next gate | ✅ Resolved |
| 4 | Behavioral | When does a changed path that matches a group's `tests` glob seed downstream fan-out? | See AR-4 resolution note | Authority: AI — delegated by --auto-design (see note) | ✅ Resolved |
| 5 | Behavioral | What must `run` do when an included path is not covered by the final command set? | Fail visibly / silently fall back to full | Authority: AI — delegated by --auto-design (see note) | ✅ Resolved |
| 6 | Edge cases | Can `ignorePaths` drop an included path (records-only diff returning mode `none`)? | Includes bypass ignorePaths / keep current filter | Authority: AI — delegated by --auto-design (see note) | ✅ Resolved |
| 7 | Data & state | How is "owed" and "next gate" represented in the selection result? | Additive fields on `deferred` entries / new top-level array / new schema version | Authority: AI — delegated by --auto-design (see note) | ✅ Resolved |
| 8 | Edge cases | Does a kept included group count toward `fullThreshold`? | Counts (may widen to full) / excluded from the count | Authority: AI — delegated by --auto-design (see note) | ✅ Resolved |
| 9 | Technical | Verify commands for the plan | Task: `node bin/codeops-test.mjs run --gate task --baseline HEAD` · Gate: `npm run verify` | User: as stated in the goal | ✅ Resolved |
| 10 | Scope | Release, push and issue comment | Include / exclude | User: excluded — commits stay on local main; no push, release or issue comment | ✅ Resolved |
| 11 | Technical | Where the new spec tests live | Existing `bin/test-selection.spec.test.mjs` + `bin/codeops-test.spec.test.mjs` / new files | User: existing files; keep the test count proportional, no new harness | ✅ Resolved |
| 12 | Feature gaps | Documentation and release notes | `_shared/test-selection.md`, standards prime directive 5, `CHANGELOG.md` Unreleased | User: those three; no migration step | ✅ Resolved |
| 13 | Integration points | What exactly counts as "covered" for an included path (full mode, `{tests}` groups, target-based groups, missing/deleted/gitignored files, source-only includes)? (CV C1-001, C2-001, C2-004, C3-001) | Group-ID presence / exact argv path / hybrid | Authority: AI — delegated by --auto-design (see note; supersedes the coverage sentence of AR-5) | ✅ Resolved |
| 14 | Behavioral | Which match kind earns the tier-deferral exemption? (CV C2-002) | Every group with any match / only the group whose `tests` matched (plus test-less target groups by `sources`) | Authority: AI — delegated by --auto-design (see note) | ✅ Resolved |
| 15 | Edge cases | Does the include check run for mode `none` and for `--selection` replays, and which include list is checked in sharded runs? (CV C1-002, C2-003, C3-002, C4-003) | Check before the `none` return against CLI `--include` / store includes in selection JSON / usage error | Authority: AI — delegated by --auto-design (see note) | ✅ Resolved |
| 16 | UX & presentation | What does the user/agent see on `include.uncovered`, and does `run` show owed tests? (CV C1-003, C2-005) | Remediation hint in the tail + `owed:` lines in `run` / docs only | Authority: AI — delegated by --auto-design (see note) | ✅ Resolved |
| 17 | Feature gaps | Compact standards copy and the `_shared/test-selection.md` §Evidence vocabulary also describe the include/deferred contract (CV C1-004, C3-004) | Update them too / leave drift | Authority: AI — delegated by --auto-design (necessary correction: same rule as AR-12, see note) | ✅ Resolved |
| 18 | Non-functional | Task budget ignores slower-tier groups kept by an include (CV C4-001) | Count kept included groups / warn only / leave | Authority: AI — delegated by --auto-design (see note) | ✅ Resolved |
| 19 | Stakeholder conflicts | A kept slower-tier group runs its whole test set and `requires` probes at the task gate (CV C4-002) | Whole group (conservative) / narrow `{tests}` to the included files | Authority: AI — delegated by --auto-design (see note) | ✅ Resolved |
| 20 | Naming & terminology | `nextGate` derivation rule (CV C3-003) | Resolved from evidence by AR-7 (phase tier → `phase`, every other tier → `release`) | Evidence: AR-7, `GATE_TIERS` bin/lib/test-selection.mjs:27-34 | ✅ Resolved |
| 21 | Integration points | Exec-plan includes every declared spec file on every task, so a later phase's not-yet-written spec would fail every earlier task under AR-13 (preflight PF-002) | Change exec-plan to include only existing files (reserved: outside modification set) / classify absent includes inside the selector and runner | Authority: AI — delegated by --auto-design (see note; refines AR-13 and AR-14) | ✅ Resolved |
| 22 | Edge cases | A deleted or misspelled include can end in PASS through a full fallback (preflight PF-005) | Deleted includes fail in every mode, not-yet-created includes are a visible note / leave as a known limit | Authority: AI — delegated by --auto-design (see AR-21 note) | ✅ Resolved |


## Coverage Map

> **Coverage**: 4/4 clusters · 12/12 categories · 16 candidates · 4 residual limits · Effort: high→unavailable (fail-open; C4 xhigh→unavailable) · Independence: mixed-effort
> **Freshness**: Coverage as of 2026-12-19; artifacts 00-ambiguity-register.md (AR-1..AR-12), hunt packet

| Cluster | Area | Examined | Not examined / limit | Candidates | Notes / limit | Confidence |
|---------|------|----------|----------------------|------------|---------------|------------|
| C1 Product and scope | selector, CLI run, explain, docs, standards | test-selection.mjs, codeops-test.mjs, explain, _shared/test-selection.md, both standards files, exec-plan include usage | no phase docs yet (design judged from register) | 4 | → AR-13, AR-15, AR-16, AR-17 | High |
| C2 Behavior and edges | match/deferral/fan-out, run flow, change collection | selector, commandRun, changes.mjs, target-based groups, CI template | explain internals, plan/shadow commands | 5 | → AR-13, AR-14, AR-15, AR-16 | High |
| C3 Technical and data | result consumers, schema, naming | all readers of deferred/selected/reasons, schema tier enum, repo map | changes.mjs internals, runner internals | 4 | → AR-13, AR-15, AR-17, AR-20 | High |
| C4 Risk and stakeholders | security of include paths, budget, compatibility | argv construction, budgetFor, exec-plan include flow, CI shards | runner timeouts, downstream maps | 3 | → AR-18, AR-19, AR-15; no security gap (includes never reach argv directly) | Med-High |

**Source note:** C1-001/C2-001/C2-004/C3-001 → AR-13; C2-002 → AR-14; C1-002/C2-003/C3-002/C4-003 → AR-15; C1-003/C2-005 → AR-16; C1-004/C3-004 → AR-17; C4-001 → AR-18; C4-002 → AR-19; C3-003 → AR-20.

### Resolution Notes

**AR-4:**
```text
Authority: AI — delegated by --auto-design
Eligibility: algorithm / internal selection semantics inside the user-confirmed goal item 3 ("leaf test edits don't trigger downstream groups"); no product scope change.
Objective: a leaf test edit runs its own group without fanning out; real source changes keep downstream closure.
Decision: For each changed path and group, a `tests` match adds `direct-test`; a `sources` match adds `direct-source` only when the same group's `tests` glob does not also match the path. Downstream fan-out seeds only from groups carrying `direct-source` (and transitively from the dependents it adds). A path that matches group A's tests and group B's sources still seeds B's dependents.
Evidence: bin/lib/test-selection.mjs:265-276 records both reasons, :303-312 seeds fan-out from every reason key; dependsOn models consumers of a group's sources (validated map contract), not of its tests; repo map bin.json co-locates tests under bin/**.
Rejected alternatives: (a) suppress fan-out only for the same-group dual match and keep fan-out for pure test-glob paths — inconsistent (co-located tests narrow, tests/ trees still fan out) and contradicts goal item 3's headline; (b) new map fields marking helpers/fixtures — excluded by AR-1 (no schema change).
Strongest counterargument: a helper file that matches a group's tests glob may be imported by other groups' tests; it would no longer pull those groups in through dependsOn.
Confidence: Med-High — would drop if a real map relies on test-glob files as shared fixtures.
Hardening: in-context reframing (10× budget, contrarian, obsolescence); mitigation documented in _shared/test-selection.md: shared helpers/fixtures belong in a group's `sources` (not matched by its `tests` glob) or in `policy.fullOnPaths`.
Policy version: 1
Root invocation ID: mp-mts-20261219-1427
Reopen triggers: a downstream map whose test-glob files are imported across groups; reviewer finding of a missed dependent in shadow or CI evidence.
```

**AR-5:**
```text
Authority: AI — delegated by --auto-design
Eligibility: failure and recovery design within goal item 4 (user allowed "fail with a visible reason or fall back to full").
Objective: a required (included) test that is not executed can never yield PASS / exit 0.
Decision: Export a pure helper `findUncoveredIncludes` from bin/lib/test-selection.mjs. `commandRun` calls it on the final command list (after `--selection` replacement and `--group` filtering). Each uncovered path becomes a synthetic failed result entry with id `include` and tail `include.uncovered: <path>` (the same path the `requires.missing` entries use), so the run prints `include FAIL`, the reason line, `FAIL`, and exits 1. Mode `full` is covered by definition (the full command is authoritative). Coverage: an included path is covered when a final command belongs to a group whose `tests` or `sources` glob matches it, and — when the path matches that group's `tests` glob and the group expands `{tests}` — the command argv contains the path. Target-based groups are covered by command presence.
Evidence: bin/codeops-test.mjs:483-557 (group filter, requires synthetic entries, PASS/FAIL printing); reproduced false PASS on 2026-12-19.
Rejected alternatives: silent fallback to the full suite — hides the cause and silently starts a long gate during an edit (issue gh:9 §2 asks to surface escalation instead); a new exit code — no consumer needs it, exit 1 already means "verification failed".
Strongest counterargument: a full fallback would still produce coverage without user action.
Confidence: High — would change if a consumer needs automatic recovery without a red run.
Hardening: in-context; challenger not required (reversible, local).
Policy version: 1
Root invocation ID: mp-mts-20261219-1427
Reopen triggers: exec-plan needs an automatic retry path; a CI consumer treats exit 1 differently from selection errors.
```

**AR-6:**
```text
Authority: AI — delegated by --auto-design
Eligibility: edge-case semantics inside goal item 5 ("an include can add coverage, never remove it").
Objective: an explicit include is never discarded by a policy filter.
Decision: `ignorePaths` filters only non-included changed paths; included paths are always relevant, so a records-only diff plus an included spec yields mode `groups` (or a full fallback), never `none`.
Evidence: bin/lib/test-selection.mjs:239-259 filters every changed path including includes.
Rejected alternatives: keep filtering includes — lets an include matching an ignore glob silently vanish.
Strongest counterargument: an include of a docs path would now run tests or reach unknown-path full.
Confidence: High.
Hardening: in-context.
Policy version: 1
Root invocation ID: mp-mts-20261219-1427
Reopen triggers: an exec-plan flow that passes non-test paths through --include.
```

**AR-7:**
```text
Authority: AI — delegated by --auto-design
Eligibility: internal data structure; additive output fields within selection schema 1.
Objective: make deferred obligations visible without breaking existing consumers.
Decision: every `deferred` entry keeps `{id, reason}` and gains `nextGate` (the first later gate in task → phase → release whose tiers include the group's tier: `phase` tier → `phase`, every other tier → `release`) and `changedTests` (sorted changed, non-included paths matched by the group's `tests` glob; `[]` when none). An entry with non-empty `changedTests` is "owed". The human summary prints `deferred:` lines with the next gate and an `owed:` block listing each owed path, its group and next gate. `run` prints the same `owed:` lines (suppressed by `--quiet`). Selection schema stays 1.
Evidence: bin/lib/test-selection.mjs:325-332 and :397; bin/lib/test-selection-explain.mjs:58-61; existing tests assert deferred entries with `.some(entry => entry.id === …)`, not deep equality.
Rejected alternatives: top-level `owed` array (duplicates deferred identity); schema bump (excluded by AR-1, no breaking change).
Strongest counterargument: consumers doing deep equality on deferred entries would see new keys.
Confidence: High — no in-repo deep-equality consumer found.
Hardening: in-context.
Policy version: 1
Root invocation ID: mp-mts-20261219-1427
Reopen triggers: a consumer that deep-compares deferred entries.
```

**AR-8:**
```text
Authority: AI — delegated by --auto-design
Eligibility: selection algorithm detail; conservative tiebreak per user instruction.
Objective: keeping an included group must never narrow coverage.
Decision: kept included groups count toward `fullThreshold` like every selected group; reaching the threshold returns the existing `threshold` full fallback.
Evidence: bin/lib/test-selection.mjs:341-347.
Rejected alternatives: excluding included groups from the count — narrows the existing fallback.
Strongest counterargument: an include could widen a small task check to the full suite on tiny maps.
Confidence: High.
Hardening: in-context.
Policy version: 1
Root invocation ID: mp-mts-20261219-1427
Reopen triggers: user asks for include-insensitive thresholds.
```

**AR-13:**
```text
Authority: AI — delegated by --auto-design
Eligibility: failure-detection mechanism inside goal item 4; conservative tiebreak (keep coverage).
Objective: an included path counts as covered only when a final command will actually execute it.
Decision: `findUncoveredIncludes({ map, mode, include, commands })` returns the sorted included paths that are not covered. Mode `full` covers every path. Otherwise a path is covered only when some final command belongs to a group G and either (a) G expands `{tests}` and the command argv contains the path (compared with the map's case sensitivity), or (b) G is target-based and its `tests` glob matches the path — or G has no `tests` array and its `sources` glob matches. Everything else is uncovered: a missing, deleted, misspelled or gitignored file, a file matched only by a `{tests}` group's `sources`, or an owner removed by `--group`. `--include` therefore names test files that must execute.
Evidence: bin/lib/test-selection.mjs:153-170 expands `{tests}` only from tracked/untracked-not-ignored files; :111-118 full commands carry no file list; bin/lib/test-map.mjs:365-369 target-based groups; repo groups content.guidance/shared.schemas are target-based; exec-plan passes only declared spec/impl test files (skills/exec-plan/execution-protocol.md:112).
Rejected alternatives: group-ID presence only — false PASS for missing files and source-only matches (C1-001); exact argv path everywhere — false FAIL for full mode and target-based groups (C2-001); a separate `include.missing` code — one code with a hint is enough (AR-16).
Strongest counterargument: a caller that passes a source path with --include now gets a red run.
Confidence: High — no in-repo caller includes source paths.
Hardening: merged from three independent coverage clusters (C1, C2, C3) that converged on the hybrid.
Policy version: 1
Root invocation ID: mp-mts-20261219-1427
Reopen triggers: a documented caller that includes non-test paths.
```

**AR-14:**
```text
Authority: AI — delegated by --auto-design
Eligibility: selection algorithm detail inside goal item 1.
Objective: the exemption keeps exactly the groups that can execute the included file.
Decision: the `included` reason is added to group G for an included path only when G's `tests` glob matches it, or G has no `tests` array and its `sources` glob matches. Only groups carrying `included` are exempt from tier deferral. A group matched by the include only through `sources` (while having a `tests` glob) gets `direct-source` and stays subject to tier deferral.
Evidence: bin/lib/test-selection.mjs:270-275 adds `included` on any match; AR-13 coverage rule.
Rejected alternatives: exempt every matched group — pulls release-tier groups that merely list the path as a source into the task gate.
Strongest counterargument: none material; consistent with AR-13.
Confidence: High.
Hardening: in-context.
Policy version: 1
Root invocation ID: mp-mts-20261219-1427
Reopen triggers: AR-13 reopens.
```

**AR-15:**
```text
Authority: AI — delegated by --auto-design
Eligibility: CLI control flow inside goal item 4.
Objective: no reachable `run` path exits 0 with an uncovered include.
Decision: `commandRun` checks the CLI `--include` list for this invocation. A mode `none` result (fresh or loaded with `--selection`) returns "no tests required" only when no include was passed; with includes it continues with an empty command list, so the check reports every include as uncovered. The check runs on the final command list after `--group` filtering. Includes are per-invocation: they are not stored in selection JSON, and a sharded `--group` run that passes an include owned by another shard fails by design (documented). CI shards do not pass `--include` (skills/organize-tests/references/ci-github-actions.md:58).
Evidence: bin/codeops-test.mjs:450-491.
Rejected alternatives: storing includes in selection JSON — adds a new contract field and shard semantics beyond M scope; usage error for --selection + --include — blocks a valid replay.
Strongest counterargument: a CI job could forget to forward includes and lose the guarantee.
Confidence: Med-High — includes are an exec-plan concept, not used by CI.
Hardening: merged from C1, C2, C3, C4.
Policy version: 1
Root invocation ID: mp-mts-20261219-1427
Reopen triggers: a CI recipe that forwards --include to shards.
```

**AR-16:**
```text
Authority: AI — delegated by --auto-design
Eligibility: user-facing diagnostic text for an approved behavior (no new behavior).
Objective: an uncovered include is recognisable as a selection/map problem, not an implementation failure.
Decision: each uncovered path yields one failed result entry `{ id: "include", tail: "include.uncovered: <path> (no selected command runs this file; check the path exists and matches a group's tests glob, and do not filter its group out with --group)" }`. `run` prints `owed:` lines from deferred entries with non-empty `changedTests` (one line per path: `owed: <path> (<group>) at <nextGate>`) before the PASS/FAIL line unless `--quiet`. Missing `nextGate`/`changedTests` fields in an older selection file are treated as absent/empty.
Evidence: bin/codeops-test.mjs:513-557; _shared/test-selection.md:84 says a failing spec means the implementation is wrong, so the hint must point elsewhere.
Rejected alternatives: docs-only remediation — agents read run output first.
Strongest counterargument: a group literally named `include` would share the label; the tail still disambiguates.
Confidence: High.
Hardening: in-context.
Policy version: 1
Root invocation ID: mp-mts-20261219-1427
Reopen triggers: a map with a group named `include`.
```

**AR-17:**
```text
Authority: AI — delegated by --auto-design (necessary correction, not scope expansion)
Eligibility: documentation consistency for the behavior AR-12 already documents.
Objective: every shipped statement of the include/deferred contract says the same thing.
Decision: also update `standards/coding-standards.md` prime directive 5 (the compact copy of the same rule) and `_shared/test-selection.md` §Evidence (add `included`, next gate and owed tests).
Evidence: standards/coding-standards.md:49-52 duplicates standards/coding-standards-full.md:89-92; _shared/test-selection.md:88-96.
Rejected alternatives: leave the drift.
Strongest counterargument: goal named only the full standards file.
Confidence: High.
Hardening: in-context.
Policy version: 1
Root invocation ID: mp-mts-20261219-1427
Reopen triggers: none.
```

**AR-18:**
```text
Authority: AI — delegated by --auto-design
Eligibility: performance reporting detail.
Objective: the task budget reflects what the task gate actually runs.
Decision: `budgetFor` sums task-tier groups plus groups kept outside the gate's tiers by the include exemption. Budget status remains advisory and never drops a group.
Evidence: bin/lib/test-selection.mjs:127-139.
Rejected alternatives: warning-only; leave unchanged (budget reads within-target while an e2e group runs).
Strongest counterargument: a release-tier include will often show over-budget.
Confidence: High.
Hardening: in-context.
Policy version: 1
Root invocation ID: mp-mts-20261219-1427
Reopen triggers: none.
```

**AR-19:**
```text
Authority: AI — delegated by --auto-design
Eligibility: testing strategy; conservative tiebreak per user instruction.
Objective: an included spec runs with its group's full contract.
Decision: a kept slower-tier group runs its whole `{tests}` set and its `requires` probes, exactly as at its own gate; a missing requirement fails visibly (`requires.missing`). Documented in _shared/test-selection.md.
Evidence: bin/lib/test-selection.mjs:144-160; bin/codeops-test.mjs:499-525.
Rejected alternatives: narrowing `{tests}` to the included files — a new per-gate expansion mode, more machinery, and it changes ST-60's "whole group" contract.
Strongest counterargument: a plan whose spec lives in an e2e group pays the e2e cost on every task.
Confidence: Med-High.
Hardening: in-context.
Policy version: 1
Root invocation ID: mp-mts-20261219-1427
Reopen triggers: user reports task-gate cost from a kept slow group.
```

**AR-21 (preflight PF-002) and AR-22 (preflight PF-005):**
```text
Authority: AI — delegated by --auto-design
Eligibility: failure-classification algorithm inside goal item 4; keeps the modification set (no exec-plan edit), so no reserved scope expansion.
Objective: existing required tests are never skipped silently, while multi-phase plans whose later spec files do not exist yet keep working.
Decision: an included path is classified with the tracked/untracked file list and the baseline diff's deleted paths:
  - present (in the file list) → required: it must be executed (AR-13 coverage rule; mode full covers it);
  - deleted relative to the baseline → required and never coverable: `include.uncovered: <path> (deleted ...)` in every mode, including full;
  - absent and not deleted (not created yet, misspelled, or gitignored) → not required: `run` prints `include.not-created: <path> (not found among tracked or untracked files; not run)` before the final line, without failing. "Deleted" includes the old side of a rename or copy that is no longer in the file list; when the baseline cannot be resolved the run already falls back to the full suite and the deleted check is unavailable (preflight PF-008, PF-009, PF-011).
  The selector adds the `included` reason (tier-deferral exemption) only for present paths when a file list is given; an absent include still counts as a changed path as before.
  `findUncoveredIncludes` gains `files` and `deleted` inputs and returns `{ uncovered, notCreated }`.
Evidence: skills/exec-plan/execution-protocol.md:111-113 passes every declared spec file each task; bin/lib/test-selection-changes.mjs collectChanges returns `deleted`; bin/codeops-test.mjs listTrackedFiles.
Rejected alternatives: editing exec-plan to pass only existing files — outside the confirmed modification set and a skill-contract change (reserved); failing every absent include — breaks every multi-phase plan before its later specs exist.
Strongest counterargument: a misspelled include is only a visible note, not a failure.
Confidence: Med-High — would change if misspelled includes prove common in practice.
Hardening: independent preflight auditor raised the gap; resolution checked against exec-plan's include flow.
Policy version: 1
Root invocation ID: mp-mts-20261219-1427
Reopen triggers: the user wants exec-plan to filter includes instead; evidence of misspelled includes passing unnoticed.
```
