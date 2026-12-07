# Execution Plan: repository-local scratch and template roots

> **Parent**: [Index](00-index.md)
> **Last Updated**: 2026-12-07 18:39
> **Progress**: 21/21 tasks (100%)
> **CodeOps Artifact Schema**: 1

## Implementation Phases

| Phase | Title | Tasks | Dependency |
|---|---|---|---|
| 1 | Correct installer template provenance | 6 | None |
| 2 | Deliver the coordinated repository-scratch contract | 8 | Phase 1, including required specialist review |
| 3 | Enable automatic effort by default and prove acceptance | 7 | Phase 2 |

**Total: 21 tasks across 3 implementation phases and 9 ordered sessions.**
No implementation task is complete merely because this plan exists.

> **EXECUTION RULE — every executing agent**
>
> The phase checkboxes below are the sole progress authority. Each task appears once.
> Record implementation as `[~]`, verification as `[x]`, and blockers as `[!]` with a visible
> reason using:
> `python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_plan.py" mark --plan plans/fix-repo-temp-and-template-roots --task <id> --state implemented|done|blocked`.
> For a blocker also pass `--note "<short reason>"`. The helper updates timestamps and the
> progress header. Resume the first `[~]`, otherwise the first `[ ]`; never batch marks or
> hand-edit completion. Only verified `[x]` tasks count as done.

Record a phase-start baseline through the executor's existing snapshot mechanism. Task-local
verification uses the valid test map and explicitly included feature specs; each phase's full
gate is mandatory. Commit behavior belongs to `exec-plan` and the `git-commit` skill, not this
plan. No commit, push, release or issue close is authorised merely by planning approval.

Each Session *.2 contains one atomic implementation-and-green task. Its numbered substeps are
an ordered work checklist, not independently completion-gated tasks. Mark that task `[~]`
before verification and promote it only after its whole implementation and declared specs are
green. Factual resume notes may identify the last substep worked on without claiming verified
completion. Do not skip tests, relax the executor's task gate or add task-transaction machinery.
The consolidation preserves all original work; specification authoring/red evidence, later
hardening, required reviews and acceptance remain separate.

## Phase 1: installer provenance (gh:5)

> **Reasoning**: high — source provenance, generation compatibility and output ownership
> **Phase baseline tree**: 1c514fde5c54ba4512af32a0630a16fd251c69d8

**Scope mode:** strict. Baseline: package-first installer templates with bounded required-input
preflight; no new subsystem or output-ownership changes.
**Expected modification set:** `scripts/install_agents.py`,
`scripts/install-agent-root.spec.test.mjs`, `scripts/install-agent-root.impl.test.mjs`,
`codeops/file-size-decisions.md`, `CHANGELOG.md`, this plan's execution/findings documents and the
T-14 roadmap row. The installer release note is recorded here to satisfy repository policy at the
first green implementation commit; Phase 2 still owns the scratch/cleanup release notes.

**Reference:** [03-03](03-03-template-resolution.md); AR-4/12.
Required independent specialist: `agent-pipeline-reviewer`.

### Session 1.1 — Specification tests before implementation

- [x] 1.1.1 [spec-author] Add copied-package provenance specifications — `scripts/install-agent-root.spec.test.mjs`; ST-1–5. ✅ (completed: 2026-12-07 14:13; 39 contract cases authored; syntax passed; expected red confirmed (39 failed, 0 skipped); implementation untouched)
- [x] 1.1.2 Run only the declared provenance specification file and record red evidence — ST-1–5; explain any pre-existing passes. ✅ (completed: 2026-12-07 14:17; Declared provenance spec only: expected RED, 39 failed, 0 passed/skipped; log cleaned)

### Session 1.2 — Implementation and green

- [x] 1.2.1 Deliver installer provenance and verify it green as one task — `scripts/install_agents.py`; 03-03, AR-4/12, ST-1–5. Complete the ordered substeps below before task promotion. ✅ (completed: 2026-12-07 14:31; 117 targeted tests green; repeated npm run verify passed typecheck, all tests and version parity; doc self-check clean)

