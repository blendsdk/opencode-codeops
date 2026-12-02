# Preflight Report: Remove the Local Discovery Page and Its Agent Tools

> **Audit target**: `plans/remove-discovery/` (all documents) at commit `bdf55fc`
> **Context documents**: `requirements/RD-12-remove-discovery.md`; `requirements/00-ambiguity-register.md` rows 129–131; `AGENTS.md`; the code
> **Mode**: strict scope · `--auto-design` (root `rd12-20261202-01`, policy version 1) · `--auto-effort` (high requested; effort variants unavailable to subagents)
> **Independence**: five fresh-context auditor dispatches, one per dimension cluster (① soundness, ② grounding, ③ delivery, ④ risk, ⑤ fit); uniform model
> **Status**: ✅ PREFLIGHT PASSED — all 17 findings resolved (iteration 2 below)
> **CodeOps Artifact Schema**: 1

⚠️ SAME-SESSION REVIEW — the plan was authored in this session. Independence comes from the five
fresh-context auditors and the fresh iteration-2 re-scan; consider a new-session audit if more
independence is wanted.

## Codebase Context Summary

The auditors verified the plan's line citations (`plugin/index.ts`, the schema, `codeops_repo.py`
validator, the skills, README, `.gitignore`, `install-skills.mjs`, the dependent suites), the
`--include` flag (`bin/codeops-test.mjs:51,166`), the full-setup harness
(`plugin/progress-server.spec.test.mjs:238-259`), the validator text (reproduced), the lockfile
graph (no non-UI dependent of the eight packages), the `npm pack` payload (173 files, ~4.4 s), and
the test-map fragments. Every RD-12 FR and AC maps to a task and a proof; no scope creep.

## Findings

