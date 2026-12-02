# Execution Plan: Remove the Local Discovery Page and Its Agent Tools

> **Document**: 99-execution-plan.md
> **Parent**: [Index](00-index.md)
> **Last Updated**: 2026-12-02 19:10
> **Progress**: 0/23 tasks (0%)
> **CodeOps Artifact Schema**: 1

## Overview

Implement RD-12 in three phases: the runtime, config, and packaging removal; the guidance and
documentation removal with chat-only rounds and the legacy-line rule; and the acceptance evidence.
Every phase is specification-first: the oracle is written and run red before the removal.

**🚨 Update this document after EACH completed task!**

---

## Implementation Phases

| Phase | Title | Tasks |
| ----- | ----- | ----- |
| 1 | Runtime, config, and packaging | 10 |
| 2 | Guidance and documentation | 9 |
| 3 | Acceptance and evidence | 4 |

**Total: 23 tasks across 3 phases** (no fabricated hour estimates)

> **⚠️ EXECUTION RULE — APPLIES TO EVERY AGENT EXECUTING THIS PLAN:**
>
> The task checkboxes below are the single source of truth for progress. Every transition uses one
> `codeops_plan.py mark` call: `implemented` on `[~]`, `done` on `[x]` only after verify, `blocked`
> on `[!]` with a short note. Only `[x]` counts as complete.

---

## Phase 1: Runtime, Config, and Packaging

> **Phase baseline tree**: _(recorded by exec-plan from the phase-start snapshot)_
> **Reasoning**: medium — mechanical removal with one plugin edit and a lockfile change.

### Step 1.1: Specification tests

**Reference**: [03-01](03-01-runtime-and-packaging.md) · [07](07-testing-strategy.md) ST-1…ST-7 · AR-3, 4, 8, 9, 10, 13, 14, 15
**Objective**: Pin the removed runtime, config key, and packaging before anything is deleted.

- [ ] 1.1.1 [spec-author] Write ST-1 and ST-2 with the isolated Discovery-enabled fixture — `plugin/tool-surface.spec.test.mjs`
- [ ] 1.1.2 [spec-author] Write ST-3 and switch the three `discovery` fixtures to `metrics` — `scripts/codeops_config.spec.test.mjs`
- [ ] 1.1.3 [spec-author] Write ST-4…ST-6 and re-pin ST-7 — `scripts/page-removal-content.spec.test.mjs`, `scripts/test-selection-docs.impl.test.mjs`
- [ ] 1.1.4 Run the spec cases and record the red result — expected failures only (ST-1 shows the three Discovery tools)

> Mark spec-test tasks `[spec-author]`; the session writes them inline.

**Deliverables**:
- [ ] ST-1…ST-7 are concrete assertions; the red run fails only on the Discovery surface.

**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD --include plugin/tool-surface.spec.test.mjs --include scripts/page-removal-content.spec.test.mjs`
**Task verify evidence**: the task gate selected and passed 2 groups (`content.guidance`, `scripts.tooling`) on 2026-12-02 during authoring; the spec counts are recorded after 1.1.4.
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 1.2: Implementation

**Reference**: [03-01](03-01-runtime-and-packaging.md) §Plugin entry, §Config schema, §Packaging, §Deleted files, §Test map
**Objective**: Make the red cases green by deleting, never by adding.

- [ ] 1.2.1 Delete the runtime modules, the UI, the build script, and the Discovery runtime/UI tests; unwire `plugin/index.ts`; remove the on-disk `discovery-ui/` — one commit `feat(discovery)!: remove the local Discovery page and its agent tools`
- [ ] 1.2.2 Remove the `discovery` schema property and the validator docstring mention — `schemas/codeops-config.schema.json`, `scripts/codeops_repo.py`
- [ ] 1.2.3 Remove the build/prepack/typecheck/files entries, `npm uninstall` the eight UI packages, drop the `.gitignore` entry, delete the `discovery.ui` map group — `package.json`, `package-lock.json`, `.gitignore`, `codeops/test-map/discovery-ui.json`
- [ ] 1.2.4 Run the spec cases green

**Deliverables**:
- [ ] ST-1…ST-7 pass; `git status --porcelain` shows no `discovery-ui` path.
- [ ] No user data directory is read or deleted.

**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD --include plugin/tool-surface.spec.test.mjs --include scripts/page-removal-content.spec.test.mjs`
**Task verify evidence**: recorded after 1.2.4.
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 1.3: Implementation tests and hardening

**Reference**: [07](07-testing-strategy.md) §Implementation Tests · AR-4, 10
**Objective**: Prove the lockfile, type-check, and the user-facing error on the modified tree.

- [ ] 1.3.1 Run IT-1…IT-3 (`npm ci --ignore-scripts`, `npm pack --dry-run --ignore-scripts`, `npm ls react esbuild`, `npx tsc --noEmit`, a strict adapter command on a `discovery` config) and record the results
- [ ] 1.3.2 Run the phase gate, full `npm run verify`, and the file-size check — record the verdicts

