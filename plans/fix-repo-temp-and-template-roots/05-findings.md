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
| Verification boundary | Specification authoring is verified against the approved contract and expected-red run, not a green product gate. Only the declared provenance file ran for red evidence; implementation and full phase verification remain pending |
| Review independence | Uniform-effort; fresh author context, no verified model or applied-effort diversity |
| Temporary storage | `CODEOPS_TMPDIR` unset; preferred `/tmp/opencode` is not writable by this user; standalone tooling uses an owned OS-temp directory |
| Deferred | Implementation hardening, specialist/correctness review, final full phase gate and later-phase acceptance |

The user selected `--auto-commit` after task 1.1.1: verified green changes may be committed
and pushed under the executor protocol. Expected-red specification work waits for a green
implementation gate. No tracker mutation is authorised. Repo integration is absent.
