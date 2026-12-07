# Preflight Report: repository-local scratch and template roots

> **Status**: ✅ PREFLIGHT PASSED — all 6 findings resolved; 0 new findings
> **Iteration**: 2 — bounded re-scan after user-approved corrections
> **Artifact**: Full implementation plan at `plans/fix-repo-temp-and-template-roots/`
> **Reviewed revision**: Runtime baseline `6c57d5bc5c6c3589114ccf0ae0d58489e7ab28cd`; corrective review starts at report-only commit `479e8c8`
> **Input SHA-256**: `d3233d9f08f2ab750407241eab971966a58131d7279832035c9d3c3ceb63c8e2`
> **Codebase Grounded**: At least 10 source/API files and 1 test file examined; 24 local links verified
> **Independence**: uniform-effort — five fresh-context generic auditor packets; no model/effort override requested or verified
> **Last Updated**: 2026-12-07
> **CodeOps Artifact Schema**: 1

## Audit boundary and authority

| Item | Boundary |
|---|---|
| Audit target | The nine plan inputs in the revision manifest; this generated report is excluded from its own input hash |
| Context only | `AGENTS.md`, source and tests cited below, SDK declarations, shared workflow contracts, current RD-03, roadmap, official Git and OpenCode V2 documentation |
| Product baseline | Issues gh:8/gh:5; worktree-local ignored scratch, seven-skill default effort, package-first templates; existing bounded helpers, CLI, hooks and instructions |
| Scope mode | Strict; no optional additions proposed |
| Modification set | Nine target plan inputs and this report; the target's roadmap row may advance only after a pass. No implementation, tracker changes, push or release |
| Existing user work | The roadmap link and nine plan documents predated iteration 1. User approval now authorises the six bounded corrections to them; unrelated work remains protected |
| Auto-design | Technical resolutions were selected in iteration 1; the later user “I approve” explicitly authorises their bounded application. No risk acceptance |
| Root invocation ID | `preflight-ses_dafcfc127ffev0hi3hCkzd0zmT` |
| Policy version | `_shared/auto-design.md`, version 1 |

The original plan was not authored in this session; the iteration 2 corrections were.
This is a same-session corrective re-scan with separate reviewer contexts, not a fully
independent fresh-session audit. Model diversity and applied effort diversity were not established. No dedicated
`preflight-auditor` role was available, so complete bounded packets used generic reviewers.
Accepted AR-8 shared-effort and completion-clear risks are not reopened.

## Codebase Context Summary

| Area | Verified context |
|---|---|
| Stack | TypeScript plugin, framework-free ESM helpers, Python standard-library tooling; Node test runner |
| Runtime | `plugin/index.ts:83,239,340,435–441` uses module-scoped identity, instance location and independent scratch export/read calls |
| Scratch/state | `bin/lib/tmp-hygiene.mjs:47–92`; `bin/lib/reasoning-effort.mjs:152–198,224–246`; `scripts/codeops_effort.py:29–65,99–114,175–201` use the current OS-temp contract |
| Templates | `scripts/install_agents.py:416–426,1275–1320` selects environment templates first and generates incrementally |
| Task verification | `skills/exec-plan/execution-protocol.md:90–128` requires each implementation task to verify before promotion; declared specifications always run |
| Host boundary | Installed shell/context declarations match the plan's API claims. Official V2 documentation says instance location is not every accessible session/event |
| Size/proportionality | Existing keep-whole verdicts in `02-current-state.md:56–72` cover the bounded changes; no new support framework is required |

### Iteration 2 input revision manifest (current)

This is the passing revision, using the same aggregate algorithm defined below. Final index,
roadmap-reference and verification-status wording is included; the report itself is excluded.

