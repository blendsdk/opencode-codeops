# Changelog

All notable changes to CodeOps are recorded here.

## 5.3.0 — 2026-12-21

### Tests

- release: keep deliver changelog assertions release-safe
- deliver: scope restore assertions to owning sections
- deliver: pin finish restore in skill implementation suite
- organize-tests: pin test design guidance internals
- deliver: add wiring inventory, link, leak, and map scan
- deliver: cover skill helper boundaries and register skill suites
- map: register deliver content suites in the test map
- plugin: cover deliver command parsing and host failure edges
- plan: cover deliver-plan discovery edges and hand-edit restore
- deliver: cover workspace git edges and no-mutation guarantees
- deliver: cover helper escaping, containment, and no-write edges
- deliver: pin parking safety, bounds, and framed comment acceptance
- adapter: cover deliver extension internals and edges

### Chores

- deliver: update issue-12 verification head
- plan: refresh issue-12 preflight digest
- deliver: record issue-12 verification and close ledger
- plan: complete issue-12 task checklist
- plan: confirm issue-12 roadmap row
- deliver: record issue-10 verification and close ledger
- plan: complete issue-10 task checklist and preflight digest
- codeops: enable GitHub repository integration
- file-size: record phase 5 verdict
- deliver: record phase 5 gate evidence
- deliver: record phase 4 gate evidence
- file-size: record phase 3 verdict
- plugin: record phase 3 gate evidence
- file-size: refresh phase 2 helper verdict sizes
- file-size: record phase 2 verdicts
- deliver: record phase 2 gate evidence
- file-size: keep the adapter boundary whole for this plan
- file-size: record phase 1 keep-whole verdicts
- adapter: record phase 1 gate evidence

### Documentation

- deliver: record finish restore release note
- organize-tests: record test design guidance release note
- organize-tests: add selection-aware test design guidance
- requirements: add RD-13 deliver requirements and preflight artifacts
- plan: complete deliver acceptance and evidence
- deliver: add rerun, finish, follow-up, PR, and security skill sections
- deliver: add preflight, execution, parking, and answer skill sections
- release: document headless deliver setup and release notes
- issues: distinguish commit Refs trailer from PR-body reference line
- shared: wire deliver capture, CI, and parking contracts
- exec-plan: wire deliver resume, evidence, and parking rules
- preflight: wire report digest, deliver authority, and pause routing
- make-plan: wire deliver invocation inputs and routing
- shared: add deliver root workflow and layout awareness
- plan: preflight deliver plan
- plans: create deliver implementation plan

### Fixes

- deliver: restore original branch in finish flow
- deliver: correct trusted association spelling and section order
- docs: restore checklist evidence and acceptance coverage
- docs: address phase 4 review findings
- plugin: tighten deliver command test assertions
- deliver: harden fence tracking and ledger merge currency
- deliver: address phase 2 review findings
- adapter: address phase 1 review findings
- adapter: scope comment dedupe to the running account

### Features

- deliver: create the deliver skill entry, intake, workspace, and layout
- plugin: register the guarded /deliver command
- command: add the /deliver command parser and prompt builder
- plan: discover deliver plans by marker, Implements, and Git ref
- deliver: restore the original branch only on a clean tree
- deliver: classify workspace branches, dirtiness, and author identity
- deliver: derive rerun stage from durable completion evidence
- deliver: render fixed outcome lines and status comments
- deliver: classify question-tool results deterministically
- deliver: compute plan digests and preflight state
- deliver: re-derive questions and render deterministic re-parks
- deliver: resolve trusted issue answers
- deliver: implement question parking and comment rendering
- deliver: validate questions and security visibility
- deliver: add deterministic deliver helper with register init
- adapter: add pr create with bounded framed payloads
- adapter: add branch get with branch-specific push repository resolution
- adapter: add strict detect reads and login metadata

## 5.2.0 — 2026-12-20

### Features

- standards: require subagent status reports and step echoes

## 5.1.0 — 2026-12-19

### Fixes

- registry: use a neutral version in the version-order doc example
- registry: keep upgrading when a registered project fails; decline aborted prompts
- registry: keep registered projects a scan did not reach
- selection: label case-folded deleted includes and clarify sources coverage
- selection: run included tests, stop leaf-test fan-out, refuse uncovered includes

### Documentation

- readme: describe upgrading every install, including registered projects
- plan: complete project-registry with review evidence
- plan: record project-registry phase 2 gate
- registry: document keeping every project up to date
- plan: record project-registry phase 2 green phase
- plan: record project-registry phase 1 gate
- plan: record project-registry phase 1 green phase
- plan: resolve project-registry preflight findings
- plan: create project-registry plan
- plan: complete mandatory-test-selection with review evidence
- changelog: list owed-test reporting as a feature
- selection: document mandatory includes, owed tests and leaf-test scope
- plan: record mandatory-test-selection green phase
- plan: resolve mandatory-test-selection preflight findings
- plan: create mandatory-test-selection plan for gh:9

