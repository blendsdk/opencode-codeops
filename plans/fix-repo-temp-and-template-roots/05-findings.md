# Execution findings: repository-local scratch and installer template roots

> **CodeOps Artifact Schema**: 1

## Phase 1 evidence

| Item | Evidence |
|---|---|
| Entry gate | Required documents present; schema 1; all 12 ambiguities resolved; preflight iteration 2 passed with all six findings resolved; parser reports 19 tasks and no problems or warnings |
| Scope | Strict; package-first provenance and required-template preflight in the existing installer; no additional subsystem |
| Baseline tree | `1c514fde5c54ba4512af32a0630a16fd251c69d8`; clean worktree before execution metadata updates |
| Test map | `node bin/codeops-test.mjs check --strict`: `map ok`; phase specification belongs to `scripts.tooling` |
| Existing installer baseline | `node --test scripts/install_agents.spec.test.mjs scripts/install_agents.impl.test.mjs`: 78 passed, zero failed/skipped |
| Static baseline | `npx tsc --noEmit`: passed |
| Roadmap | T-14 advanced to Executing; counter-sync engine reports all counters in sync |
| Specification authorship | Fresh-context generic agent substitutes for unavailable `spec-test-author`; implementation reads forbidden; expectations derive from the approved specification |
| Authored oracle | `scripts/install-agent-root.spec.test.mjs`: 300 lines, 39 black-box cases covering catalog and both specialist kinds; syntax check passed; documentation and artifact-reference self-check clean |
| Initial oracle validation | `node --test scripts/install-agent-root.spec.test.mjs`: expected exit 1, all 39 cases failed, zero passed/skipped. Source preference/notice, invalid-local refusal, required-input preflight, invocation/link handling, deterministic check/dry-run and non-template command behavior remain unimplemented. No pre-existing passing case to explain |
| Dedicated red evidence | Task 1.1.2 repeated exactly `node --test scripts/install-agent-root.spec.test.mjs`: exit 1; 39 tests, 39 failed, zero passed/skipped. Expected-red counts verified, owned log deleted; no implementation change |
| Targeted implementation green | `node --test scripts/install-agent-root.spec.test.mjs scripts/install_agents.spec.test.mjs scripts/install_agents.impl.test.mjs`: 117 passed, zero failed/skipped; generated golden and ownership regressions retained |
| Task selection | `node bin/codeops-test.mjs select --gate task --baseline 1c514fde5c54ba4512af32a0630a16fd251c69d8 --include scripts/install-agent-root.spec.test.mjs`: `scripts.tooling` selected; other four groups deferred. Auto-push requires the full gate instead |
| First full-gate attempt | `npm run verify`: type-check passed, 1,477/1,479 tests passed, two failed. New Unreleased changelog lacked the existing required Added heading; corrected without changing the oracle. Unchanged issue-pagination case returned truncated JSON near 1 MiB |
| Failure isolation | Changelog content suite: 7 passed. Isolated issue-pagination case: 1 passed. `git diff --exit-code <phase-baseline> -- scripts/codeops_repo_issues.spec.test.mjs scripts/codeops_repo_fixtures.mjs scripts/codeops_repo.py` clean. No unrelated adapter/fixture edits; full gate must be repeated |
| Repeated full gate | `npm run verify`: passed type-check, all tests with zero failures/skips, and version parity 4.0.1. The unrelated pagination failure did not recur; no adapter/fixture changes were needed. Implementation documentation and artifact-reference self-check clean |
| Implementation checkpoint | `4b6d85c` committed and pushed to `origin/main` under the user's `--auto-commit` choice; no CI watch because repo integration is absent |
| Implementation hardening | Seven focused probes cover directory/input link cycles, filesystem failures, one read per template, cached render stability and check-mode specialist preflight. The first run exposed an opened descriptor not closed when reader construction failed; fixed the implementation, not the oracle |
| Hardening green | `node --test scripts/install-agent-root.spec.test.mjs scripts/install-agent-root.impl.test.mjs scripts/install_agents.spec.test.mjs scripts/install_agents.impl.test.mjs`: 124 passed, zero failed/skipped. Repeated `npm run verify`: passed type-check, all tests and version parity. Documentation self-check clean |
| Hardening checkpoint | `25d7534` committed and pushed to `origin/main` |
| Verification boundary | Specification authoring was verified against the approved contract and expected-red run, not a green product gate. Later green runs and the full phase gate are recorded separately |
| Review independence | Uniform-effort; fresh author context, no verified model or applied-effort diversity |
| Temporary storage | `CODEOPS_TMPDIR` unset; preferred `/tmp/opencode` is not writable by this user; standalone tooling uses an owned OS-temp directory |
| Deferred | Phase 2 repository scratch, Phase 3 default effort and mandatory installed-package/live-host acceptance |

