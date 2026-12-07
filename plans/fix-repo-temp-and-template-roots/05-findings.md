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

## Phase 2 entry evidence

| Item | Evidence |
|---|---|
| Phase 1 handoff | Review/decision follow-up `6d3cb6e` committed and pushed; working tree was clean before Phase 2 metadata |
| Baseline tree | `e5200eb273c2f87632700383c4f950107e7bf7de` |
| Entry gate | Phase 1 verified with required specialist review; no unresolved major finding; strict scope and original minimal design retained |
| Runtime API clarification | AR-13 records eligible delegated naming/error representation for the existing repository helper; 03-01 pins signatures before independent test authoring. No new module or subsystem |
| Legacy baseline | `node --test bin/tmp-hygiene.impl.test.mjs bin/reasoning-effort.spec.test.mjs scripts/effort.spec.test.mjs`: 48 passed, zero failed/skipped. These demonstrate the old contract, not the new repository binding |
| Host boundary | Official V2 server-plugin documentation and installed SDK declarations rechecked: shell hook has CWD/env but no session ID; context hook has session ID but no directory; `ctx.location` is instance-scoped, not every session's location |
| Specification authorship | Fresh generic fallback authors only the two ST-6–13 core/security specification files; forbidden to read temp/effort/plugin/Python implementation logic |
| Core/security oracle | `bin/repository-tmp.spec.test.mjs`: 18 cases, 280 lines. `tests/security/security.repository-scratch.spec.test.mjs`: 24 cases, 247 lines. Syntax and documentation/artifact-reference self-checks passed; no new implementation was written |
| Initial core/security red | `node --test bin/repository-tmp.spec.test.mjs tests/security/security.repository-scratch.spec.test.mjs`: 42 tests, 36 failed, 6 passed, zero skipped. Missing new APIs and the old positional base contract fail as expected |
| Pre-existing core/security passes | Three conflicting-ignore preservation cases and three read-only parent cases pass because the old helper throws on the new context object before filesystem access. They are rejection guards, not evidence that repository validation, ignore provisioning or permission handling is implemented |
| Selection fails closed | `node bin/codeops-test.mjs select --gate task --baseline e5200eb273c2f87632700383c4f950107e7bf7de --include bin/repository-tmp.spec.test.mjs --include tests/security/security.repository-scratch.spec.test.mjs`: full `npm run verify`, reason `unknown-path` for the new security specification. No map expansion or skipped security test |
| Binding/CLI oracle | Fresh independent author created `plugin/repository-effort.spec.test.mjs` (384 lines) and extended `scripts/effort.spec.test.mjs` (360 lines). All five existing CLI expectations retained; only approved obsolete root fixtures/argument forms changed. Existing non-Git authority and initially unavailable storage cases added before validation |
| Initial binding/CLI red | `node --test plugin/repository-effort.spec.test.mjs scripts/effort.spec.test.mjs`: 22 tests, 19 failed, 3 passed, zero skipped. Both syntax checks and documentation/artifact-reference self-checks passed |
| Pre-existing binding/CLI passes | Outside-directory rejection, existing non-Git authority rejection and the invalid-context matrix pass because the old CLI rejects the new `--root` option. They do not prove the new independent-root validation |
| Specification size signals | The two binding/CLI files exceed 300 lines and remain immutable oracles; author recommended keep-whole around one boundary/private fixtures. Independent six-evidence assessment remains required at phase end; no split or registry change performed |
| Initial hygiene validation | Both syntax checks passed. `node --test plugin/temp-lifecycle.spec.test.mjs scripts/hygiene-content.spec.test.mjs`: 59 tests, 26 failed, 33 passed, zero skipped; no Phase 2 implementation edits |
| Hygiene oracle-authoring correction | Before final validation, the primary found missed old fallback/blanket-repository wording and an unwarranted heading-only assumption in specialist hygiene extraction. Independent author is strengthening detection and accepting the approved heading-or-footer representation. This changes neither accepted behavior nor any implemented source; no default-effort assertion is added |
| Final hygiene oracle validation | The independent author corrected detection/extraction and added positive/negative controls before implementation. Both syntax checks passed. Lifecycle/hygiene specification run: 61 tests, 47 failed, 14 passed, zero skipped. Existing schema, ownership, protocol-link and generation-parity contracts explain the passes; old runtime fallback/sweep clauses now fail |
| Hygiene test scope | Lifecycle suite is 125 lines; hygiene suite is 348 lines and awaits independent phase-end size assessment. No default-on/Phase 3 assertion, instruction edit or generated output edit was introduced |
| Combined declared-spec red | `node --test bin/repository-tmp.spec.test.mjs tests/security/security.repository-scratch.spec.test.mjs plugin/repository-effort.spec.test.mjs scripts/effort.spec.test.mjs scripts/hygiene-content.spec.test.mjs plugin/temp-lifecycle.spec.test.mjs`: 125 tests, 102 failed, 23 explained pre-existing passes, zero skipped; exit 1. No Phase 2 implementation edits preceded this run |
| Superseded legacy assertions | OS-temp base-string fixtures and `opencode/codeops` suffixes; sanitising unsafe/missing IDs into a shared path; age-only sweep APIs/deletion expectations; Python fixture calls without independent `--root`; shipped blanket repository bans/runtime OS fallback/seven-day cleanup wording. Only these accepted-contract changes may migrate |
| Preserved legacy assertions | Provider mappings, marker/runtime/routing precedence, explicit-only canonical max, schema/allowlists/atomicity, malformed/oversized/non-regular refusal, outside-target preservation, ownership/frontmatter/determinism and unrelated generation guards. Installed mismatch/live-host evidence remains Phase 3 work |
| Core implementation green | Repository helper/declarations, Python independent-root guard and atomic operations, and setup-scoped plugin export/read/trace binding implemented. Core/security/plugin/Python slice: 64 passed, zero failed/skipped. TypeScript check passed |
| Coordinated propagation | Migrated only superseded path/sweep fixtures; updated canonical hygiene, standards, active root/fallback examples, 20 skill hygiene footers and 14 template blocks. Added anchored package ignore rule and scoped README/compatibility release notes; default effort activation is unchanged |
| Canonical regeneration | Checkout generator produced 12 packaged roles in an ordinary owned external project; copied only generated artifacts and executor golden. Refreshed all managed local catalog copies and the existing specialist through the generator. `--check`: OK, 12 default/1 custom; dry-run succeeded; script/template digests unchanged; regeneration fixture cleaned |
| Coordinated inner loop | First 336-test affected run: 333 passed; one fixture still joined the old string base and two documentation wording checks failed. Corrected that fixture and plain-language wording, without altering new oracles. Follow-up hygiene/lifecycle/reader run: 85 passed, zero failed/skipped |
| First coordinated full gate | `npm run verify`: type-check passed; 1,595 tests, 1,591 passed, 4 failed, zero skipped. Existing installed-link check rejected a Markdown fragment as filename; corrected the in-scope reference to a file link plus explicit section name |
| Scope blocker | AR-14 records two necessary paths not named in the implementation set: `codeops/test-map/bin.json` needs ownership of the new security specification (two full-gate failures); `scripts/issue-capture-content.spec.test.mjs:724` still requires the superseded age-sweep phrase (one failure). User scope approval required; neither file changed |
| Scope correction approved | User selected “Approve both (Recommended)”. Added only the explicit security test path to the existing `bin.runtime` group and replaced only the obsolete age-sweep expectation. All privacy assertions retained; no new group or support framework. Plan scope/testing notes updated before resuming |
| Coordinated task full green | Approved correction/installed-link suites: 92 passed. Final `npm run verify` repeated after documentation/import self-check: type-check passed, all 1,595 tests passed, zero failures/skips, version parity 4.0.1. Strict map check passed. Whole-task implementation is verified; Phase 2 hardening and independent reviews remain |
| Coordinated checkpoint | `52535bd` committed and pushed; conventional breaking-change trailer records required root-context/helper compatibility without changing the product version |
| Implementation hardening | New Python/plugin probes plus migrated temp-helper identity probes cover cleanup failure, clear failure, JSON schema typing, permissions changing before status, private files, same-root setup isolation and replaced-runtime refusal |
| Hardening fixes | Observed red before correcting Python's boolean/numeric-schema equality and returning exit 2 when storage becomes unusable before status reads. No specification expectation changed |
| Hardening green | All 15 focused implementation tests passed, zero skipped. Full `npm run verify`: type-check, all 1,603 tests, zero failures/skips and version parity 4.0.1 passed. Documentation self-check clean; independent phase review remains |
| Hardening checkpoint | `1280555` committed and pushed |