**Deliverables**:
- [ ] Phase gate and full verify pass.
- [ ] The strict adapter command fails with `invalid-input` naming `/discovery`.

**Task verify**: `npx tsc --noEmit`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

---

## Phase 2: Guidance and Documentation

> **Phase baseline tree**: _(recorded by exec-plan from the phase-start snapshot)_
> **Reasoning**: high — many shipped skills, a managed-block contract, and the methodology boundary.

### Step 2.1: Content specification tests

**Reference**: [03-02](03-02-skills-and-docs.md) · [07](07-testing-strategy.md) ST-8…ST-17, §Re-pinned existing cases · AR-2, 6, 7, 12, 13, 16, 17, 22
**Objective**: Pin the shipped guidance before it changes.

- [ ] 2.1.1 [spec-author] Add ST-8…ST-17 — `scripts/page-removal-content.spec.test.mjs`
- [ ] 2.1.2 [spec-author] Re-pin the dependent content suites — `scripts/plan-coverage-content.spec.test.mjs`, `scripts/requirements-coverage-content.spec.test.mjs`, `scripts/coverage-hunt-content.spec.test.mjs`, `scripts/setup-repo-content.spec.test.mjs`
- [ ] 2.1.3 Run the content oracle and record the red result — expected failures only

**Deliverables**:
- [ ] Every ST-8…ST-17 case is a concrete assertion over shipped files; absence checks are paired with ST-11/ST-12 positive checks.

**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD --include scripts/page-removal-content.spec.test.mjs`
**Task verify evidence**: recorded after 2.1.3.
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 2.2: Guidance removal

**Reference**: [03-02](03-02-skills-and-docs.md) §Flags, §Chat-only question rounds, §Setup defaults, §Legacy managed-line removal, §README, §AGENTS.md, §Content test map, §CHANGELOG
**Objective**: Remove the page from every shipped instruction while keeping the methodology.

- [ ] 2.2.1 Remove the setup/analyze flags and toggle; add the legacy-line contract; drop the scaffold key; delete the toggle script and its test — `skills/setup-codeops/SKILL.md`, `scaffold.md`, `skills/analyze-project/SKILL.md`, `scripts/discovery-toggle.mjs`, `scripts/discovery-toggle.spec.test.mjs`
- [ ] 2.2.2 Make question rounds chat-only and drop `DQ-*`; delete `_shared/discovery.md` and the old content test; register the new content suite — `skills/make-plan/`, `skills/make-requirements/`, `skills/preflight/`, `_shared/zero-ambiguity-gate.md`, `_shared/coverage-hunt.md`, `codeops/test-map/content.json`
- [ ] 2.2.3 Update README, CHANGELOG, and the AGENTS.md managed facts and testing block — `README.md`, `CHANGELOG.md`, `AGENTS.md`
- [ ] 2.2.4 Run the content oracle green

**Deliverables**:
- [ ] ST-8…ST-17 and the re-pinned suites pass.
- [ ] The methodology (Full Discovery, `discovery-phases.md`, the coverage hunt) is unchanged apart from the page wording.

**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD --include scripts/page-removal-content.spec.test.mjs`
**Task verify evidence**: recorded after 2.2.4.
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 2.3: Review and hardening

**Reference**: [00-index](00-index.md) §Specialist Agents · AR-11
**Objective**: Get the required specialist review of the managed-block and legacy-line changes.

- [ ] 2.3.1 Dispatch `agent-pipeline-reviewer` on the Phase 2 diff; fix or record every material finding
- [ ] 2.3.2 Run the phase gate, full `npm run verify`, `check --strict`, and the file-size check — record the verdicts

**Deliverables**:
- [ ] Specialist review recorded; phase gate, full verify, and `map ok` pass.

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

- [ ] 3.1.1 Run the AC-8 smoke on a temp fixture with a fresh agent reading only the setup-codeops cleanup text; record the byte diff — `plans/remove-discovery/05-findings.md`
- [ ] 3.1.2 Record the AC-1…AC-11 evidence map — `plans/remove-discovery/05-findings.md`
- [ ] 3.1.3 Run one independent acceptance review on the full plan diff; fix or record every material finding
- [ ] 3.1.4 Run the final full verify and `check --strict`, mark RD-12 Done on the roadmap, and complete the plan — `plans/00-roadmap.md`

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
Phase 1 (runtime, config, packaging)
    ↓
Phase 2 (guidance and documentation)
    ↓
Phase 3 (acceptance)
```

---

## Success Criteria

1. All phases completed and marked.
2. Full `npm run verify` passes.
3. The test map is strict-valid with five groups.
4. Every RD-12 AC has evidence or a recorded residual limit.
5. No user data is read or deleted; no test binds a fixed port.
6. README, AGENTS.md, and CHANGELOG updated.
7. Roadmap RD-12 Done.