1. Implement real-script-package-first selection and required-template preflight before output writes.
2. Add one stderr source notice and correct failure advice without altering generated content.
3. Run `scripts/install-agent-root.spec.test.mjs` green and existing installer/golden regressions.

### Session 1.3 — Implementation tests and phase gate

- [x] 1.3.1 Add focused resolver/preflight error and source/output isolation tests — `scripts/install-agent-root.impl.test.mjs`; 03-03. ✅ (completed: 2026-12-07 14:37; 7 hardening probes and 124 installer tests pass; reader-construction descriptor leak fixed; npm run verify passed)
- [x] 1.3.3 Resolve file-size verdict for `scripts/install_agents.py` — explicit user decision required; no extraction authorised. ✅ (completed: 2026-12-07 15:21; User declined split; helper-recorded keep-whole row is current at 1477 lines; full gate passed)
- [x] 1.3.2 Obtain `agent-pipeline-reviewer` review, resolve findings and run the full phase gate — `scripts/install_agents.py` and provenance tests; record evidence in execution findings. ✅ (completed: 2026-12-07 15:21; All four approved findings fixed; single correctness and specialist re-reviews clean; 128 targeted tests and final npm run verify passed)

**Declared specs:** `scripts/install-agent-root.spec.test.mjs`.
**Verify (gate):** `npm run verify`.

## Phase 2: coordinated repository-scratch contract (gh:8)

> **Reasoning**: high — filesystem security, shared-runtime boundaries and path compatibility
> **Phase baseline tree**: e5200eb273c2f87632700383c4f950107e7bf7de

**Scope mode:** strict; auto-design active for eligible technical mechanisms only. Preserve the
approved existing-helper/plugin/Python/instruction design; no dependency, path framework,
ownership service or session transport.
**Expected modification set:** the Phase 2 deliverables and named source/test/instruction/generated
paths below, this plan's documents, T-14 roadmap metadata and `codeops/file-size-decisions.md`.
AR-14 additionally authorises `codeops/test-map/bin.json` (one existing-group test-path entry)
and `scripts/issue-capture-content.spec.test.mjs` (one superseded cleanup expectation).

**Reference:** [03-01](03-01-repository-scratch.md), 03-02 binding/Python sections, 03-03 regeneration;
AR-1/2/4/5/7/10/11/12.

This is one coordinated phase: changing the required root APIs alone would break their consumers.
Do not declare a helper-only phase complete while the plugin, Python CLI, fixtures or shipped
hygiene instructions still use incompatible contracts. Keep each task bounded, but complete
the entire phase before its full gate and review.

### Session 2.1 — Specification tests before implementation

- [x] 2.1.1 [spec-author] Add real-Git root/ignore and filesystem-boundary specifications — `bin/repository-tmp.spec.test.mjs`, `tests/security/security.repository-scratch.spec.test.mjs`; ST-6–13. ✅ (completed: 2026-12-07 15:32; 42 independent core/security cases authored; syntax clean; expected red 36 failures, 6 explained passes, 0 skipped; no implementation change)
- [x] 2.1.2 [spec-author] Add real plugin-to-Python binding specifications and independent-root CLI cases — `plugin/repository-effort.spec.test.mjs`, `scripts/effort.spec.test.mjs`; ST-14–20/30. ✅ (completed: 2026-12-07 15:45; Independent binding/CLI oracles validated: syntax clean; expected red 19 failures, 3 explained passes, 0 skipped; unchanged provider oracles retained)
- [x] 2.1.3 [spec-author] Add conservative-lifecycle and contradictory-hygiene specifications — `plugin/temp-lifecycle.spec.test.mjs`, `scripts/hygiene-content.spec.test.mjs`; ST-12/27a/28. Do not introduce the Phase 3 ST-27b oracle yet. ✅ (completed: 2026-12-07 16:02; Lifecycle/hygiene oracles validated after authoring corrections: syntax clean; expected red 47 failures, 14 existing-contract passes, 0 skipped; no Phase3 default assertion)
- [x] 2.1.4 Run Phase 2 declared specifications only; record red failures and explicitly identify the superseded legacy path/sweep assertions — ST-6–20/27a/28/30, AR-10/11. ST-30's installed-version mismatch matrix remains live acceptance work in 3.3.3. ✅ (completed: 2026-12-07 16:03; All six declared specs only: expected RED, 125 tests, 102 failed, 23 explained passes, 0 skipped; superseded assertions recorded; logs cleaned)