## Phase 2 file-size gate

| File | Lines | Independent verdict | Action |
|---|---:|---|---|
| `plugin/repository-effort.spec.test.mjs` | 384 | keep-whole: shared private real Git/Python/host fixtures and cleanup | Helper-recorded keep-whole |
| `scripts/effort.spec.test.mjs` | 360 | keep-whole: one CLI contract with shared fixtures and cleanup | Helper-recorded keep-whole |
| `bin/reasoning-effort.spec.test.mjs` | 452 | split: pure/provider/storage sections have independent histories and private storage fixtures need not be shared | Immutable specification; no split or registry change during this plan. Offer follow-up at plan end |
| `scripts/hygiene-content.spec.test.mjs` | 348 | split: root-example assertions have a small independent seam | Immutable specification; no split or registry change during this plan. Offer follow-up at plan end |
| `bin/lib/reasoning-effort.mjs` | 739 | split: trace transport at lines 223–275 is independently changeable | User agreed with the recommendation to keep whole for this bounded fix; no source extraction |

The source split preview is `bin/lib/reasoning-effort-trace.mjs` containing
`isEffortTraceEnabled`, `sessionEffortTracePath` and `appendEffortTrace`, with explicit re-exports
from the original module to preserve every public import. No shared private state needs moving;
state reading and provider resolution remain in the original file. This is a proposed
behavior-neutral refactor, not authorised implementation. The planning baseline excluded
file-size-driven restructuring; keeping the file whole for this bounded change is also viable.
All five judges supplied concern ranges, change/reuse evidence, split cost, nesting/function
complexity and history. No paths were skipped. The user replied “I agree. proceed until all tasks
are done” to the explicit keep-whole recommendation, declining the trace extraction for this plan.
Independent quality reviews and Phase 3 real-host acceptance remain pending.

