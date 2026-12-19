# Execution Plan: Project Registry

> **Document**: 99-execution-plan.md
> **Parent**: [Index](00-index.md)
> **Last Updated**: 2026-12-19 16:28
> **Progress**: 14/14 tasks (100%)
> **CodeOps Artifact Schema**: 1

## Overview

Two phases, each in the compressed specification-first form: phase 1 builds the registry,
`register-projects` and registration; phase 2 builds the update loop and wires it into
`install`/`update`/`upgrade`/`status`, then documents the feature.

**🚨 Update this document after EACH completed task!**

---

## Implementation Phases

| Phase | Title | Tasks |
| ----- | ----- | ----- |
| 1 | Registry, scan and registration | 6 |
| 2 | Update loop, upgrade and docs | 8 |

**Total: 14 tasks across 2 phases**

> **⚠️ EXECUTION RULE — APPLIES TO EVERY AGENT EXECUTING THIS PLAN:**
>
> The task checkboxes in the phase sections below are the **single source of truth** for
> progress. Every task line appears exactly once in this document. The executing agent MUST:
>
> 1. **Record every transition with one call** —
>    `python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_plan.py" mark --plan <this plan's folder>
>    --task <id> --state implemented` on implementation (`[~]`), `--state done` on verify pass
>    (`[x]`), `--state blocked --note "<short reason>"` on a blocker (`[!]`). `mark` writes the
>    timestamped status suffix, refreshes the Progress header and Last Updated stamp (only `[x]`
>    counts as complete), and prints the progress bar — never batch or hand-edit updates (the one
>    exception: restoring a resolved `[!]` task to `[ ]` before it is implemented).
> 2. **Resume** by scanning the phase sections top-to-bottom: the first `[~]` task is resumed
>    first, else the first `[ ]` task. The plan lifecycle is `Ready`, `Executing`, `Done`, or
>    `Blocked`, derived from these markers.

---

## Phase 1: Registry, scan and registration

> **Phase baseline tree**: `d714379b0f9c49305dcf31087ed0f519880ba00a`
> **Reasoning**: medium — new self-contained module and command following existing patterns

### Step 1.1: Registry, scan and registration

**Reference**: [03-01](03-01-registry-and-scan.md) · AR-2..AR-6, AR-10, AR-11, AR-15..AR-19, AR-23, AR-24
**Objective**: The registry exists, `register-projects` fills and cleans it, and opening or installing a project registers it.

- [x] 1.1.1 [spec-author] Write ST-1..ST-17 in `bin/project-registry.spec.test.mjs` and ST-18..ST-21 in `plugin/project-registration.spec.test.mjs` (07) ✅ (completed: 2026-12-19 15:59; ST-1..ST-21 written in two new spec files)
- [x] 1.1.2 Red phase: run both declared spec files; every case fails except the guards ST-19..ST-21 (07 §Specification Tests) ✅ (completed: 2026-12-19 15:59; red: registry spec cannot load (module missing); plugin ST-18 red, guards ST-19..21 green)
- [x] 1.1.3 Implement `bin/lib/project-registry.mjs` + `bin/lib/project-registry.d.mts`, the `register-projects` command and top-level project-install registration in `bin/index.mjs`, and plugin registration in `plugin/index.ts` (03-01); give the existing project-scope install calls in `bin/index.spec.test.mjs` a temporary `home` (07 §Home isolation rule) ✅ (completed: 2026-12-19 16:03; task verify PASS (bin.runtime, plugin.runtime); tsc clean)
- [x] 1.1.4 Green phase: both declared spec files pass; existing `bin/` and `plugin/` suites still pass ✅ (completed: 2026-12-19 16:03; green: 21/21 new spec; bin/plugin task groups PASS)
- [x] 1.1.5 Write impl tests in `bin/project-registry.impl.test.mjs` (07 §Implementation Tests, registry/scan rows) ✅ (completed: 2026-12-19 16:05; 5 impl cases; fixed scan abort on an unreadable folder; task verify PASS)
- [x] 1.1.6 Phase gate: `npm run verify` green ✅ (completed: 2026-12-19 16:09; npm run verify exit 0, 1732/1732)