| PF | Severity | Dimension | Finding | Source | Resolution |
|----|----------|-----------|---------|--------|------------|
| PF-001 | 🟠 MAJOR | Ordering / Contradiction | Removing the schema key in Phase 1 breaks `scripts/discovery-toggle.spec.test.mjs` (the toggle writes `discovery` through `write-config`, `scripts/codeops_config.py:384`) and the shipped scaffold (`scaffold.md:49`) until Phase 2; Phase 1 cannot verify green | ①PA-001, ③PA-001, ④PA-001 | Schema removal, ST-3, ST-6, the fixture change, and IT-3 move to Phase 2; task 2.2.1 removes the schema key, the toggle and its test, and the scaffold key together (AR-5) |
| PF-002 | 🟠 MAJOR | Ordering / Codebase alignment | Task 1.2.1 deletes `discovery-ui/` while `typecheck`, `prepack`, `build:discovery`, and the `discovery.ui` group (still selected as a dependent) call it until 1.2.3; the `!` commit would be red | ②PA-001, ③PA-002 | Task 1.2.1 also removes every build caller, the map group, `files`, and `.gitignore`; 1.2.2 is only `npm uninstall` (AR-3) |
| PF-003 | 🟠 MAJOR | Edge cases / Ambiguity | The setup-codeops cleanup contradicts the "stop and change nothing" rules (`scaffold.md:27-29`) and leaves other stop outcomes undefined; it would suggest analyze-project on every run without a block | ④PA-002, ①PA-005 | Cleanup edits only `AGENTS.md`; runs on every layout outcome except `--dry-run` (report), the non-git refusal, and a declined migration; silent when nothing to remove; suggestion only for malformed markers with the line present; scaffold stop rules say "change nothing under `codeops/`" (AR-2) |
| PF-004 | 🟠 MAJOR | Edge cases | A symlink rule in analyze-project would be a new refusal for linked `AGENTS.md` files or dead prose | ④PA-003 | Symlink rule only in setup-codeops; analyze-project never renders the line and drops it through its existing managed-section replacement (AR-2) |
| PF-005 | 🟡 MINOR | Edge cases | "Every copy inside" reached the owned `CODEOPS-TESTING` sub-block; "dominant line ending kept" conflicted with byte preservation | ④PA-004 | Never inside owned sub-blocks; only the line and its terminator are removed (AR-2) |
| PF-006 | 🟡 MINOR | Security | ST-1 did not isolate `TMPDIR`/`HOME` or restore the environment (`plugin/index.ts:271-275`, `:145`) | ④PA-005 | ST-1/AR-15 isolate `TMPDIR`, `HOME`, `CODEOPS_DATA_DIR`, and the port, and restore env |
| PF-007 | 🟡 MINOR | Ordering | `scripts/discovery-content.spec.test.mjs` pins text 2.2.1 removes but was deleted only in 2.2.2 | ③PA-003 | Deleted, and its `content.json` entry swapped, in task 2.1.2 (AR-16) |
| PF-008 | 🟡 MINOR | Testability | The Fallback/Security sentences, the setup-codeops "discovery toggle" mentions, and `source DQ/AR` matched no absence term; `kind=` was overly generic | ⑤PA-001, ④ out-of-cluster | ST-11 adds `Discovery is unavailable`, `local-only binding`, `discovery toggle`, `DQ/`; `kind=` narrowed to `kind=plan`/`kind=requirements` |
| PF-009 | 🟡 MINOR | Testability | `npm ls react esbuild` exits 1 when neither is installed | ⑤PA-002 | IT-1 states `(empty)` with exit 1 as the expected result |
| PF-010 | 🟡 MINOR | Testability | "`CODEOPS-SPECIALISTS` unchanged" is not checkable by a permanent test | ⑤PA-003 | Dropped from ST-17; checked by `git diff` in task 2.3.1 |
| PF-011 | 🟡 MINOR | Consistency | The recorded Step 1.1 task-verify evidence named the wrong groups | ①PA-002, ②PA-002 | Re-recorded from `select` (`plugin.runtime`, `scripts.tooling`, dependent `discovery.ui`) |
| PF-012 | 🟡 MINOR | Consistency | The slice table and 02 Relevant Files misstated group ownership and listed `plugin.json` as edited | ①PA-003, ②PA-003 | Table rebuilt from the real fragments; `plugin.json` dropped |
| PF-013 | 🟡 MINOR | Consistency | Coverage counts (23/17), the C3 row, the source note, and the confidence lists disagreed with the rows | ①PA-004 | Recounted: 22 candidates, 15 merged rows; AR-8 added to C3; lists completed |
| PF-014 | 🟡 MINOR | Ambiguity | "The Phase 1 implementation commit" was ambiguous with per-task commits and the commit-modes type rule | ①PA-006 | AR-24 names task 1.2.1's commit, its subject override, and the `--no-commit` case |
| PF-015 | 🟡 MINOR | Codebase alignment | Swapping `discovery`→`metrics` at `codeops_config.spec.test.mjs:478` duplicates a key | ②PA-004 | Delete at `:478`; `metrics` only at `:625`/`:648` (AR-8) |

Observations fixed in passing: the stray AR-13 reference in Step 1.1; the register now states that
AR-129…131 belong to the requirements register.

## Resolution ledger

Every resolution above is an eligible technical decision under `--auto-design` (implementation
sequencing, testing strategy, and the mechanism of an RD-fixed behavior); none waives risk, changes
product scope, or uses reserved authority. Fixes were applied because the `deliver RD-12` directive
authorizes the delivery chain. Register rows AR-2, 3, 5, 8, 15, and 24 were revised in place.

## Iteration 2

A fresh-context auditor verified every resolution across all eight plan documents, the
verify-green state after each implementation task (with file:line evidence), and re-scanned the 13
dimensions. Verdict: PF-001…PF-015 resolved; no new critical or major finding.

| PF | Severity | Finding | Resolution |
|----|----------|---------|------------|
| PF-016 | 🟡 MINOR | `02-current-state.md` still described a removal rule in both skills (leftover from PF-004); and the Phase 2 content oracle spans 2.2.1–2.2.3, so per-task verify of those tasks was undefined | 02 now matches AR-2; Step 2.2 states that 2.2.1–2.2.3 are verified together by 2.2.4 and promoted/committed in order when it is green |
| PF-017 | 🔵 OBSERVATION | The `!` commit (1.2.1) would still fail ST-4's dependency assertions until `npm uninstall` | Folded `npm uninstall` into 1.2.1 so the breaking commit is fully green; Phase 1 now has 7 tasks (20 total) |

**Final verdict:** ✅ PREFLIGHT PASSED — all 17 findings resolved; 0 critical/major open.