### Session 2.2 — Implementation and green

- [x] 2.2.1 Deliver the coordinated repository-scratch contract and verify it green as one task — 03-01/02 binding/Python, 03-03 regeneration; ST-6–20/27a/28 and the Phase 2 legacy-state portion of ST-30. Complete all ordered substeps below before task promotion. ✅ (completed: 2026-12-07 16:51; Coordinated scratch/helper/Python/plugin/instruction/regeneration contract green; final full gate 1595 passed, 0 failed/skipped; map and documentation checks clean)

1. Implement strict explicit-CWD Git-root discovery and required repository-aware path APIs in
   `bin/lib/tmp-hygiene.mjs` and `bin/lib/tmp-hygiene.d.mts`. Apply the child-only `GIT_` filter
   consistently to root/index/ignore calls; cover the new ST-6/7/10 environment cases.
2. Implement narrow ignore provisioning, tracked-content refusal and safe path readiness in the
   existing temp helper; add this project's anchored `.gitignore` rule.
3. Remove age-only runtime deletion and unused sweep-only exports/declarations without a
   replacement service. Preserve foreign/runtime directories under AR-11.
4. Require the same repository context and safe state/read/trace targets in
   `bin/lib/reasoning-effort.mjs` and its `.d.mts`; ST-11/16/19.
5. Add independently verified `--root` to Python set/clear/status and handle atomic-write failures
   in `scripts/codeops_effort.py`; use the identical child-only Git rule; ST-14–16.
6. Bind setup-scoped runtime identity, shell export, reads, tracing and failure notices in
   `plugin/index.ts`; remove the startup sweep; ST-8/14/17–19.
7. Migrate only superseded temp-path fixtures/assertions in `bin/tmp-hygiene.impl.test.mjs`,
   `bin/reasoning-effort.spec.test.mjs`, `bin/reasoning-effort.impl.test.mjs`,
   `bin/effort-vocabulary.spec.test.mjs`, `bin/effort-vocabulary.impl.test.mjs` and
   `plugin/temp-lifecycle.spec.test.mjs`; preserve unrelated oracles.
8. Update `_shared/workspace-hygiene.md`, `standards/coding-standards.md` and
   `standards/coding-standards-full.md`. Correct active fallback and safe `--root` examples in
   `_shared/issue-capture.md`, `skills/exec-plan/execution-protocol.md` and
   `skills/git-commit/SKILL.md`; ST-27a. Leave default activation to Phase 3.
9. Align only hygiene footers in these existing skill sources:
   `analyze-agents`, `analyze-project`, `assess-file-size`, `clean-comments`, `exec-plan`,
   `git-commit`, `grill-me`, `issues`, `make-plan`, `make-requirements`, `organize-tests`,
   `outcome-review`, `preflight`, `retro-requirements`, `roadmap`, `setup-codeops`, `setup-repo`,
   `setup-routing`, `techdocs` and `upgrade-plan` (`skills/<name>/SKILL.md`); ST-27a.
10. Align the 14 `agent-templates/` hygiene sources: `codebase-scout.md`,
    `design-challenger.md`, `perf-auditor.md`, `phase-reviewer.md`, `plan-task-executor.md`,
    `plan-task-executor-opus.md`, `preflight-auditor.md`, `security-auditor.md`,
    `spec-test-author.md`, `financial-integrity-auditor.md`, `concurrency-auditor.md`,
    `semantics-reviewer.md`, `domain-specialist-reviewer.md` and
    `domain-specialist-executor.md`; ST-27a.