## Phase 1 review decisions

| Item | Severity / gate | Evidence | Decision and result |
|---|---|---|---|
| RV-001 | MAJOR | New custom preflight called `parse_brief` before the existing regular-file check in `run_custom`; a FIFO brief hung instead of the baseline's clean refusal | User selected “Fix both”; fixed with a regular-file check and bounded subprocess regression. Single re-review passed |
| RV-002 | MINOR | Directory containment rejected equality with the package root, refusing the baseline-compatible `agent-templates -> .` layout | User selected “Fix both”; fixed while retaining escape rejection. Single re-review passed |
| FS-001 | File-size decision | Independent judge: `scripts/install_agents.py`, 1,464 lines, 700 signal, no hard maximum, 13 recent/total commits. Brief validation (104–414) changes independently; proposed extraction retains installer APIs | User selected “Keep whole”: split declined for this plan; no new module, wrappers or fixture changes |
| SR-001 | MINOR | Required specialist reproduced CWD-dependent fallback selection with a relative `CODEOPS_PLUGIN_ROOT` | User selected “Fix both” in the specialist batch; relative fallback now rejected with absolute-path advice. Single re-review passed |
| SR-002 | MINOR | Check preflight required templates for missing/hand-authored specialist outputs that `run_check` never compares, replacing ordinary statuses with an error | User selected “Fix both” in the specialist batch; preflight now matches actual comparison eligibility. Single re-review passed |

Split preview: `scripts/install_agents_briefs.py` would hold brief validation/sanitization,
its error type and related constants. The existing installer would retain the literal role map,
re-export compatibility APIs and pass catalog-role names through wrappers. Copied-package test
fixtures currently copy only the installer (`scripts/install-agent-root.spec.test.mjs:45–49`),
so the extraction also needs explicit fixture-scope approval while preserving every oracle.
The planning baseline kept this file whole for the bounded fix; no extraction is currently
authorised. Specialist review returned two minor findings; its 124 targeted tests passed and
leading generated bytes were independently confirmed as `b'---\\n'`. Reviewer scratch was cleaned.

The user enabled `--auto-design` during the review follow-up. It applies prospectively to this
execution chain (`exec-plan-ses_daf63a950ffeVBhrnav665m7Ij`, policy version 1), not as a repository
default. Existing explicit fix approvals, keep-whole decision, strict scope and auto-commit/push
permission are unchanged. Complexity, scope and risk acceptance remain reserved.

Review regression red: the implementation suite had 11 tests, 6 passed and 5 failed before the
approved corrections. These cover the FIFO brief, package-root directory link, relative
fallback, and two check-status/unused-template cases. Specification oracles were not changed.

Review-fix green: all 128 targeted installer tests passed, zero failed/skipped. Source
documentation self-check is clean. The keep-whole row was refreshed at 1,477 lines using the
user's unchanged decline reason.

## Phase 1 final gate

| Check | Result |
|---|---|
| Correctness re-review | RV-001/RV-002 fixed; no remaining fix-diff findings. Focused 11-test suite passed, zero failed/skipped |
| Required specialist re-review | SR-001/SR-002 resolved; RV fixes also verified; no findings. Provenance/hardening 50-test run passed, zero failed/skipped |
| Re-review artifact fallback | Snapshot diff rejected the abbreviated fix baseline `25d7534`; both reviewers independently inspected the actual Git diff from resolved commit `25d75342ade984d30b6fb58e96bdfc942772711f`. No third review or source change |
| Full phase gate | `npm run verify`: passed type-check, all tests with zero failures/skips, version parity 4.0.1 |
| Map and roadmap | Strict test-map check passed; roadmap counters in sync; T-14 remains Executing because Phases 2–3 are incomplete |
| Size | Current keep-whole row at 1,477 lines reflects the user's explicit split decline. Specification 300 lines and implementation suite below the 300-line signal. No skipped paths |
| Architecture | No new module or architecture surface; no architecture-document change required for this bounded provenance correction |

| Finding | Phase | Severity | Area | Ruling |
|---|---|---|---|---|
| RV-001 | 1 | MAJOR | installer-preflight | fixed |
| RV-002 | 1 | MINOR | source-links | fixed |
| SR-001 | 1 | MINOR | environment-fallback | fixed |
| SR-002 | 1 | MINOR | check-preflight | fixed |

The user selected `--auto-commit` after task 1.1.1: verified green changes may be committed
and pushed under the executor protocol. Expected-red specification work waits for a green
implementation gate. No tracker mutation is authorised. Repo integration is absent.