**Deliverables**:
- [ ] `register-projects` works end to end against temporary homes
- [ ] All verification passing

**Test slices**: `bin.runtime`, `plugin.runtime` (task tier)
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase tree> --include bin/project-registry.spec.test.mjs --include plugin/project-registration.spec.test.mjs`
**Verify (gate)**: `npm run verify`

---

## Phase 2: Update loop, upgrade and docs

> **Phase baseline tree**: `666e89f7bbd855fdbb72eed10f8928ec9c0ab34d`
> **Reasoning**: high — writes into many repositories; correctness and safety sensitive

### Step 2.1: Update loop and command integration

**Reference**: [03-02](03-02-update-loop.md) · AR-7, AR-8, AR-12..AR-14, AR-16, AR-17, AR-19..AR-21
**Objective**: One `install`/`update`/`upgrade` updates every registered project that is behind, safely and visibly.

- [x] 2.1.1 [spec-author] Write ST-22..ST-38 in `bin/project-loop.spec.test.mjs` (07) ✅ (completed: 2026-12-19 16:20; ST-22..ST-38 in a new spec file)
- [x] 2.1.2 Red phase: run the declared spec file; every case except ST-34 fails ✅ (completed: 2026-12-19 16:20; red: 15/17 fail; guards ST-34 and ST-38 (absence-only) pass)
- [x] 2.1.3 Implement `bin/lib/project-loop.mjs` and wire it into `bin/index.mjs` (loop, `--all-projects`, `status`, help) (03-02 §runProjectLoop, §bin/index.mjs changes); give every remaining install/update call in `bin/index.spec.test.mjs` a temporary `home` (07 §Home isolation rule) ✅ (completed: 2026-12-19 16:22; loop + index wiring; task verify PASS; tsc clean; real ~/.codeops untouched)
- [x] 2.1.4 Implement the upgrade integration: the registry question in `dispatch` and the `allProjects` input in `bin/lib/upgrade.mjs` (03-02 §Upgrade); pass a temporary `home` in `bin/upgrade.spec.test.mjs` (07 §Home isolation rule) ✅ (completed: 2026-12-19 16:22; dispatch asks, upgrade forwards --all-projects/guard env; upgrade() reads no registry so upgrade.spec needs no home)
- [x] 2.1.5 Green phase: the declared spec file passes; existing `bin/` suites still pass ✅ (completed: 2026-12-19 16:22; green: 17/17 loop spec; bin.runtime and plugin.runtime PASS)
- [x] 2.1.6 Write the loop impl tests in `bin/project-loop.impl.test.mjs` (07 §Implementation Tests, loop rows) ✅ (completed: 2026-12-19 16:23; 4 impl cases; task verify PASS)
- [x] 2.1.7 Document the feature in `README.md` §Installation and add a `### Features` entry to `CHANGELOG.md` `## Unreleased` (AR-26) ✅ (completed: 2026-12-19 16:24; README subsection + CHANGELOG feature entry; doc content tests pass)
- [x] 2.1.8 Phase gate: `npm run verify` green ✅ (completed: 2026-12-19 16:28; npm run verify exit 0, 1754/1754)

**Deliverables**:
- [ ] Loop, status and upgrade behave per 03-02
- [ ] README and CHANGELOG updated
- [ ] All verification passing

**Test slices**: `bin.runtime` (task tier)
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase tree> --include bin/project-loop.spec.test.mjs`
**Verify (gate)**: `npm run verify`

---

## Dependencies

```
Phase 1 (registry module)
    ↓
Phase 2 (loop uses the registry module)
```

---

## Success Criteria

**Feature is complete when:**

1. ✅ All phases completed
2. ✅ `npm run verify` passing
3. ✅ No warnings/errors
4. ✅ No dead code
5. ✅ Writes only into validated project `.opencode/` folders; registry private and fail-closed
6. ✅ README and CHANGELOG updated
7. ✅ Post-completion project re-analysis (handled by the exec-plan skill)