### Tests

- registry: cover version ordering, failure tails and answers
- registry: specify the registered-project update loop and upgrade
- registry: cover containment, unreachable folders and failed writes
- registry: specify the project registry, scan and registration
- scratch: keep non-repository fixtures outside repository-local scratch
- selection: cover include case folding, owed deletions and older selections
- selection: specify mandatory includes, owed tests and leaf-test scope

### Features

- registry: update registered projects after install, update and upgrade
- registry: record CodeOps projects in ~/.codeops and add register-projects

## 5.0.0 — 2026-12-08

### Breaking Changes

- effort: enable automatic effort in supporting skills by default
- runtime: bind scratch to its owning Git worktree

### Documentation

- release: preserve scratch migration warnings after versioning
- plan: complete repository scratch and effort acceptance handoff
- plan: verify installed-package and real-host acceptance
- plan: record final effort review and verification gate
- plan: resolve preflight findings and simplify execution
- preflight: audit repository scratch and template-root plan

### Tests

- repo: prevent pagination fixture output truncation
- effort: harden automatic policy lifecycle guidance

### Fixes

- skills: pin effort argument authority across version skew
- runtime: reject detectable scratch directory replacement
- effort: harden typed state and unavailable status reads
- agents: preserve brief and check preflight boundaries
- agents: close template descriptors on reader failure
- agents: prefer the running installer's template package

## 4.0.1 — 2026-12-02

### Fixes

- install: replace an earlier CodeOps plugin pin instead of adding a second one

## Compatibility

- CodeOps 5.0.0 binds runtime scratch to the owning Git worktree's
  `codeops/tmp/<runtime-id>/`. Install matching plugin and skills versions together: every Python
  effort command requires both `--root` and `--dir`, and path APIs require repository context.
  Mixed old/new helper calls are rejected; roll back the plugin and skills as a coherent pair.
- Scratch must be effectively Git-ignored. Unsafe, tracked or unavailable storage disables
  scratch-dependent automatic effort with no OS-temp fallback. Legacy OS-temp state is not read,
  copied or deleted. Shared runtime directories are preserved on unload and are not deleted by
  age alone; crash leftovers require owner-reviewed manual cleanup.
- Automatic effort is on by default for the seven existing supporting skills. Use
  `--no-auto-effort` for contribution-only opt-out; independent explicit markers and routing
  remain valid. Forced levels keep whole-run precedence. Recording a request is not proof of
  actual application. State remains shared: concurrent runs can influence effective effort, and
  an activating run's unconditional completion clear can remove a newer concurrent request.
- A `codeops.json` with a `repo` section is a CodeOps 4.0.0 feature. CodeOps 3.x ignores the
  section, so repository integration stays off there; 4.0.0 validates it.
- CodeOps 4.0.0 removes the local Discovery page, its `codeops_discovery_publish`,
  `codeops_discovery_answers`, and `codeops_discovery_resolve` tools, the `--no-discovery`,
  `--enable-discovery`, `--disable-discovery`, `--with-discovery`, and `--without-discovery` flags,
  and the `discovery` config key. A `codeops/codeops.json` that still has `discovery` fails
  validation with `/discovery: unknown property`; delete the `discovery` object. Question rounds
  are asked in chat; answer or transcribe any open Discovery round before upgrading — afterwards,
  unresolved questions are asked again in chat. `CODEOPS_DISCOVERY_PORT` is no longer read. Files
  under `$CODEOPS_DATA_DIR/discovery` (default `~/.local/share/opencode/codeops/discovery`) may hold
  answer text; they are no longer used and may be removed by hand. CodeOps never deletes them.

## 4.0.0 — 2026-12-02

### Breaking Changes

- discovery: ask every question round in chat
- discovery: remove the discovery config key and the setup and analyze flags
- discovery: remove the local Discovery page and its agent tools
- restore the 2.8.1 skills, protocols, agents, scripts, and plugin

### Fixes

- repo: read CI job logs that gh refuses for terminal escape sequences
- discovery: close the Phase 2 review findings
- ci-watch: close the RD-11 acceptance gaps
- issue-capture: close the Phase 4 review findings
- preflight: close the Discovery-path deferral residual
- preflight: close the Phase 3 review findings
- exec-plan: close the Phase 2 review findings
- issue-capture: close the Phase 1 re-review residuals
- issue-capture: close the Phase 1 review findings
- setup: close the Phase 4 review findings
- skill: close the Phase 3 review findings
- repo: close the Phase 2 review findings
- config: close the Phase 1 review findings
- file-size: close the remaining re-review findings
- file-size: run the helper with python3 and make the CI guard portable
- file-size: apply the phase review findings and record the plan verdicts
- restore-2x: close the Gate A review findings
- release: ignore the layout schema version in the version-parity guard