11. Regenerate all 12 packaged catalog roles and existing managed local catalog copies through
    the canonical generator: `explorer`, `design-challenger`, `performance-auditor`,
    `correctness-reviewer`, `executor`, `demanding-executor`, `preflight-auditor`,
    `security-auditor`, `spec-test-author`, `financial-integrity-auditor`, `concurrency-auditor`
    and `semantics-reviewer` (`agents/<role>.md` and `.opencode/agents/<role>.md`).
    Preserve hand-authored files and use ordinary output directories; 03-03, ST-28.
12. Regenerate `scripts/fixtures/catalog-executor.golden.md` and
    `.opencode/agents/agent-pipeline-reviewer.md` through the canonical generator; ST-28.
13. Document scratch/cleanup behavior and scoped compatibility in `README.md` and `CHANGELOG.md`.
14. Run every Phase 2 declared specification green and generation/parity regressions.
    Fix implementation, not accepted oracles. ST-30's live mismatch matrix belongs to 3.3.3.

### Session 2.3 — Implementation tests and phase gate

- [x] 2.3.1 Add bounded failure/interleaving coverage using existing patterns — `plugin/repository-effort.impl.test.mjs`, `scripts/effort.impl.test.mjs`, `bin/tmp-hygiene.impl.test.mjs`; 03-01/02. ✅ (completed: 2026-12-07 16:59; 15 hardening probes pass; schema/status errors fixed; npm run verify passed all 1603 tests, typecheck and version parity; no skips)
- [x] 2.3.3 Resolve file-size verdict for `bin/lib/reasoning-effort.mjs` — explicit user decision required; no trace extraction authorised. ✅ (completed: 2026-12-07 17:23; Explicit split decline recorded; keep-whole row current at 739 lines; no source or behavior change; previous full gate 1603 passed)
- [x] 2.3.2 Obtain security/concurrency review and required `agent-pipeline-reviewer` artifact review; remeasure touched files, check the test map and run the full phase gate — record actual scope and limitations in execution findings. ✅ (completed: 2026-12-07 17:36; All four single re-reviews clear; clean checkout 56 pass; full gate 1607 pass, zero failures/skips; map and roadmap checks pass)

**Declared specs:** `bin/repository-tmp.spec.test.mjs`,
`tests/security/security.repository-scratch.spec.test.mjs`,
`plugin/repository-effort.spec.test.mjs`, `scripts/effort.spec.test.mjs`,
`scripts/hygiene-content.spec.test.mjs`, `plugin/temp-lifecycle.spec.test.mjs`.
**Verify (gate):** `npm run verify`.

## Phase 3: default automatic effort and acceptance (gh:8)

> **Reasoning**: high — user-visible defaults, shared-state limitations and compatibility
> **Phase baseline tree**: 65cba62559f506a688e4124bbfe22acd8943b78c

**Scope mode:** strict; existing instruction blocks and shared contracts only. No executable
Markdown parser, new transport, framework or session-ownership mechanism.
**Expected modification set:** the Phase 3 source/test/reference paths named below, this plan's
documents, `codeops/file-size-decisions.md` and T-14 roadmap metadata.

**Reference:** [03-02](03-02-effort-runtime.md); AR-2/3/8/10.
Phase 1's provenance behavior remains a mandatory regression gate for issue gh:5.

### Session 3.1 — Specification tests before implementation

- [x] 3.1.1 [spec-author] Add instruction-contract specifications for all supported options, defaults, packet/cleanup paths and truthful notices — `scripts/automatic-effort-defaults.spec.test.mjs`; ST-21–26/27b. Include forced-level/no-suggestion precedence and the canonical coverage-hunt opt-out exception. ✅ (completed: 2026-12-07 17:42; Oracle authorship validated against approved contracts; 56 content cases, expected red 45/11, no implementation edits)
- [x] 3.1.2 Run the declared default-effort specifications only and record red evidence — ST-21–26/27b; preserve unchanged provider/precedence oracles. ✅ (completed: 2026-12-07 17:42; Expected-red exit 1 confirmed before implementation; log cleaned; provider and precedence oracles untouched)

### Session 3.2 — Implementation and green

