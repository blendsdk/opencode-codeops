# Changelog

All notable changes to CodeOps are recorded here.

## Compatibility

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

## Unreleased

### Breaking Changes

- discovery: remove the local Discovery page, its agent tools, its flags, and the `discovery` config
  key; question rounds are asked in chat (see Compatibility).

### Features

- issues: replace the GitHub-only `github-issues` skill with the provider-neutral `issues` skill —
  overview and triage, explicit create, cluster-to-plan hand-off with a tracking parent, pending
  closes, and guarded close/reopen through `scripts/codeops_repo.py`. Existing installs remove the
  marker-owned `github-issues` directory on upgrade.
- issue-capture: capture out-of-scope defects found during work with evidence, dedupe and scrub
  them, approve one batch, and keep a per-repository "CodeOps backlog" dashboard. No new command or
  schema; the existing repository adapter performs every tracker operation.
- ci-watching: after an exec-plan push, watch the pushed HEAD's required CI runs, attribute red
  runs (infrastructure → unrelated → ours), fix our failures once, capture unrelated failures as
  `bug` candidates, and record `## CI watches` in the plan ledger. The adapter now targets the push
  repository, exposes the workflow probe, supports a zero-run grace and `--lines`, and validates
  full commit SHAs.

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