## Phase 2 review decisions

| Finding | Severity | Decision |
|---|---|---|
| RV2-001 / SR2-001 | MAJOR | Both reviewers reproduced the parity oracle's dependency on ignored local installation state. AR-15 selects a canonical owned fixture, preserving all byte assertions and checking present local copies. Fix and single re-review pending. |
| SA2-001 | MINOR | Empty Python `--root ""` implicitly selected CWD. Added all-command unchanged-state regression, observed red (clear deleted fixture state), then rejected empty input before path conversion. No contract change. |
| CA2-001 | MAJOR | Runtime redirect during final Git check created an outside trace file. Red reproduced; final descendant/identity checks now reject before open. |
| CA2-002 | MAJOR | Python replaced foreign regular-directory state after allocation-time replacement. Red reproduced; command identity is now checked after allocation, before replacement and during cleanup. AR-16 records bounded mechanism. |
| CA2-003 | MINOR | Missing runtime was mistaken for absent state during clear. Red reproduced; directory validation now remains outside the absent-state handler. |

Review-fix targeted gate: 136 tests passed, zero failed/skipped. Includes all declared core,
security, binding, Python and hygiene specifications plus helper/Python hardening.

## Phase 2 final gate

| Check | Result |
|---|---|
| Correctness and required specialist single re-reviews | RV2-001 / SR2-001 resolved; no findings |
| Security single re-review | SA2-001 and replacement fixes clear; 16 targeted tests passed |
| Concurrency single re-review | CA2-001/002/003 resolved; three bounded attack regressions passed |
| Clean checkout | Owned copy of tracked current files, without ignored catalog installation: all 56 hygiene tests passed |
| Full gate | `npm run verify`: type-check, 1,607 tests passed, zero failed/skipped, version parity 4.0.1 |
| Size | Existing keep-whole decisions retained; hygiene fixture correction adds no concern beyond the recorded immutable-spec follow-up. No skipped paths |
| Independence | Fresh review contexts, inherited model/effort; uniform-effort, no verified diversity claim |
| Architecture | No new module or service; bounded identity checks in existing helpers. No techdocs exist |
| Remaining evidence | Phase 3 policy and real-host/installed-package acceptance are not yet verified |

