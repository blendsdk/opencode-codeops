# Execution Plan: Remove the Local Discovery Page and Its Agent Tools

> **Document**: 99-execution-plan.md
> **Parent**: [Index](00-index.md)
> **Last Updated**: 2026-12-02 18:51
> **Progress**: 20/20 tasks (100%)
> **CodeOps Artifact Schema**: 1

## Overview

Implement RD-12 in three phases: the runtime and packaging removal; the config key, guidance, and
documentation removal with chat-only rounds and the legacy-line rule; and the acceptance evidence.
Every phase is specification-first: the oracle is written and run red before the removal. Every
implementation task leaves a verify-green tree except for the phase's own pending spec cases.

**🚨 Update this document after EACH completed task!**

---

## Implementation Phases

| Phase | Title | Tasks |
| ----- | ----- | ----- |
| 1 | Runtime and packaging | 7 |
| 2 | Config key, guidance, and documentation | 9 |
| 3 | Acceptance and evidence | 4 |

**Total: 20 tasks across 3 phases** (no fabricated hour estimates)

> **⚠️ EXECUTION RULE — APPLIES TO EVERY AGENT EXECUTING THIS PLAN:**
>
> The task checkboxes below are the single source of truth for progress. Every transition uses one
> `codeops_plan.py mark` call: `implemented` on `[~]`, `done` on `[x]` only after verify, `blocked`
> on `[!]` with a short note. Only `[x]` counts as complete.

---

## Phase 1: Runtime and Packaging

> **Phase baseline tree**: _(recorded by exec-plan from the phase-start snapshot)_
> **Reasoning**: medium — mechanical removal with one plugin edit and a lockfile change.

### Step 1.1: Specification tests

**Reference**: [03-01](03-01-runtime-and-packaging.md) · [07](07-testing-strategy.md) ST-1, ST-2, ST-4, ST-5, ST-7 · AR-3, 9, 10, 14, 15
**Objective**: Pin the removed runtime and packaging before anything is deleted.

- [x] 1.1.1 [spec-author] Write ST-1 and ST-2 with the isolated Discovery-enabled fixture — `plugin/tool-surface.spec.test.mjs` ✅ (completed: 2026-12-02 18:05; ST-1/ST-2 written; red shows the three Discovery tools)
- [x] 1.1.2 [spec-author] Write ST-4 and ST-5 and re-pin ST-7 — `scripts/page-removal-content.spec.test.mjs`, `scripts/test-selection-docs.impl.test.mjs` ✅ (completed: 2026-12-02 18:05; ST-4/ST-5 written; ST-7 re-pinned)
- [x] 1.1.3 Run the spec cases and record the red result — expected failures only (ST-1 shows the three Discovery tools) ✅ (completed: 2026-12-02 18:05; red: 8 expected failures (ST-1 lists the three Discovery tools; ST-2, ST-4 x2, ST-5, ST-7 x3); 6 pass)

> Mark spec-test tasks `[spec-author]`; the session writes them inline.

**Deliverables**:
- [ ] ST-1, ST-2, ST-4, ST-5, ST-7 are concrete assertions; the red run fails only on the Discovery surface.

**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD --include plugin/tool-surface.spec.test.mjs --include scripts/page-removal-content.spec.test.mjs`
**Task verify evidence**: not yet run (the spec files do not exist until 1.1.2); before them, `select` with these includes chose `plugin.runtime`, `scripts.tooling`, and the dependent `discovery.ui` (2026-12-02). Counts recorded after 1.1.3.
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 1.2: Implementation

**Reference**: [03-01](03-01-runtime-and-packaging.md) §Plugin entry, §Packaging, §Deleted files, §Test map
**Objective**: Make the red cases green by deleting, never by adding.

- [x] 1.2.1 Delete the runtime modules, the UI, the build script, the Discovery runtime/UI tests, and the `discovery.ui` map group; unwire `plugin/index.ts`; remove `build:discovery`, `prepack`, the `discovery-ui` typecheck project, the `files` entries, and the `.gitignore` entry; remove the on-disk `discovery-ui/`; `npm uninstall` exactly the eight UI-only packages — one commit with the subject `feat(discovery)!: remove the local Discovery page and its agent tools` (AR-24) ✅ (completed: 2026-12-02 18:10; page, runtime, build callers, map group, UI deps removed; full gate PASS)
- [x] 1.2.2 Run the spec cases green ✅ (completed: 2026-12-02 18:10; green: ST-1, ST-2, ST-4, ST-5, ST-7 14/14)

**Deliverables**:
- [ ] ST-1, ST-2, ST-4, ST-5, ST-7 pass; `git status --porcelain` shows no `discovery-ui` path.
- [ ] No user data directory is read or deleted.

**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD --include plugin/tool-surface.spec.test.mjs --include scripts/page-removal-content.spec.test.mjs`
**Task verify evidence**: recorded after 1.2.2.
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 1.3: Implementation tests and hardening