| Input | SHA-256 |
|---|---|
| `00-ambiguity-register.md` | `963f889a93e549125facb1eeb1271b5272fb7a91f71fcb73f6e60d80d6e82526` |
| `00-index.md` | `f50fe1bfa03f4adc1675eeb1423742d5c5ff031b8bcedc44d52a9d90d8c59756` |
| `01-requirements.md` | `3400781c102c5a044eebc6a2a71789b528d44398fe81649194bb35f56ef5898d` |
| `02-current-state.md` | `a12f68d086f8db75a6297fb8043e4258c974ebc4d82bdcdd50b5dad61d5a6fbf` |
| `03-01-repository-scratch.md` | `1391fdb65219138cd14d46f73148be8b242e590d71406f395b2937e0e6be2bb7` |
| `03-02-effort-runtime.md` | `ead23ef595e6f73f40c699b441b6312ebaba7dfbad34e5b2d4d5520fa085a230` |
| `03-03-template-resolution.md` | `525acca0acdc33bfcb4d06317a65d5160ad419bf6a4430f150e2fa36a560cd04` |
| `07-testing-strategy.md` | `3b8d05d8fe09810b2b42a17eb374a2684eef8ab4911f7f65959fd4e5fa12d64d` |
| `99-execution-plan.md` | `86fe437d581b1a7d7207efeee2baca7374571ce426d826d97ea5686b568a79d6` |

### Iteration 1 input revision manifest

For each filename below, hash its exact bytes with SHA-256. The aggregate input hash is SHA-256
of sorted UTF-8 records `filename + NUL + lowercase_digest + LF`. Generated audit reports and
checkpoints are excluded. The iteration 1 aggregate was
`e10922c8846cc17dbfe6e6a0c160bbea5fae0b19e2dad7d8d5f4aa1f93fa6c56`.

| Input | SHA-256 |
|---|---|
| `00-ambiguity-register.md` | `37446e6f57b40915017e5f8c192ae8101c347e19278e0f96cc8f8c35c5ad7b05` |
| `00-index.md` | `9266cc5af35cfb311d424a70bc7b6bc5d2226de1407f12a91ab0d1aaa01ae7e9` |
| `01-requirements.md` | `ca0c4ca2044bc00898056e103df67a505fe294d561e2a6b4f33b727295fbc300` |
| `02-current-state.md` | `26b884e39c0cd5ebf1b500ffc082e70ee17f6ea85ebcbd3ce3e6ae1e253d32c7` |
| `03-01-repository-scratch.md` | `dc1a59c132a9585ae538a8a2db448334321865b8792a219b0634d76dcba1caa3` |
| `03-02-effort-runtime.md` | `e493a33941e17c5199e33267778aef9544f57e177988b56227a92ca62480dc91` |
| `03-03-template-resolution.md` | `525acca0acdc33bfcb4d06317a65d5160ad419bf6a4430f150e2fa36a560cd04` |
| `07-testing-strategy.md` | `6d3b4c4062e76872d38a1eda26e1048806c1a8bba8bb6f8b771ba2508fe37206` |
| `99-execution-plan.md` | `010ccb97be6e5296b9515d844bc4aff4249ecd2caf5af7455dcc09815a0a2db1` |

## Iteration 1 summary by dimension (historical)

Finding IDs may appear in several dimensions; the six unique root causes are not additive.

| # | Dimension | Findings | Highest severity |
|---|---|---|---|
| 1 | Ambiguities | PF-004 | Minor |
| 2 | Implicit Assumptions | PF-001 | Major |
| 3 | Logical Contradictions | PF-003 | Minor |
| 4 | Completeness Gaps | PF-006 | Minor |
| 5 | Dependency Issues | PF-002 | Major |
| 6 | Feasibility Concerns | PF-002 | Major |
| 7 | Testability | PF-005 | Minor |
| 8 | Security Blind Spots | PF-001 | Major |
| 9 | Edge Cases | PF-001 | Major |
| 10 | Scope Creep Indicators | None | — |
| 11 | Ordering & Sequencing | PF-002, PF-003 | Major |
| 12 | Consistency | No additional findings | — |
| 13 | Codebase Alignment | PF-006; corroborates PF-001–005 | Major |

### Domain lenses