## Phase 3 entry

Phase 2 checkpoint `99c0ba8` pushed. Baseline tree
`65cba62559f506a688e4124bbfe22acd8943b78c`; strict scope and existing instruction-only design.
Independent specification authoring precedes policy implementation.

| Phase 3 specification check | Evidence |
|---|---|
| Authorship | Fresh generic fallback authored only `scripts/automatic-effort-defaults.spec.test.mjs`, 262 lines, from approved contracts without reading active implementation Markdown |
| Red | Dedicated `node --test scripts/automatic-effort-defaults.spec.test.mjs`: 56 cases, 45 expected failures, 11 passes, zero skips; exit 1 |
| Explained passes | Detector controls, retained forced-level behavior, unsupported-skill control, thorough/max policy, seven-skill membership and negative wording scans |
| Validation | Syntax and junior-readable documentation self-check passed. No implementation policy changed before observed red; provider and precedence oracles preserved |

| Default policy implementation | Evidence |
|---|---|
| Changes | Seven skill blocks now default on; default/bare and forced phase lifecycle separated; opt-out contributes no state or automatic markers; shared, quality, coverage, routing, execution, current FR-13 and release guidance aligned |
| Focused green | New oracle plus reasoning/disclosure/coverage/hygiene regressions: 151 passed, zero failed/skipped |
| Full green | `npm run verify`: type-check, all 1,663 tests passed, zero failed/skipped, version parity 4.0.1 |
| Documentation | Junior-readable content/self-check and unchanged-provider/precedence boundaries confirmed; no parser, transport or new runtime mechanism |
| Acceptance preparation | Packed and npm-installed a real isolated package; two fixture repositories plus linked worktree. Existing shared service selected an older global plugin, so acceptance uses a private actual OpenCode 2.4.5 server with an isolated config directory. User-global configuration remains untouched |

| Phase 3 hardening | Evidence |
|---|---|
| Cases | Five editorial/lifecycle checks for shared-block drift, special phase/thorough modes, independently rooted commands, packet opt-out and unsupported-skill controls; no Markdown execution |
| Focused | New specification and implementation files: 61 passed, zero failed/skipped |
| First full run | 1,667/1,668 passed; unchanged issue-adapter rate-limit retry failed under full-suite load. Isolated retry case passed; Git diff confirms its adapter/tests/fixtures unchanged |
| Repeated full gate | `npm run verify`: type-check, 1,668 passed, zero failed/skipped, version parity 4.0.1 |
| Size/map | Phase changed-file assessment returns no `assess` or skipped paths; strict map check passes. Documentation self-check clean |

## Phase 3 final review gate

Independent correctness/maintainability/standards review reports no findings; 78 content cases
passed in the reviewer context. Repeated post-review `npm run verify`: 1,668 passed, zero
failed/skipped, type-check and version parity 4.0.1. No source changes followed the green gate.
Uniform-effort independence; actual live acceptance is recorded separately.