**Reference**: [07](07-testing-strategy.md) §Implementation Tests · AR-10
**Objective**: Prove the lockfile and type-check on the modified tree.

- [x] 1.3.1 Run IT-1 and IT-2 (`npm ci --ignore-scripts`, `npm pack --dry-run --ignore-scripts`, `npm ls react esbuild`, `npx tsc --noEmit`) and record the results ✅ (completed: 2026-12-02 18:11; npm ci OK; pack 162 files, 0 discovery-ui; npm ls (empty); tsc OK)
- [x] 1.3.2 Run the phase gate, full `npm run verify`, and the file-size check — record the verdicts ✅ (completed: 2026-12-02 18:16; full verify PASS 1442/0; map ok; touched sources under the size signal; review clean)

**Deliverables**:
- [ ] Phase gate and full verify pass.

**Task verify**: `npx tsc --noEmit`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

---

## Phase 2: Config Key, Guidance, and Documentation

> **Phase baseline tree**: _(recorded by exec-plan from the phase-start snapshot)_
> **Reasoning**: high — many shipped skills, a managed-block contract, the config break, and the methodology boundary.

### Step 2.1: Specification tests

**Reference**: [03-01](03-01-runtime-and-packaging.md) §Config schema, §Config fixtures · [03-02](03-02-skills-and-docs.md) · [07](07-testing-strategy.md) ST-3, ST-6, ST-8…ST-17, §Re-pinned existing cases · AR-2, 4, 6, 7, 8, 12, 13, 16, 17, 22
**Objective**: Pin the config break and the shipped guidance before they change.

- [x] 2.1.1 [spec-author] Write ST-3 and adjust the three `discovery` fixtures (delete at `:478`, `metrics` at `:625`/`:648`) — `scripts/codeops_config.spec.test.mjs`; add ST-6 and ST-8…ST-17 — `scripts/page-removal-content.spec.test.mjs` ✅ (completed: 2026-12-02 18:16; ST-3 + fixtures; ST-6, ST-8…ST-17 written)
- [x] 2.1.2 [spec-author] Re-pin the dependent content suites; delete `scripts/discovery-content.spec.test.mjs` and swap its `content.json` entry for `scripts/page-removal-content.spec.test.mjs` — `scripts/plan-coverage-content.spec.test.mjs`, `scripts/requirements-coverage-content.spec.test.mjs`, `scripts/coverage-hunt-content.spec.test.mjs`, `scripts/setup-repo-content.spec.test.mjs`, `codeops/test-map/content.json` ✅ (completed: 2026-12-02 18:16; 4 suites re-pinned; old content suite deleted (rode along in 97e8ca5); content.json swapped)
- [x] 2.1.3 Run the spec cases and record the red result — expected failures only ✅ (completed: 2026-12-02 18:16; red: 13 oracle cases (ST-6, 8, 9x2, 11x3, 13x2, 14, 15, 16, 17) + 7 re-pinned/ST-3; ST-4/5/12 pass)

**Deliverables**:
- [ ] Every ST-3, ST-6, ST-8…ST-17 case is concrete; absence checks are paired with ST-11/ST-12 positive checks.

**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD --include scripts/page-removal-content.spec.test.mjs --include scripts/codeops_config.spec.test.mjs`
**Task verify evidence**: recorded after 2.1.3.
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 2.2: Removal

**Reference**: [03-01](03-01-runtime-and-packaging.md) §Config schema · [03-02](03-02-skills-and-docs.md) §Flags, §Chat-only question rounds, §Setup defaults, §Legacy managed-line removal, §README, §AGENTS.md, §CHANGELOG
**Objective**: Remove the key and the page from every shipped instruction while keeping the methodology.

- [x] 2.2.1 In one task: remove the `discovery` schema property and the validator docstring mention; delete the toggle script and its test; drop the scaffold key; remove the setup-codeops flags and toggle and add `## Legacy guidance cleanup`; remove the analyze-project `## Discovery switch` and state that the line is never rendered — `schemas/codeops-config.schema.json`, `scripts/codeops_repo.py`, `scripts/discovery-toggle.mjs`, `scripts/discovery-toggle.spec.test.mjs`, `skills/setup-codeops/SKILL.md`, `scaffold.md`, `skills/analyze-project/SKILL.md` ✅ (completed: 2026-12-02 18:33; schema key, toggle, scaffold key removed; setup-codeops cleanup contract; analyze-project never renders the line)
- [x] 2.2.2 Make question rounds chat-only and drop `DQ-*`; delete `_shared/discovery.md` — `skills/make-plan/`, `skills/make-requirements/`, `skills/preflight/`, `_shared/zero-ambiguity-gate.md`, `_shared/coverage-hunt.md` ✅ (completed: 2026-12-02 18:33; question rounds chat-only; DQ keys and page wording gone; Deferred/Accepted Risk ruling kept (AR-25))
- [x] 2.2.3 Update README, CHANGELOG, and the AGENTS.md managed facts and testing block — `README.md`, `CHANGELOG.md`, `AGENTS.md` ✅ (completed: 2026-12-02 18:33; README section removed + CODEOPS_DATA_DIR note; CHANGELOG Compatibility; AGENTS facts and 5-group testing block)
- [x] 2.2.4 Run the spec cases green ✅ (completed: 2026-12-02 18:33; green: 115/115 targeted; full gate PASS (one load flake in codeops_repo_issues re-ran clean, 35/35 x3 alone))