| Lens | Evidence and result |
|---|---|
| Distributed and concurrent | Shared-runtime effort, multiple repositories/worktrees and cleanup ownership. Dedicated review completed; AR-8 is preserved; PF-001 affects cross-root integrity |
| Data and migration | New root/API contract, persistent scratch metadata, legacy state and mixed package versions. Dedicated review completed; PF-005 identifies the remaining mismatch oracle |
| Not selected | No grammar/IR, financial flow or browser/HTTP application is changed; generic filesystem/CLI safety remains covered |

## Iteration 1 summary by severity (historical)

| Severity | Count | State |
|---|---|---|
| Critical | 0 | — |
| Major | 2 | Open; technical corrections selected and independently challenged, not applied |
| Minor | 4 | Technical corrections selected; not applied |
| Observation | 0 | — |

## Findings

The six entries below preserve the original defects, options and delegated decisions from
iteration 1. The iteration 2 correction evidence and current resolution ledger supersede their
historical open states. User approval followed the independent proportionality review: all six
corrections were retained; execution overhead, not the approved architecture, was simplified.

### PF-001: Git environment can redirect repository and index validation 🟠 MAJOR

**Dimensions:** Security Blind Spots; Implicit Assumptions; Edge Cases.
**Location:** `03-01-repository-scratch.md:11–15,32–40`; `03-02-effort-runtime.md:30–35`.
**Codebase Evidence:** `plugin/index.ts:239,435–438` supplies instance/shell context;
`node_modules/@opencode/plugin/dist/promise/shell.d.ts:2–7` exposes mutable shell environment.
The analogous runner at `bin/lib/opencode-plugin.mjs:100–112` inherits environment by default;
it is contextual evidence, not an additional audit target.

**The Problem:** Fixed arguments and explicit CWD do not establish which worktree or index Git
uses. Ambient repository/index overrides can make successful discovery and tracked-content
checks inspect another location. That violates R-1/R-2/R-4 without taking a failure branch.

The risk reviewer and lead separately reproduced these real-Git cases in disposable repositories:

| Probe | Observed result |
|---|---|
| CWD=A, `GIT_DIR=B/.git`, `GIT_WORK_TREE=B` | `rev-parse --show-toplevel` returned B |
| CWD=A, `GIT_INDEX_FILE` set to an absent alternate index | `ls-files` hid A's indexed `codeops/tmp/tracked`; `check-ignore` accepted it |