### Documentation

- roadmap: mark RD-12 done
- remove-discovery: record the RD-12 acceptance evidence
- setup-codeops: pin the legacy-line terminator and marker matching
- discovery: document the Discovery removal and refresh the project facts
- remove-discovery: preflight the plan
- remove-discovery: add the RD-12 implementation plan
- ci-watching: add the RD-11 implementation plan
- agents: refresh the managed project facts for the issues skill
- acceptance: complete RD-10 and record acceptance evidence
- capture: extend the issue-capture protocol for tracking and closing
- issues-skill-and-plans-from-issues: preflight the plan
- requirements: resolve RD-10 preflight findings
- issue-capture: record acceptance and complete RD-09
- plan: label the findings-ledger notes by phase
- issue-capture: tighten the batch and regression wording
- plan: resolve the issue-capture preflight findings
- plan: add the issue-capture plan for RD-09
- requirements: add RD-12 to remove Discovery
- agents: refresh the project guidance after setup-repo
- roadmap: mark RD-08 done
- plan: record the setup-repo acceptance
- plan: align the scaffold order and record the accepted note
- config: document the consent host normalization
- plan: pass the setup-repo preflight and mark it ready
- plan: close the preflight iteration 3 findings
- plan: close the preflight iteration 2 findings
- plan: revise the setup-repo plan after preflight iteration 1
- plan: add the setup-repo plan for RD-08
- roadmap: count the merged repo provider work
- plan: record the acceptance phase baseline and scope
- plan: mark the file-size judge plan and roadmap done
- plan: preflight the file-size judge plan
- plan: add the file-size judge plan for RD-06
- requirements: add the 4.0.0 file-size judge and GitHub repo integration RDs
- restore-2x: close 4.0.0 part A
- restore-2x: record the 2.x restore and withdraw lean delivery
- enhance: list /enhance in the README commands table with an example and the install note

### Chores

- file-size: record the Phase 2 keep-whole verdict
- remove-discovery: record the Phase 2 green result
- remove-discovery: record the Phase 2 red result
- remove-discovery: complete Phase 1 and record its review
- remove-discovery: record the Phase 1 red result
- file-size: record the coverage-hunt suite keep-whole verdict
- split-adapter-spec: mark the task done
- file-size: record the Phase 3 keep-whole verdict
- file-size: record the Phase 2 keep-whole verdict
- plan: mark the Phase 1 gate verified
- file-size: record the Phase 1 keep-whole verdict
- file-size: record the Phase 4 keep-whole verdict
- file-size: record the Phase 1 keep-whole verdicts

### Tests

- remove-discovery: re-pin the coverage and setup suites to chat-only rounds
- remove-discovery: pin the config key, guidance, and docs removal
- remove-discovery: pin the removed page, runtime, packaging, and map group
- remove-discovery: pin the plugin tool surface without Discovery tools
- split-adapter-spec: split the adapter specification suite
- preflight: add the Phase 3 cross-file checks
- exec-plan: add the ST-13/ST-14 specification cases
- exec-plan: add the Phase 2 cross-file drift checks
- issue-capture: add the protocol implementation checks
- issue-capture: register the content suite in the test map
- issue-capture: pin the capture protocol specification
- file-size: cover helper internals and fix same-day rename history
- file-size: add the helper specification suite

### Features