> The content oracle spans 2.2.1–2.2.3, so those tasks are marked `[~]` when implemented and are
> verified together by 2.2.4: each is promoted to `[x]` (and committed in task order) only when the
> 2.2.4 run is green (PF-016).

**Deliverables**:
- [ ] ST-3, ST-6, ST-8…ST-17 and the re-pinned suites pass.
- [ ] The methodology (Full Discovery, `discovery-phases.md`, the coverage hunt) is unchanged apart from the page wording.

**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD --include scripts/page-removal-content.spec.test.mjs --include scripts/codeops_config.spec.test.mjs`
**Task verify evidence**: recorded after 2.2.4.
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 2.3: Implementation tests, review, and hardening

**Reference**: [07](07-testing-strategy.md) IT-3 · [00-index](00-index.md) §Specialist Agents · AR-4, 11
**Objective**: Prove the user-facing error and get the required specialist review.

- [x] 2.3.1 Run IT-3 (a strict adapter command on a `discovery` config in a temp git repo); dispatch `agent-pipeline-reviewer` on the Phase 2 diff, including a `git diff` check that the `CODEOPS-SPECIALISTS` block is unchanged; fix or record every material finding ✅ (completed: 2026-12-02 18:41; IT-3 PASS; pipeline review 1 MAJOR + 1 MINOR fixed; correctness review clean (1 MINOR fixed))
- [x] 2.3.2 Run the phase gate, full `npm run verify`, `check --strict`, and the file-size check — record the verdicts ✅ (completed: 2026-12-02 18:41; full verify PASS 1436/0; map ok; page-removal oracle keep-whole recorded)

**Deliverables**:
- [ ] IT-3 fails with `invalid-input` naming `/discovery`; specialist review recorded; phase gate, full verify, and `map ok` pass.

**Task verify**: `node bin/codeops-test.mjs check --strict`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

---

## Phase 3: Acceptance and Evidence

> **Phase baseline tree**: _(recorded by exec-plan from the phase-start snapshot)_
> **Reasoning**: high — release/acceptance gate.

### Step 3.1: Acceptance

**Reference**: RD-12 AC-1…AC-11 · [07](07-testing-strategy.md) §Acceptance smoke · AR-1…24
**Objective**: Prove the RD is delivered and leave durable evidence.

- [x] 3.1.1 Run the AC-8 smoke on a temp fixture with a fresh agent reading only the setup-codeops cleanup text; record the byte diff — `plans/remove-discovery/05-findings.md` ✅ (completed: 2026-12-02 18:42; smoke byte-exact (557→480); wording clarified)
- [x] 3.1.2 Record the AC-1…AC-11 evidence map — `plans/remove-discovery/05-findings.md` ✅ (completed: 2026-12-02 18:42; AC-1…AC-11 mapped)
- [x] 3.1.3 Run one independent acceptance review on the full plan diff; fix or record every material finding ✅ (completed: 2026-12-02 18:47; acceptance review: AC-1…AC-11 delivered, 0 findings; release dry-run 3.1.0 -> 4.0.0 (major))
- [x] 3.1.4 Run the final full verify and `check --strict`, mark RD-12 Done on the roadmap, and complete the plan — `plans/00-roadmap.md` ✅ (completed: 2026-12-02 18:51; final verify PASS 1436/0; map ok; RD-12 Done)

**Deliverables**:
- [ ] AC-1…AC-11 each cite a test, a command result, or the smoke with its residual limit.
- [ ] `npm run verify` passes; `node bin/codeops-test.mjs check --strict` reports `map ok`.
- [ ] Roadmap RD-12 is Done.

**Task verify**: `node bin/codeops-test.mjs check --strict`
**Verify (gate)**: `npm run verify`
**Verify**: `npm run verify`

---

## Dependencies

```text
Phase 1 (runtime and packaging)
    ↓
Phase 2 (config key, guidance, documentation)
    ↓
Phase 3 (acceptance)
```

---

## Success Criteria

1. All phases completed and marked.
2. Full `npm run verify` passes.
3. The test map is strict-valid with five groups.
4. Every RD-12 AC has evidence or a recorded residual limit.
5. No user data is read or deleted; no test binds a fixed port or writes the real home, temp, or data directory.
6. README, AGENTS.md, and CHANGELOG updated.
7. Roadmap RD-12 Done.