[Git's environment-variable documentation](https://git-scm.com/docs/git#_environment_variables)
states that `GIT_DIR` replaces the default `.git`, `GIT_WORK_TREE` selects the working-tree root,
and `GIT_INDEX_FILE` selects an alternate index. The specification must account for these
semantics, not assume explicit CWD overrides them.

| Option | Resolution | Benefit | Cost |
|---|---|---|---|
| A | Neutralise repository/index-redirection overrides only in the relevant child-process environments, consistently in Node and Python | Preserves useful scratch operation while querying the intended repository/index | A bounded, tested child-environment policy |
| B | Detect overriding settings and use the existing unavailable branch | Simple fail-closed behavior | Disables scratch for otherwise usable repositories |

**Recommendation:** A — specify a bounded child-only environment policy for all relevant
Node/Python Git calls. Cover repository/index redirects, including `GIT_COMMON_DIR`, and
configuration-injection/source overrides, not just the three reproduced variable names.
Preserve ordinary on-disk configuration, legitimate linked-worktree metadata and effective
ignore rules. Add real-Git regressions for both demonstrated bypasses, configuration channels,
Node/Python agreement and an unchanged parent environment. If complete neutralisation cannot
be established, use B's existing unavailable branch rather than claim incomplete isolation.

**Authority:** AI — delegated by `--auto-design`.
**Eligibility:** Root-validation/security mechanism needed to meet existing R-1/R-2/R-4; no access
policy, requirement or support system is added.
**Objective:** Verify the intended worktree and its real index before provisioning scratch.
**Decision:** Select A with the fail-closed boundary above; not applied.
**Rejected alternatives:** B is viable but unnecessarily disables usable repositories when
bounded child-only neutralisation works. Explicit CWD alone and clearing only three variables
do not establish the required guarantee.
**Strongest counterargument:** A can miss an override; incomplete neutralisation must fail closed,
and its exact policy still needs specification and regression evidence.
**Confidence:** High on the major defect; medium on mechanism completeness until the bounded
environment policy and its fixtures are written and checked.
**Hardening:** A blind challenger independently confirmed major severity and selected A,
requiring explicit configuration-channel coverage. No `core.worktree` configuration-only
redirect is claimed as reproduced; the two environment/index bypasses were reproduced.
**Challenger:** Converged, with the completeness qualification above.
**Policy version:** 1.
**Root invocation ID:** `preflight-ses_dafcfc127ffev0hi3hCkzd0zmT`.
**Reopen triggers:** A legitimate Git configuration breaks under the policy, a new redirect
survives it, or Node/Python validation differs.
**Resolution state:** Open — fix permission required.

### PF-002: Implementation tasks cannot pass their required verification in order 🟠 MAJOR

**Dimensions:** Dependency Issues; Ordering & Sequencing; Feasibility Concerns.
**Location:** `99-execution-plan.md:26–31,48–50,67–70,81–106,133–138`;
`07-testing-strategy.md:68–79`.
**Codebase Evidence:** `plugin/index.ts:340,438` calls APIs without the new mandatory repository
context; `bin/lib/tmp-hygiene.d.mts:15–24` currently allows omitted bases.
`skills/exec-plan/execution-protocol.md:90–128` requires per-task verification and leaves failed
tasks `[~]`; `_shared/test-selection.md:80–84` always includes feature specs.
`codeops/test-map/policy.json:61–69` forces full verification for `.gitignore`.

**The Problem:** Phase 2 deliberately coordinates an incompatible migration but divides it into
separately verified implementation tasks. Task 2.2.1 changes required APIs/declarations; the
plugin caller changes at 2.2.6, old fixtures at 2.2.7–8, and policy/generated parity later.
An executor cannot finish 2.2.1 under its verification rule without doing later tasks early.
Calling it one coordinated phase does not make those task boundaries atomic.

The same boundary needs checking in Phase 1, where resolver and required source notice are
separate implementation tasks, and Phase 3, where default-policy assertions span several
separately verified documentation batches. Specification-authoring/red evidence is intentional;
this finding concerns promoting incomplete **implementation** tasks.

| Option | Resolution | Benefit | Cost |
|---|---|---|---|
| A | Make each inseparable implementation change one atomic task, retaining mechanical steps as ordered substeps | Fits existing verification/progress rules without weakening tests | Coarser progress within the coordinated change |
| B | Repartition work into independently green vertical slices, each carrying all required consumers, fixtures and policy | Keeps smaller verified checkpoints | More plan restructuring; intertwined changes may not separate cleanly |

**Recommendation:** A — use one atomic implementation-and-green task in each phase, preserving
1.2.1–3, 2.2.1–26 and 3.2.1–6 as ordered, non-completion-gated substeps. Keep spec authoring,
observed red, implementation tests, review and acceptance separate. Update task IDs, totals and
issue mappings consistently. Do not add a task-transaction mechanism or weaken verification.

**Authority:** AI — delegated by `--auto-design`.
**Eligibility:** Implementation sequencing/progress granularity within unchanged requirements and
the existing executor contract.
**Objective:** Every promoted implementation task has a complete, green verification boundary.
**Decision:** Select A across all three phases; not applied.
**Rejected alternatives:** B is viable but requires a larger phase/oracle redesign; waiving
feature specs, ignoring static errors or promoting known-red implementation tasks is not viable.
**Strongest counterargument:** The Phase 2 atomic task is large and has fewer verified checkpoints;
ordered substeps and factual resume notes preserve context without misrepresenting progress.
**Confidence:** High; the actual executor and all three phase contracts demonstrate the conflict.
**Hardening:** A blind challenger independently confirmed the major severity and selected A.
It additionally confirmed the same root cause in Phases 1 and 3; no new finding was allocated.
**Challenger:** Converged.
**Policy version:** 1.
**Root invocation ID:** `preflight-ses_dafcfc127ffev0hi3hCkzd0zmT`.
**Reopen triggers:** A demonstrated independently green decomposition or a separately authorised
change to the executor's verification contract.
**Resolution state:** Open — fix permission required.

### PF-003: Phase 2 requires default-policy assertions before Phase 3 changes defaults 🟡 MINOR

**Dimensions:** Ordering & Sequencing; Logical Contradictions.
**Location:** `07-testing-strategy.md:47`; `99-execution-plan.md:76–77,106,128–138`.
**Codebase Evidence:** `_shared/reasoning-effort.md:143–150`,
`skills/preflight/SKILL.md:35–40`, and
`requirements/RD-03-independence-and-effort.md:75–79` retain the opt-in policy that Phase 3 changes.

**The Problem:** ST-27 combines hygiene and default-on checks. Phase 2 requires ST-27 green,
but explicitly reserves defaults, seven skill blocks and RD-03 for Phase 3. Even a complete
coordinated Phase 2 cannot meet the entire oracle. This remains after correcting PF-002.

| Option | Resolution | Benefit | Cost |
|---|---|---|---|
| A | Split ST-27 into separately traced hygiene and default-policy cases assigned to Phases 2 and 3 | Makes each phase's immutable oracle explicit | Update case/task references |
| B | Keep ST-27 but explicitly partition its assertion/test-file ownership by phase | Retains the identifier | More care needed to prevent accidentally running future-policy assertions early |

**Recommendation:** A — separate the oracles while retaining every required assertion.
**Authority:** AI — delegated by `--auto-design`.
**Eligibility:** Testing strategy/sequencing within R-12; no requirement or verification gate is removed.
**Objective:** Each phase verifies the behavior that it implements.
**Decision:** Select A; not applied.
**Rejected alternatives:** B is viable but less explicit; moving default activation into Phase 2
would needlessly disturb the approved phase design.
**Strongest counterargument:** Renumbering references adds mechanical work.
**Confidence:** High; reopen if phase ownership changes.
**Hardening:** Cross-checked current opt-in sources against both phase checklists.
**Policy version:** 1.
**Root invocation ID:** `preflight-ses_dafcfc127ffev0hi3hCkzd0zmT`.
**Reopen triggers:** A revised phase split or evidence that ST-27 already has explicit phase-local oracles.
**Resolution state:** Open — fix permission required.

### PF-004: Missing phase suggestions ambiguously cancel a forced effort level 🟡 MINOR

**Dimension:** Ambiguities.
**Location:** `03-02-effort-runtime.md:68–70,91–95`;
`01-requirements.md:26,29`; `07-testing-strategy.md:42,45`.
**Codebase Evidence:** `skills/exec-plan/SKILL.md:41–43`,
`skills/exec-plan/execution-protocol.md:483–487`, and
`_shared/reasoning-effort.md:170–171` preserve a forced level for the whole run.

**The Problem:** The plan preserves forced-level forms but unconditionally tells a no-suggestion
phase to clear the preceding contribution and inherit. It does not settle
`--auto-effort=high` followed by a phase without `Reasoning:`. ST-25 covers default activation,
not this intersection. This is separate from the accepted concurrent-clear limitation.

**Recommendation / only viable correction:** Limit no-suggestion clearing to default/bare
phase-following mode; preserve forced-run precedence in state and child markers. Add the
forced-level/no-suggestion case to ST-25. Cancelling an explicit forced level was considered
and rejected because it changes the preserved user contract.

**Authority:** AI — delegated by `--auto-design`.
**Eligibility:** Internal precedence clarification within R-6/R-8/R-9 and the existing forced-run contract.
**Objective:** Preserve explicit overrides while removing accidental carryover in phase-following mode.
**Decision:** Select the clarification above; not applied.
**Rejected alternatives:** Letting absent metadata cancel explicit user input contradicts the preserved contract.
**Strongest counterargument:** R-9's current unqualified wording must be narrowed alongside the specification.
**Confidence:** High; existing owning instructions explicitly state whole-run forcing.
**Hardening:** Rechecked option, inline-state and child-marker paths.
**Policy version:** 1.
**Root invocation ID:** `preflight-ses_dafcfc127ffev0hi3hCkzd0zmT`.
**Reopen triggers:** A separately authorised change to forced-level semantics.
**Resolution state:** Open — fix permission required.

### PF-005: Mixed-version acceptance has no concrete mismatch oracle 🟡 MINOR

**Dimension:** Testability; data and migration lens.
**Location:** `07-testing-strategy.md:49–50,107`, against the explicit obligation in
`00-ambiguity-register.md:79`.
**Codebase Evidence:** The new required `--root` in `03-02-effort-runtime.md:30–40` changes the
CLI contract. Current callers omit it (`skills/exec-plan/execution-protocol.md:483–488,638–639`);
the old helper does not accept it (`scripts/codeops_effort.py:175–185`).
`plugin/index.ts:130–153` provides only an advisory version-skew warning.

**The Problem:** The register requires mixed-version acceptance, but ST-29 tests matching
resources, ST-30 coherent upgrade/rollback, and smoke step 7 coherent versions. No case defines
the expected result while plugin and skill versions differ.

| Option | Resolution | Benefit | Cost |
|---|---|---|---|
| A | Extend ST-30 and existing acceptance task 3.3.3 with a two-direction mismatch matrix | Keeps compatibility evidence together | A larger existing case |
| B | Add a separate compatibility case | More visible tracking | Additional reference updates |

**Recommendation:** A — test old-plugin/new-skills and new-plugin/old-skills in the existing smoke.
Record skew warnings, expected helper rejection and advise-only continuation; new code must not
silently reinterpret/read legacy state or alter foreign data. Restore a coherent installation
and prove the roundtrip. Do not promise that old code implements the new safety contract or add
a compatibility layer.

**Authority:** AI — delegated by `--auto-design`.
**Eligibility:** Verification strategy for the already-required mixed-version obligation.
**Objective:** Make compatibility failure and recovery observable without broadening support.
**Decision:** Select A; not applied.
**Rejected alternatives:** B adds tracking without improving the oracle; a compatibility shim is outside scope.
**Strongest counterargument:** Old packages cannot be made to enforce the new behavior; assertions must distinguish version ownership.
**Confidence:** High on the missing case; real installed-package outcomes remain unverified.
**Hardening:** Checked both caller and CLI signatures and the warning-only mechanism.
**Policy version:** 1.
**Root invocation ID:** `preflight-ses_dafcfc127ffev0hi3hCkzd0zmT`.
**Reopen triggers:** A changed compatibility/support boundary or a smoke that exposes an unsupported safety expectation.
**Resolution state:** Open — fix permission required.

### PF-006: Coverage-hunt marker rules are omitted from opt-out propagation 🟡 MINOR

**Dimension:** Codebase Alignment — Impact Blindness; Completeness Gaps.
**Location:** `02-current-state.md:48`; `99-execution-plan.md:133–138`, against
`03-02-effort-runtime.md:86–88`.
**Codebase Evidence:** `_shared/coverage-hunt.md:76–83,224–242` unconditionally requires an
automatically selected effort marker. Its direct consumers are
`skills/make-plan/SKILL.md:237–242,271–275` and
`skills/make-requirements/SKILL.md:211–215,241–245`.
`scripts/coverage-hunt-content.spec.test.mjs:181–204` checks the packet/marker contract but not opt-out.

**The Problem:** The plan correctly suppresses coverage-derived markers on opt-out, yet omits
this canonical packet contract from its affected-file map and propagation tasks. Updating every
listed file can therefore leave contradictory owning instructions. The caller-discovery
allowance reduces severity but does not identify this known direct impact.

**Recommendation / only viable correction:** Name `_shared/coverage-hunt.md` in the map and
Phase 3 propagation, qualify its allocation/marker rules for contribution-only opt-out, and add
the exception to the planned content assertions. A new marker transport is unnecessary; relying
only on skill-level overrides leaves the shared contract contradictory.

**Authority:** AI — delegated by `--auto-design`.
**Eligibility:** Direct instruction propagation needed for the already-approved R-7 behavior.
**Objective:** Keep canonical packet composition consistent with opt-out.
**Decision:** Select the bounded propagation correction; not applied.
**Rejected alternatives:** Leaving an unconditional shared rule contradicts R-7; no new mechanism is needed.
**Strongest counterargument:** Updated skill option blocks could override the shared wording, reducing immediate impact.
**Confidence:** High; the canonical rule and its tests are present.
**Hardening:** Checked the shared owner, direct consumers and existing packet assertions.
**Policy version:** 1.
**Root invocation ID:** `preflight-ses_dafcfc127ffev0hi3hCkzd0zmT`.
**Reopen triggers:** Packet ownership is consolidated elsewhere or the shared contract already acquires the required exception.
**Resolution state:** Open — fix permission required.

## Iteration 2 correction evidence

The user explicitly approved the bounded corrections and 51-to-19 consolidation, then authorised
application and re-scan through that approval. No implementation has started.

| Finding | Applied plan correction | Recheck |
|---|---|---|
| PF-001 | `03-01` names one child-only, case-insensitive `GIT_` environment filter; `03-02` and R-1–4 validation use the same policy; ST-6/7/10/15 cover redirects, injected config, real index and parent-environment preservation | Verified — risk and grounding |
| PF-002 | `99-execution-plan.md` now has 19 tasks: 5/7/7 across the unchanged phases. Each implementation session is one green task with ordered non-gated substeps; all original paths/work and test-first/review/acceptance obligations remain | Verified — delivery and soundness |
| PF-003 | ST-27a covers Phase 2 hygiene; ST-27b covers Phase 3 default/opt-out policy. Tasks and test-file ownership name their respective clauses; 31 cases total without renumbering other IDs | Verified — delivery, soundness and fit |
| PF-004 | R-9, `03-02`, ST-25 and Phase 3 explicitly preserve forced-run state/markers through no-suggestion phases; default/bare phase-following mode clears and inherits | Verified — soundness |
| PF-005 | ST-30 and the existing acceptance smoke define both mismatch directions, expected CLI rejection, new-skill advise-only continuation and coherent recovery; no compatibility shim or claim that old code implements new guarantees | Verified — fit and migration |
| PF-006 | `_shared/coverage-hunt.md` and existing content tests are explicit in the affected map, `03-02`, ST-23/27b, Phase 3 substeps and declared regressions | Verified — grounding and delivery |

This is a plan-only correction: the guard and new behavior still require red-first implementation
tests during execution. Independent re-scan covers all 13 dimensions and the concurrency and
migration lenses, checking fix consequences without expanding scope.

## Resolution ledger

| Finding | Technical ruling | Fix applied | Risk accepted |
|---|---|---|---|
| PF-001 | Resolved — user approved; separate-context recheck passed | Plan only | No |
| PF-002 | Resolved — user approved; separate-context recheck passed | Plan only | No |
| PF-003 | Resolved — user approved; separate-context recheck passed | Plan only | No |
| PF-004 | Resolved — user approved; separate-context recheck passed | Plan only | No |
| PF-005 | Resolved — user approved; separate-context recheck passed | Plan only | No |
| PF-006 | Resolved — user approved; separate-context recheck passed | Plan only | No |

## Iteration 1 verification and limits (historical)

| Check | Result |
|---|---|
| Complete artifact read | Nine documents, 69 headings |
| Local Markdown links | 24 valid paths; the one explicit cross-document anchor is valid |
| Task parser | `python3 scripts/codeops_plan.py --plan plans/fix-repo-temp-and-template-roots --json`: Ready; 51 not started; no problems or warnings |
| Issue/task mapping | 51 unique tasks and 51 matching mappings; no phantom/unmapped task |
| Specification inventory | 30 unique declared cases; this is structural evidence, not proof of new behavior |
| Test map | `node bin/codeops-test.mjs check --strict`: `map ok` |
| Full baseline gate | `npm run verify`: passed type-check, 1,440 tests in 475 suites, zero failures/skips, version parity 4.0.1 |
| Git-environment probes | Both foreign-root selection and alternate-index bypass reproduced; disposable fixtures removed |
| New feature/live acceptance | Not run; no implementation authorised. Host routing, installed-package and platform fixtures remain future execution obligations |

Adversarial checks challenged location binding, ambient Git authority, index visibility,
task/spec dependencies, explicit forced-option precedence, canonical packet ownership and
mixed-version failure. No optional scope or new support machinery was introduced.

Repo integration is absent. No issue candidates are recorded and no tracker calls are made.
The roadmap does not advance while major findings remain open. Selecting a correction does
not resolve a finding until the authorised edit is applied and verified.

## Iteration 1 verdict (historical)

**❌ PREFLIGHT BLOCKED — 2 critical/major unresolved.** All six findings have eligible technical
corrections selected; none is applied, dismissed, deferred or accepted as risk. Baseline test
success does not demonstrate the proposed behavior or repair the plan's execution boundaries.

| Action | Owner |
|---|---|
| Authorise the six target-local plan corrections | User |
| Apply authorised corrections and run iteration 2 across the unchanged target | Preflight lead |
| Advance only T-14 to Plan Preflighted if the corrected artifact passes | Roadmap workflow |

The historical implementation count was **0/51 tasks**. The authorised consolidation now has
**0/19 tasks**; parser validation reports no problems or warnings. No implementation or issue is
complete. Consider a human filesystem/security review in addition to automated review of this
root-boundary design.

## Iteration 2 result and next steps

**✅ PREFLIGHT PASSED — all 6 findings resolved.** No new or residual findings; no finding was
dismissed, deferred or waived. All 13 dimensions and both selected domain lenses were rechecked
by their five assigned reviewer contexts. No third iteration is required.

| Cluster | Dimensions / lens | Result |
|---|---|---|
| Soundness | 1, 3, 12 | Clean; forced-run precedence and phase-owned oracles verified |
| Grounding | 2, 13, including all ten alignment subchecks | Clean; owning-contract propagation verified |
| Delivery | 4, 5, 11 | Clean; complete green task boundaries and retained work verified |
| Risk | 6, 8, 9; distributed/concurrent | Clean; bounded Git policy and accepted AR-8 limits verified |
| Fit | 7, 10; data/migration | Clean; concrete mismatch expectations and recovery verified |

| Verification | Result |
|---|---|
| Full gate repeated after corrections | `npm run verify`: type-check, 1,440 tests in 475 suites, zero failures/skips, version parity 4.0.1 |
| Task parser | Ready; 19 not started; phase totals 5/7/7; no problems or warnings |
| Mapping and retention | 19 unique issue mappings, no missing/phantom tasks; all 89 explicit original execution paths retained directly or in named grouped lists |
| Specifications and links | 31 unique cases; all 27 input links and the explicit cross-document anchor valid |
| Test map | `node bin/codeops-test.mjs check --strict`: `map ok` |
| Modification scope | Plan inputs/report and only the T-14 roadmap transition; no source, tests, generated agents, versions or tracker state changed |
| Runtime acceptance | Still future execution work; no claim that either issue is implemented or fixed |

Roadmap T-14 advances to **Plan Preflighted**, not Executing or Done. Implementation is
**0/19 tasks**: Phase 1 has 5 remaining, Phase 2 has 7, and Phase 3 has 7.

| Next action | Owner |
|---|---|
| Start the plan only on a separate execution request | User / exec-plan |
| Retain red-first implementation, required reviews and mandatory live/package acceptance | Executor |