- [x] 3.2.1 Deliver default automatic effort and verify it green as one task — 03-02, AR-2/3/8/10; ST-20–26/27b. Complete the ordered substeps below before task promotion. ✅ (completed: 2026-12-07 17:50; 151 content/regression cases and full verify 1663 tests pass; typecheck/version4.0.1; documented accepted shared limits; no parser or transport)

1. Update owning default/opt-out/state/disclosure rules in `_shared/reasoning-effort.md` and
   `_shared/quality-profile.md`, plus only current FR-13 in
   `requirements/RD-03-independence-and-effort.md`. Preserve whole-run forced-level precedence
   and the accepted shared-state limitation.
2. Align the six non-execution option blocks: `skills/make-requirements/SKILL.md`,
   `skills/make-plan/SKILL.md`, `skills/preflight/SKILL.md`, `skills/grill-me/SKILL.md`,
   `skills/retro-requirements/SKILL.md` and `skills/upgrade-plan/SKILL.md`; ST-21–24/26.
3. Align `skills/exec-plan/SKILL.md` and `skills/exec-plan/execution-protocol.md`: automatic
   packet composition, default/bare no-suggestion inheritance, forced-level precedence,
   opt-out and wrap-up; ST-23–26.
4. Align `_shared/coverage-hunt.md` packet/allocation rules and existing
   `scripts/coverage-hunt-content.spec.test.mjs` assertions with contribution-only opt-out.
   Preserve independent explicit markers/routing; add no transport.
5. Align `skills/setup-routing/routing.md`, `README.md` and `CHANGELOG.md`; ST-27b.
6. Run default-effort specifications green and existing reasoning/disclosure/coverage-content
   regressions; ST-20–26/27b. Keep Phase 2 ST-27a hygiene assertions as regressions.

### Session 3.3 — Implementation tests, full gate and acceptance

- [x] 3.3.1 Add focused content/lifecycle hardening without a Markdown-execution harness — `scripts/automatic-effort-defaults.impl.test.mjs`; 03-02, ST-21–26/27b. ✅ (completed: 2026-12-07 18:01; Five hardening cases and full verify1668 pass; transient unchanged adapter retry isolated and full gate repeated; typecheck/version4.0.1)
- [x] 3.3.2 Review the final change, remeasure touched files, check the map and run full verification with every feature specification included — `npm run verify`; ST-1–26/27a/27b/28 and automated legacy-state checks from ST-30; live evidence remains 3.3.3. ✅ (completed: 2026-12-07 18:31; Live-discovered AR17 fix: single re-review clear; full gate1669 pass; typecheck/version4.0.1; map and size checks clean)
- [x] 3.3.3 Perform isolated installed-package and real-host multi-repository/worktree acceptance; record actual applied-effort evidence and blockers — ST-29/30, 07 acceptance smoke. ✅ (completed: 2026-12-07 18:31; Actual OpenCode2.4.5 + npm-installed package: multi-worktree exact applied levels, skill options, trace/unavailable/unload, both mismatch rejections and coherent upgrade/rollback verified; no global config edits)
- [x] 3.3.4 Record acceptance/cleanup evidence and release compatibility handoff in execution findings; leave issue closing, commits and publication to separately authorised workflows. ✅ (completed: 2026-12-07 18:39; Acceptance/compatibility handoff and issue-close guards recorded; owned fixtures/sessions/servers cleaned; final post-cleanup verify1669 pass, typecheck/version4.0.1)

**Declared specs:** `scripts/automatic-effort-defaults.spec.test.mjs`,
`scripts/reasoning-effort-content.spec.test.mjs`, `scripts/effort-disclosure-content.spec.test.mjs`,
`scripts/coverage-hunt-content.spec.test.mjs`,
plus the previous phases' regression specifications.
**Verify (gate):** `npm run verify`.

## Completion criteria

All tasks verified, all R-1–12 satisfied, required reviews completed, full gate green, mandatory
live/package smokes evidenced, and only owned temporary artifacts cleaned. A blocked smoke or
unresolved material review finding prevents a completion claim.

The contribution-only opt-out and existing concurrent state-clear risk remain accepted
limitations under AR-8. Do not report them as fixed. No issue is closed by this checklist alone.