- ci-watch: own the CI watch protocol and wire exec-plan
- repo: read CI runs from the push repository
- capture: add the pending-close ledger reader
- plans: add issue references to plans, commits, and the roadmap
- issues: replace github-issues with the provider-neutral issues skill
- adapter: add issue relations, unlink, close-check, and overview reads
- issue-capture: add adapter composition cases and release note
- preflight: wire issue capture into preflight and the split offer
- exec-plan: wire issue capture into the execution flow
- issue-capture: add the shared capture protocol
- setup: integrate the repo step into the workflows
- skill: add the setup-repo connection skill
- repo: validate the repo config and add read-only discovery flags
- config: add the repo config helper, schema, and validator
- repo: add the provider-neutral repository adapter (#6)
- file-size: measure files at phase end and honor verdicts in review
- file-size: wire planning and preflight to the size judge
- file-size: add the assess-file-size judge skill
- file-size: add the measurement helper
- enhance: add the /enhance command to improve a question or research prompt before running it
- plan: record each task transition with one codeops_plan.py mark call
- plugin: keep an executing run's place across compaction
- skills: make every skill description a trigger, not a summary

## 3.1.0 — 2026-11-28

### Features

- enhance: add the /enhance command to improve a question or research prompt before running it

### Documentation

- lean-delivery: record the 3.0.0 release

## 3.0.0 — 2026-11-26

### Breaking Changes

- exec-plan: run each phase in a fresh executor and review a standard plan once
- plan: write standard-tier plans as one document with acceptance criteria as spec cases

### Fixes

- release: ignore the layout schema version in the version-parity guard
- make-plan: keep Security-First at standard and map checklist terms to the single document
- make-plan: keep what a standard run needs on its reading list
- exec-plan: carry the dispatched-phase rules into the SKILL summary and the packet list
- exec-plan: close the phase-dispatch specialist review findings
- plan: look up a standard plan's approved complexity D-n rows
- plan: close the standard-plan specialist review findings
- plan: close the mark re-review findings
- plan: close the mark review findings

### Documentation

- lean-delivery: record the Phase 4 result
- lean-delivery: record the Phase 3 result and close the phase
- lean-delivery: record the Phase 2 result (cost per feature -80%)
- lean-delivery: record the Phase 1 result (bookkeeping halved, gate accepted)
- lean-delivery: record the corrected Phase 0 baseline
- lean-delivery: plan measured, far leaner standard-tier delivery
- right-sized-verification: add the preflighted Wave 1 plan

### Features

- skills: tell make-plan and exec-plan runs what to read and what to skip
- plan: record each task transition with one codeops_plan.py mark call
- verification: add no separate verification tasks at the standard tier
- skills: make every skill description a trigger, not a summary
- plugin: keep an executing run's place across compaction
- verification: report each phase's verification balance
- review: calibrate findings and refute critical/major ones once
- verification: size test ceremony and review timing by plan tier

### Chores

- bench: treat any glob under the harness root as a sandbox listing
- bench: give each arm its own ref copy so arms can run in parallel
- bench: finalize the Phase 0 baseline
- bench: close the Phase 0 re-review findings
- bench: close the Phase 0 review findings
- bench: sandbox the A/B arms and record the Phase 0 baseline
- bench: harden the arm protocol against answer leakage
- bench: record the headless smoke arm and pin the arm model
- bench: add the content-free session measurement kit
- right-sized-verification: track Wave 2 and record the replay decision

### Tests

- right-sized-verification: add the specification oracle

## 2.8.1 — 2026-11-24

### Fixes

- installer: run Windows .cmd shims through the command processor

## 2.8.0 — 2026-11-24

### Features

- upgrade: add the one-command upgrade

## 2.7.0 — 2026-11-24

### Fixes

- coverage-hunt: close RD-05 review findings
- coverage-hunt: close RD-04 review findings
- coverage-hunt: close RD-02 specialist review findings
- effort: close phase 3 specialist review findings
- effort: close phase 1 review findings

### Features

- coverage-hunt: integrate the hunt into planning
- coverage-hunt: integrate the hunt into requirements
- coverage-hunt: add the coverage auditor mode
- coverage-hunt: add the coverage hunt protocol
- effort: disclose effort and independence across workflows
- effort: disclose the applied capability once per tuple
- effort: resolve variants through the verified provider table
- effort: accept xhigh in the session helper
- effort: accept xhigh in the suggestion vocabulary

### Chores

- effort: complete RD-03 and close the plan
- effort: close phase 1 verification
- test-map: ignore requirements documentation

### Documentation

- effort: publish the five-level behavior
- effort: document the five-level vocabulary
- requirements: add effort allocation requirements and plan

### Tests

- effort: cover provider guards and capability edges
- effort: specify provider resolution and capability line
- effort: cover vocabulary internals and content
- effort: add five-level vocabulary specs
- test-map: verify requirements documentation ignore

## 2.6.0 — 2026-11-12

### Features

- test-selection: document, pilot, and verify the impact gates
- ci: add the reusable full gate and selection templates
- organize-tests: add the test-map adoption skill
- test-selection: add branch policy, CI plans, and provenance
- test-selection: add the codeops-test CLI and argv-safe runner
- test-selection: add change detection and the selector core
- test-map: add map loading, validation, and canonical hashing
- test-selection: add scoped task verification guidance

## 2.5.0 — 2026-10-29

### Features

- setup-codeops: add Discovery enable and disable toggles

## 2.4.0 — 2026-10-29

### Features

- setup-codeops: enable Discovery by default for new projects

## 2.3.0 — 2026-10-29

### Fixes

- discovery: close the browser acceptance findings
- discovery: guard the locked-group selection rule

### Documentation

- discovery: mark browser acceptance as the remaining gate
- discovery: document the redesigned plan workspace
- discovery-ui-redesign: add the preflighted implementation plan
- discovery: add the agent protocol and skill adoption
- discovery: record the host spike outcomes
- discovery: add the plan set with preflight fixes applied

### Features

- discovery: redesign the plan workspace with group navigation, a decision summary, honest save feedback, and System/Light/Dark themes
- discovery: complete the Fluent UI workspace
- discovery: add guarded editing and the workspace shell
- discovery: add workspace destinations and theme preference
- discovery: finish the docs, live evidence, and UI fixes
- discovery: add the Fluent UI app and packaging
- discovery: wire the opt-in tools and waking
- discovery: add the listener and HTTP API
- discovery: add the store
- discovery: add the rules and model module

### Tests

- discovery: add navigation and theme specification tests
- discovery: isolate the fallback-port spec test

### Chores

- codeops: refresh the specialist check
- project: refresh managed guidance

## 2.2.1 — 2026-10-10

### Fixes

- scripts: pin the changelog feature guard to the document, not one release
- tui: precompile the packaged TUI entry for npm installs

## 2.2.0 — 2026-10-10

### Fixes

- scripts: make the changelog content test survive the release fold
- docs: address the Phase 4 review findings
- tui: arm the clear guard before the identity gate
- progress: return promises from the tool and progress handlers
- progress: align schema typings with the host JsonSchema contract
- tui: scope the status RPC call to the session location
- tui: contain status transport failures in the strip
- plan: keep migration admission checkbox-based
- plan: count only id-prefixed execution tasks

### Chores

- repo: ignore the local project-scope install
- progress: complete the final full verification
- progress: pass the Phase 3 full verification
- progress: pass the Phase 2 full verification
- plan: final verification and go/no-go record
- plan: phase 2 full verification
- plan: phase 1 full verification
- codeops: refresh the specialist check state
- codeops: record the specialist check state

### Documentation

- roadmap: mark REQ-LIVE-TASK-PROGRESS done
- document the live sidebar and update the changelog
- exec-plan: add the fail-soft progress reporting protocol
- plan: pass the live-task-progress preflight and resolve 29 findings
- plan: add the live-task-progress plan set (gate passed)
- plan: fix the phase 3 review nits and record the review
- changelog: add the Unreleased entry for the foundation slices
- plan: record phase 2 review evidence
- agents: refresh the specialist coverage line
- agents: add the specialist coverage line to managed project facts
- changelog: add the 2.1.1 upgrade notes

### Tests

- progress: record the ST-23 remote-client acceptance
- progress: record the ST-22 live smoke evidence
- progress: add the exec-plan protocol and docs content tests
- tui: add the sidebar view implementation tests
- progress: add the sidebar live-view specification tests
- progress: add the server wiring implementation tests
- progress: add the server wiring specification tests
- progress: add the core implementation tests
- progress: add the live progress core specification tests
- smoke: record the live TUI smoke evidence (v2.0.24)
- tui: add foundation implementation tests
- tui: add foundation spec tests (red phase)
- plan: add parser counting implementation tests
- plan: add the parser counting spec tests (red phase)

### Features

- tui: replace the status strip with the live progress view
- progress: wire the live run state into the server plugin
- progress: add the guarded progress tool registration
- rpc: add the progress method, live events, and emit binding
- progress: add the run-state runtime and honesty display
- progress: add the live progress core contracts
- tui: add the sidebar status strip and packaging
- tui: register the codeops status RPC from the server plugin
- tui: add the shared codeops status RPC helper
- agents: add the agent-pipeline-reviewer specialist

### CI

- test on Node 24 instead of end-of-life Node 20

## 2.1.1 — 2026-10-09

### Upgrade Notes

- Update and restart the OpenCode service to pick up the fix: until the 2.1.1
  plugin is loaded, plugin unloads keep deleting the shared `$CODEOPS_TMPDIR`
  directory of running sessions.

### Fixes

- plugin: stop deleting the shared scratch directory on unload

### Tests

- plugin: pin the scratch-directory lifecycle contract (red phase)

### Documentation

- changelog: add the 2.1.0 usage notes and complete the feature

## 2.1.0 — 2026-10-09

### Usage

- Run the `analyze-agents` skill on demand for a project-level specialist check; it records
  `codeops/specialist-check.json`, and `analyze-project` reports the coverage line.
- `exec-plan` records each ruling batch in `plans/<plan>/05-findings.md`, which feeds finding-area
  recurrence in the check.

### Documentation

- readme: list the analyze-agents skill and the on-demand detection flow
- exec-plan: record ruling batches in the per-plan findings ledger
- skills: complete T-07 with the coverage-line smoke and render clarifications
- skills: surface specialist checks and split proposals from the creation gate
- plans: resolve the analyze-agents preflight findings and pass the plan
- plans: add the analyze-agents feature plan set (gate passed)
- changelog: add the 2.0.4 upgrade notes and record the release

### Chores

- plan: record the 3.1.1 live smoke
- plan: record 2.1.3 full verification
- plan: record 1.1.3 full verification
- plan: use plain-bullet deliverables so progress counts only tasks
- plan: record T-07.3 full verification
- plan: complete T-06 - v2.0.4 verified and issue #2 closed

### Fixes

- skills: harden the ledger assertions per the phase-2 review
- skills: anchor the phase-1 review assertions and clarify the fallback wording
- tests: drop the borrowed ST id from the T-07 content suite
- skills: resolve the T-07 review findings

### Tests

- skills: extend the analyze-agents content tests with the ledger wiring (red phase)
- skills: add analyze-agents content spec tests (red phase)
- skills: add specialist awareness content tests (red phase)

### Features

- skills: add the analyze-agents check skill and protocol wiring

## 2.0.4 — 2026-10-09

### Upgrade Notes

- Existing installs upgrade in place: run `npx opencode-codeops update` (package-scope installs) or
  re-run `install_agents.py --roles` / `--custom` (project-generated agents); `--check` reports
  `STALE` until the files are regenerated.
- Generated agent files now open with `---`, so OpenCode parses `mode`, `hidden`, `permissions`,
  descriptions, and model pins. Catalog roles are hidden subagents instead of selectable primary
  agents. `temperature`/`reasoningEffort` values remain preserved but are not yet sent by the
  OpenCode V2 runner.

### Chores

- plan: sync the T-06 progress header (6/8 tasks)
- plan: record T-06.6 live spot-check on OpenCode 2.0.24
- plan: record T-06.5 full verification and legacy-upgrade check

### Documentation

- plans: add the specialist-awareness task plan and the analyze-agents register

### Fixes

- agents: restore curated role descriptions and harden --check
- agents: regenerate the packaged agent files in the frontmatter-first layout
- agents: emit frontmatter-first agent files and keep legacy installs upgradeable

### Tests

- agents: move layout helpers and the catalog golden to frontmatter-first
- agents: add frontmatter-first regression tests (red phase)

## 2.0.3 — 2026-10-06

### CI

- bump checkout and setup-node actions to v7

## 2.0.2 — 2026-10-06

### Fixes

- release: make a no-op release dispatch succeed

## 2.0.1 — 2026-10-06

### Fixes

- installer: read plugins from the v2 configuration source list

## 2.0.0 — 2026-10-06

### Breaking Changes

- port plugin to the OpenCode 2 plugin API

### Fixes

- docs: use a placeholder version in the plugin CLI example

## 1.11.0 — 2026-10-04

### Features

- effort: map missing levels to the nearest exposed variant

### Documentation

- effort: note the exposed model variant set
- trace: record live verification and close T-03

## 1.10.3 — 2026-10-04

### Fixes

- effort: prefer the model variant over the reasoning-support flag

## 1.10.2 — 2026-10-04

### Fixes

- effort: remember dispatch markers per session

## 1.10.1 — 2026-10-04

### Features

- effort: add opt-in applied-level trace

## 1.10.0 — 2026-10-04

### Documentation

- agents: refresh managed project facts
- routing: clarify runtime variant validation
- plan: fix phase 3 review wording gaps

### Fixes

- effort: tolerate malformed message parts in marker scan
- effort: correct phase 2 review findings
- effort: harden helper totality and contract wording

### Features

- docs: add auto-effort flags and reasoning documentation
- plan: carry reasoning suggestions through plan skills
- effort: add session CLI and plugin runtime hooks
- effort: add reasoning-effort contract and helper

### Tests

- effort: add implementation tests for reasoning-effort helper

## 1.9.0 — 2026-10-04

### Features

- hygiene: require cleanup after every task with a temp safety net

## 1.8.1 — 2026-10-04

### Documentation

- agents: refresh project guidance with specialist facts
- plan: record ST-43 and final verification evidence
- plan: add ST-44 for the ask-and-create acceptance path
- plan: record ST-34 dispatch acceptance evidence

### Fixes

- test: broaden availability regression guard per re-review
- docs: complete AR #27 availability correction per phase-4 review
- docs: correct specialist availability per ST-35 observation

## 1.8.0 — 2026-10-04

### Documentation

- readme: document project specialists
- skills: wire specialist agents into planning and execution
- specialist-agents: add canonical protocol and content spec tests
- plan: add specialist-agents plan set and roadmap

### Fixes

- installer: refuse a symlinked codeops parent in migration
- installer: harden removal and migration per phase-3 review
- installer: harden specialist generation per phase-2 review
- test: strengthen specialist content oracle per phase-1 review

### Features

- installer: add migration guard and lifecycle coverage
- installer: add specialist check, removal, and AGENTS.md sync
- installer: generate specialist agents from project briefs

### Tests

- installer: lock the routing sandbox enum per re-review observation
- installer: cover sanitizer fixed point and parser edge cases

## 1.7.1 — 2026-09-24

### Fixes

- release: create annotated tags so --follow-tags pushes them

## 1.7.0 — 2026-09-24

### Fixes

- installer: install _shared and references beside the skills

### Features

- installer: register the plugin automatically on install/update
- installer: unify install/update into one command
- installer: add npm-first install, agents installer, and release tooling

## 1.6.0 — 2026-09-19

### Features

- installer: register the plugin automatically on install/update
- installer: unify install/update into one command
- installer: add npm-first install, agents installer, and release tooling

## 1.5.0 — 2026-09-19

### Features

- installer: unify install/update into one command
- installer: add npm-first install, agents installer, and release tooling

## 1.4.0 — 2026-09-19

### Features

- installer: add npm-first install, agents installer, and release tooling

## 1.3.1 — 2026-09-15

- Refuse to install or uninstall through a symlinked skills directory unless `--force` is passed,
  so a symlinked target cannot silently rewrite the tree it points at. `status` stays read-only.
- Ignore the local install marker and development skill link under `skills/`.

## 1.3.0 — 2026-09-15

- Add a one-line curl installer (`install.sh`) that downloads the repository tarball and runs the
  skills installer. Pin a version with `CODEOPS_REF`.
- Add `status` and `uninstall` subcommands to `bin/install-skills.mjs`.
- Record owned skills and the installed version in `<skills-dir>/.opencode-codeops.json`, and
  replace managed skills atomically on upgrade. Skills not owned by this package are never touched.
- Add specification tests for the installer, run with `node --test`.

## 1.2.0 — OpenCode port — 2026-09-12

Port from `codex-codeops` (Codex plugin) to `opencode-codeops` (OpenCode plugin).

### Breaking changes
- Plugin is now loaded via OpenCode's plugin system (`"plugin": ["opencode-codeops"]` in `opencode.json`) instead of Codex's marketplace mechanism.
- `PLUGIN_ROOT` environment variable renamed to `CODEOPS_PLUGIN_ROOT` to avoid collisions with other plugins.
- Agent files are now OpenCode Markdown format (`.opencode/agents/<role>.md`) instead of Codex TOML (`.codex/agents/<role>.toml`). Regenerate with `scripts/install_agents.py`.
- `setup-routing` now targets `opencode.json` instead of `.codex/config.toml`.

### Changes
- All 16 skills ported verbatim with Codex-specific terminology updated to OpenCode.
- All 12 subagents ship with no hardcoded `model` field — agents inherit the user's active model automatically. Pin models per-role via `opencode.json` or the `setup-routing` skill.
- `bin/codeops-worktree --launch` now starts `opencode` instead of `codex`.
- Standards are now injected into sessions via OpenCode's `session.created`, `session.compacted`, and `experimental.session.compacting` hooks — providing stronger coverage than the Codex equivalent.
- `scripts/install_agents.py` rewritten to generate OpenCode `.md` agent files instead of Codex `.toml` files.

---

## 1.2.0 — 2026-09-04

- Add an always-active Complexity Escalation Gate that requires a visible cost-and-evidence packet,
  an independent challenger, and explicit user approval before material support machinery enters
  requirements, plans, or implementation.
- Make escaped complexity a blocking major finding, reserve escalation approval to the user even
  under `--auto-design`, and reuse existing ambiguity and finding records instead of adding a new
  lifecycle or configuration system.
- Use plain international English in user-facing CodeOps responses.

## 1.1.0 — 2026-08-30

- Show a deterministic ten-cell progress bar after every verified `exec-plan` task, including exact
  task counts and percentage for accessibility.
- Derive the display directly from authoritative Markdown task markers without adding mutable
  progress state or changing the execution-plan artifact format.
- Add specification and implementation coverage for rendering, verification-pending tasks,
  read-only behavior, boundary states, invalid inputs, and conflicting CLI output modes.

## 1.0.1 — 2026-08-26

- Direct planning and implementation toward the simplest solution that satisfies authorized
  requirements, existing project conventions, and demonstrated risks.
- Guard the minimum-sufficient-design instruction in plan quality checks and deterministic plugin
  validation without changing existing workflow gates or artifact formats.

## 1.0.0 — 2026-08-08

- Make Markdown plans the sole authoritative owner of execution progress and requirement delivery,
  removing the mutable traceability graph, transition API, journal, lock, and shadow state.
- Add a read-only plan parser that derives lifecycle, next task, and RD delivery directly from
  `00-index.md` ownership metadata and `99-execution-plan.md` checklist markers.
- Add an all-or-nothing migrator for existing nested projects that preserves checklist progress,
  recovers lightweight and plan-local ownership, and deletes obsolete `traceability.json` files.
- Make `setup-codeops --yes` automatically detect, migrate, and verify legacy workflow state in an
  already-configured project while retaining clean-tree and ambiguity safeguards.
- Validate the migration on JSVision with 21 active plans, deletion of five legacy graphs, and a
  passing Windows, macOS, and Linux CI matrix on Node.js 22 and 24.

## 0.4.0 — 2026-07-31

- Keep planning, preflight, and execution inside strict product scope by default, suppressing
  optional feature suggestions without hiding necessary correctness, safety, or feasibility work.
- Add invocation-scoped `--explore-scope` with durable, user-owned `Keep`, `Defer`, and `Discard`
  decisions for optional additions.
- Keep scope authority separate from auto-design, finding resolution, fix permission, and commit
  modes, with collision-free registers and resume-safe invalidation rules.

## 0.3.1 — 2026-07-24

- Make junior-readable source documentation a non-negotiable implementation standard.
- Require language-appropriate documentation for public APIs and non-trivial internal entities
  while avoiding comments that merely restate trivial private code.
- Block execution-task completion when required documentation is missing, and make omissions an
  explicit phase-review finding even when builds, tests, and linters pass.
- Add conformance coverage that preserves the executor, reviewer, and completion-gate contracts.

## 0.3.0 — 2026-07-23

- Add invocation-scoped `--auto-design` to requirements, planning, preflight, and execution.
- Select eligible technical decisions through a documented strongest-option rubric with durable
  provenance, bounded escalation, invalidation, and independent challenge for high-impact choices.
- Preserve user authority over product direction, risk acceptance, permissions, destructive or
  external actions, and keep commit behavior independent from design delegation.
- Add deterministic contract, boundary, hostile-argument, and collection coverage.

## 0.2.0 — 2026-07-23

- Promote the Codex plugin from beta to the first stable 0.2 release.
- Add dependency-aware, target-scoped readiness across requirements, audit, planning, execution,
  roadmap, feature acceptance, and release workflows.
- Add schema-2 semantic revisions, validation snapshots, atomic lifecycle transitions, explicit
  recovery, and safe schema-1 graph upgrades.
- Keep the broader 1.0 comparative and external complex-project pilot gate explicitly open.
- Adopt Semantic Versioning for all subsequent releases.

## 0.2.0-beta.7 — 2026-07-23

- Add schema-2 target-scoped readiness, atomic lifecycle transitions, and recoverable graph
  upgrades across requirements, audit, planning, execution, roadmap, acceptance, and release.
- Scope readiness gates to the selected feature so unrelated draft work does
  not block planning or execution.
- Treat traceability node IDs as feature-local and require explicit
  qualification for cross-feature links.
- Add planning target, context, and modification boundaries plus bounded
  post-gate ambiguity discovery.
- Align make-plan with the shared named-deferral contract.
- Review complete phase changes in every commit mode using worktree snapshots
  that include staged, unstaged, committed, and newly created files.
- Escalate repeated identical verification failures instead of retrying
  indefinitely.

## 0.2.0-beta.6 — 2026-07-23

- Keep single-document preflight audits scoped to their selected target while
  using related artifacts only as context.
- Bound corrective rescans, preserve finding identity by root cause, and stop
  cleanly when minor findings are explicitly accepted.
- Store narrow preflight evidence separately so sibling requirements and whole
  plans cannot advance from an out-of-scope pass.
- Add deterministic validation for preflight scope and convergence contracts.

## 0.2.0-beta.5 — 2026-07-23

- Make `status` a successful observation for structurally valid projects whose
  requirements or plans are not yet execution-ready.
- Treat migrated Claude roadmap, requirement, and plan documents as first-class
  Codex schema-1 artifacts during roadmap presentation.
- Add regression coverage for valid-but-blocked status and invalid status data.

## 0.2.0-beta.4 — 2026-07-23

- Exclude `codeops/_archive` traceability graphs and execution plans from live
  readiness, lifecycle, and task-progress reports.
- Add regression coverage for repositories with large archived project histories.

## 0.2.0-beta.3 — 2026-07-23

- Enforce per-node lifecycle status vocabularies and reopened-ambiguity invalidation.
- Make the migration layout marker the final commit point after required artifacts.
- Retain versioned ambiguity-benchmark, installation-lifecycle, and independent-review evidence.
- Reconcile release claims, platform boundaries, and governing plan state with evidence.

## 0.2.0-beta.2 — 2026-07-23

- Add deterministic traceability, readiness, lifecycle, drift, and strict-config validation.
- Add Codex-native capability roles and optional project agent installation.
- Add compiler, financial, web, distributed, and migration ambiguity lenses.
- Add retained adversarial scenario and Claude 3.12.0 parity evidence.
- Add install, migration, concepts, troubleshooting, CI, and release documentation.

## 0.2.0-beta.1 — 2026-07-23

- First installable Codex-native beta with requirements, planning, execution,
  review, roadmap, migration, documentation, routing, and utility skills.