## Live acceptance correction

Direct mismatched helper calls correctly returned exit 2 and preserved fixture state in both
directions. Initial model-driven option smokes instead followed the shared contract from the
running package and adapted arguments, activating and clearing owned fixture state. Those
initial runs are not counted as the required new-skill advise-only acceptance.
AR-17 pins the existing root/dir contract directly in all seven new option blocks. No compatibility
shim, new resolver or old-package fix is added. A new implementation content regression ran red
before the instruction edit. Task 3.3.2 is reopened for the fix review/full gate.

Correction gate: the single fix review reports no findings (62 independent targeted cases).
Parent focused run: 118 passed. Post-fix `npm run verify`: type-check, all 1,669 tests passed,
zero failed/skipped, version parity 4.0.1. No executable parsing or compatibility shim added.

## Installed-package and actual-host acceptance

| Case | Actual evidence |
|---|---|
| Package | `npm pack --ignore-scripts` from checkout, then `npm install` tarball into an owned fixture; no workspace link. Repacked/reinstalled after AR-17 |
| Host | Actual OpenCode 2.4.5, isolated config directory, one private server for the nested repository, second repository and linked worktree. No user-global config edits |
| Resource provenance | Shell exports the actual npm-installed package root. Installed generator ignores a conflicting older `CODEOPS_PLUGIN_ROOT`, selects its own templates, produces byte-identical executor output and preserves source bytes |
| Nested location | Owning `repo-a/codeops/tmp/runtime-60d560c9-3cb0-4909-9be6-9103cae83c47`; real Python set high → actual host request trace: source=session, requested high, applied high, mapping=exact |
| Other repository | Separate `repo-b/codeops/tmp/runtime-d1ac94ea-b153-47af-a3d5-f800736fac50`; real request low→low, exact, applied=true |
| Linked worktree | Separate `linked/codeops/tmp/runtime-18de0ce4-edaf-4629-96cb-a1aa148df5b7`; real request medium→medium, exact, applied=true; `.git` is a linked-worktree metadata file |
| Model evidence | Enabled free `opencode/seaglass-alpha-free` model exposed minimal/low/medium/high/xhigh/max. Real requests succeeded; content-free plugin traces record actual option application. No claim is based solely on helper success or model self-report |
| Git hygiene | Each runtime, state and trace target passes real `git check-ignore`; non-temp `codeops/trackable.md` remains trackable |
| Unload | Evicted all three actual host locations; runtime directories and every pre-existing file remained byte-identical |
| Default skill | Actual installed `upgrade-plan` option block with no flag requests/records high. Direct-export repeat (no reconstructed binding) makes separate set/status/clear tool calls: real request traces high→high, exact; completion removes state |
| Forced skill | Actual installed option block with `--auto-effort=low`: records low, real requests trace low→low, exact; completion clears successfully |
| Opt-out skill | Actual `--no-auto-effort` block calls no set/clear; seeded shared high bytes unchanged. Real requests still see shared high, demonstrating the accepted contribution-only limitation; notice explicitly reports concurrent influence |
| Unavailable scratch | Made a ready runtime read-only while old high state stayed readable. Actual shell export becomes unset, rooted CLI exits 2, ordinary model request completes, old bytes survive and automatic trace is suppressed. No alternate root |
| Trace off | A second actual server with tracing unset runs coherent new-plugin set/status/model/clear; no trace file is created |
| Old plugin/new skills | Old fixture package from baseline `1c514fde5c54ba4512af32a0630a16fd251c69d8`, version marker `4.0.1-fixture-old`; new skills 4.0.1. Real skew warning; required `--root` rejected with exit 2, unchanged state/index. Corrected actual new-skill run reports unavailable/advise-only, activation false, no completion clear; seeded legacy bytes unchanged |
| New plugin/old skills | Actual new 4.0.1 plugin plus old fixture skills marker: real skew warning; old missing-root call rejected with exit 2 and unchanged state/index. Initial old-skill model adapted to the running new shared contract; recorded as observed old-side behavior, not supported compatibility |
| Coherent upgrade | Switched the old-server fixture to matching new plugin/skills: exact repository-local binding, absent new state (no legacy import), successful set/status/real-model/clear, tracing off; seeded legacy bytes unchanged |
| Coherent rollback | Restored matching old local plugin/skills; old helper set/status/clear works again. New runtime and seeded legacy bytes preserved; old side is not claimed to satisfy new safety contracts |
| Coherent new restore | Restored new skills beside new plugin after mismatch: another real Python→host high→high exact applied trace and successful clear |

These are bounded real skill-option smokes, not execution of whole requirements/migration
workflows and not a Markdown execution harness. Default/bare no-suggestion and forced phase
precedence remain content/specification evidence, not claimed as live multi-phase execution.
Both direct mismatch roots started without an index and still have no index; no untracking or
index write occurred. All seeded legacy state belongs to this acceptance fixture, not user data.

## Compatibility and release handoff

| Item | Handoff |
|---|---|
| Breaking contracts | Repository-context path APIs, required Python root/dir arguments and seven-skill default activation. Conventional breaking-change commits and Unreleased notes identify the required major-release assessment |
| Upgrade/rollback | Install plugin and skills together; do not mix old/new helper contracts. Restore a coherent old pair for rollback. New code neither imports nor deletes legacy OS-temp state |
| Accepted limits | Runtime-shared last writer wins; opt-out cannot isolate effective effort; an activating run's unconditional completion clear can remove newer concurrent state. No ownership/locking fix |
| Release authority | Product version remains release-owned 4.0.1. No version/lockfile/schema bump, publication or deployment was performed. Release owner must use the existing release workflow |
| Requirements | R-1–5: root/security/lifecycle specifications and actual binding/hygiene smokes; R-6–9: default/opt-out/provider/phase content specifications and real option/request smokes; R-10–12: provenance/parity specifications, required specialist reviews and installed generation smoke |
| Documentation | No architecture docs exist; no architecture-doc or AGENTS.md refresh added without separate approval |
| Size follow-ups | Immutable effort and hygiene specification split verdicts remain separate, unexecuted follow-up work; both production-file splits were explicitly declined |
| Tracker/CI | Config read confirms repo integration absent. No capture, tracker mutation or CI watch. Local verification is not a remote-CI claim; Refs #8 and #5, not closing keywords |

## Cleanup evidence

Removed 16 owned acceptance sessions and evicted seven owned host locations, without touching
other sessions/locations. Stopped both owned private servers (PIDs 420575 and 662915).
Removed the owned fixture linked worktree with ordinary `git worktree remove`, without force.
Deleted the exact owned acceptance tree `/tmp/scratch-acceptance-H6AXEm`, including npm-installed
packages, tarball, isolated config, old/new fixtures, probe state, context captures, diffs and logs.
All verification/commit-message logs created by this run were removed. Cleanup touched no
user-global config, non-fixture repository, pre-existing worktree or user legacy state. Cleanup: done.

Final post-cleanup gate: `npm run verify` passed type-check, all 1,669 tests with zero failures
or skips, and version parity 4.0.1. The owned final verification log was deleted.

## Issue closes

| Issue | PR | Commits | Branch | State |
|---|---|---|---|---|
| gh:8 | — | 52535bd, 1280555, 99c0ba8, 93ebb22, e0c672a, 5dd1912 | main | blocked (repo integration off; closing not authorised) |
| gh:5 | — | 4b6d85c, 25d7534, 6d3cb6e | main | blocked (repo integration off; closing not authorised) |

The user selected `--auto-commit` after task 1.1.1: verified green changes may be committed
and pushed under the executor protocol. Expected-red specification work waits for a green
implementation gate. No tracker mutation is authorised. Repo integration is absent.
