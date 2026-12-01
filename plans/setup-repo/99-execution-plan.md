# Execution Plan: setup-repo and Repository Configuration

> **Document**: 99-execution-plan.md
> **Parent**: [Index](00-index.md)
> **Last Updated**: 2026-12-01 23:49
> **Progress**: 44/44 tasks (100%)
> **CodeOps Artifact Schema**: 1

## Overview

Build the config helper and schema (03-01), the adapter integration (03-03 §RD-07), the `setup-repo`
skill (03-02), the remaining workflow integration (03-03), then run the acceptance and the plan's
own-file measurement. Every feature phase is spec tests → red → implement → green → impl tests →
gate.

**🚨 Update this document after EACH completed task!**

---

## Implementation Phases

| Phase | Title | Tasks |
| ----- | ----- | ----- |
| 1 | Config helper and schema | 12 |
| 2 | Provider adapter integration | 8 |
| 3 | Setup-repo skill | 9 |
| 4 | Workflow integration | 10 |
| 5 | Acceptance | 5 |

**Total: 44 tasks across 5 phases** (no fabricated hour estimates). The phase counts and total are
the initial plan; `codeops_plan.py mark` refreshes the Progress header.

> **⚠️ EXECUTION RULE — APPLIES TO EVERY AGENT EXECUTING THIS PLAN:**
>
> The task checkboxes in the phase sections below are the **single source of truth** for progress.
> Every task line appears exactly once. The executing agent MUST:
>
> 1. **Record every transition with one call** —
>    `python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_plan.py" mark --plan <this plan's folder>
>    --task <id> --state implemented` on implementation (`[~]`), `--state done` on verify pass
>    (`[x]`), `--state blocked --note "<short reason>"` on a blocker (`[!]`).
> 2. **Resume** by scanning the phase sections top-to-bottom: the first `[~]` task first, else the
>    first `[ ]` task.
>
> Failure to keep the marks current means progress is invisible after crashes or handoffs.

---

## Phase 1: Config helper and schema

> **Phase baseline tree**: 743b5b7c62ed1b8ae36b12e91cf36d6142cb4c6d
> **Reasoning**: high — a span-preserving writer and a consent store are correctness- and security-sensitive

### Step 1.1: Specification tests

**Reference**: 07 ST-1 … ST-16 · 03-01
**Objective**: Pin the helper, schema, and consent contract before the code exists.

- [x] 1.1.1 [spec-author] Write specification tests ST-1 … ST-16 — `scripts/codeops_config.spec.test.mjs` ✅ (completed: 2026-12-01 22:07; 27 spec cases written)
- [x] 1.1.2 Red phase: run only that file; confirm every behavioral case fails because the helper and schema section are absent ✅ (completed: 2026-12-01 22:07; red: 27/27 fail, helper absent)

### Step 1.2: Implementation

**Reference**: 03-01 · AR #2, #4, #13, #24, #25, #30, #31, #33, #37, #38, #40, #48, #49, #52, #54, #56
**Objective**: The schema section, the shared validator, the config helper, and the consent store.

- [x] 1.2.1 Add the `repo` object and the host/remote/label patterns — `schemas/codeops-config.schema.json` (03-01 §Schema) ✅ (completed: 2026-12-01 22:08; schema repo contract)
- [x] 1.2.2 Add the keyword allowlist, `pattern`, `maxLength`, the metadata exemptions, and the distinctness check — `scripts/codeops_repo.py` (03-01 §Validator; ST-4) ✅ (completed: 2026-12-01 22:08; allowlist/pattern/maxLength/distinctness)
- [x] 1.2.3 Add `validate` and `read` with the sibling import — `scripts/codeops_config.py` (03-01 §Helper surface; ST-1 … ST-3) ✅ (completed: 2026-12-01 22:08; ST-1..3 pass)
- [x] 1.2.4 Add the JSON tokenizer and top-level `repo` span replacement, including escaped keys — `scripts/codeops_config.py` (03-01 §Write contract; ST-12, ST-17) ✅ (completed: 2026-12-01 22:09; tokenizer/escaped keys/duplicate)
- [x] 1.2.5 Add `write-repo`: merge, validation, type-strict unchanged, dry-run, create, byte-preserving write — `scripts/codeops_config.py` (03-01 §Write contract; ST-5 … ST-11, ST-13, ST-14) ✅ (completed: 2026-12-01 22:10; ST-5..14 pass)
- [x] 1.2.6 Add `write-config`: complete-config validation, atomic write — `scripts/codeops_config.py` (03-01 §Helper surface; ST-15) ✅ (completed: 2026-12-01 22:10; ST-15 pass)
- [x] 1.2.7 Add the consent store: base resolver, type-strict get/set, 0600, fail-closed — `scripts/codeops_config.py` (03-01 §Consent; ST-16) ✅ (completed: 2026-12-01 22:10; ST-16 pass)
- [x] 1.2.8 Green phase: ST-1 … ST-16 pass ✅ (completed: 2026-12-01 22:13; 27/27 green; task gate PASS)

### Step 1.3: Implementation tests and hardening

**Reference**: 07 §Implementation · 03-01 §Compatibility
**Objective**: Tokenizer edges, formatting preservation, and the Python 3.8 guard.

- [x] 1.3.1 Write implementation tests ST-17 — `scripts/codeops_config.impl.test.mjs` ✅ (completed: 2026-12-01 22:13; 7 impl tests pass)
- [x] 1.3.2 Phase gate verification ✅ (completed: 2026-12-01 22:16; npm run verify PASS)

**Deliverables**:
- `scripts/codeops_config.py` with validate/read/write-repo/write-config/consent
- The schema `repo` section and the shared validator additions
- All verification passing

**Test slices**: scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/codeops_config.spec.test.mjs` (scripts.tooling: 696 tests observed, 2026-12-01)
**Verify (gate)**: `npm run verify`

---

## Phase 2: Provider adapter integration

> **Phase baseline tree**: 72238377e098461a1f207f78f2f265b4e84928f3
> **Reasoning**: high — one validity contract across all consumers and the fixture migration

### Step 2.1: Specification tests

**Reference**: 07 ST-18 … ST-24 · 03-03 §RD-07
**Objective**: Pin the doctor, permission, host/remote, repair, and fallback behavior.

- [x] 2.1.1 [spec-author] Add ST-18 … ST-24 and the `repoSection(partial)` deep-merge builder; migrate the shared `validConfig()` and reclassify the ten inline overrides (the missing-remote case becomes a warning/fallback) — `scripts/codeops_repo.spec.test.mjs`, `.impl.test.mjs` ✅ (completed: 2026-12-01 22:45; ST-18..24 + fixtures migrated)
- [x] 2.1.2 Red phase: run only the adapter spec; confirm the new cases fail ✅ (completed: 2026-12-01 22:45; red: 8 expected failures)

### Step 2.2: Implementation

**Reference**: 03-03 · AR #3, #19, #20, #30, #44, #50, #52, #57
**Objective**: One validity contract and a reachable GHE/remote choice.

- [x] 2.2.1 Validate the whole config in `resolve_context`, add the missing-remote warning/fallback, and implement `--ignore-repo-config` as “ignore the section” — `scripts/codeops_repo.py` (03-03 §Validity; ST-22, ST-23) ✅ (completed: 2026-12-01 22:49; whole-config validation + fallback)
- [x] 2.2.2 Validate `repo` in `doctor`, add the `label-write` row, and keep `issue-permission` — `scripts/codeops_repo.py` (03-03 §Doctor, §Permissions; ST-18, ST-19) ✅ (completed: 2026-12-01 22:49; doctor repo + label-write)
- [x] 2.2.3 Add `--host` (implies provider github), `--remote`, the structured `remotes` output, and `--ignore-repo-config` on `label list` — `scripts/codeops_repo.py` (03-03 §Read-only flags; ST-20 … ST-24) ✅ (completed: 2026-12-01 22:49; host/remote/ignore flags)
- [x] 2.2.4 Green phase: ST-18 … ST-24 pass and both adapter suites pass ✅ (completed: 2026-12-01 22:52; 117/117 adapter tests)

### Step 2.3: Implementation tests and hardening

**Reference**: 07 §Implementation
**Objective**: Flag combinations, GHE visibility/consent, credential absence, repair-mode coverage.

- [x] 2.3.1 Add implementation tests: `--host` + `--remote` together, GHE visibility and consent, a credential URL absent, `--ignore-repo-config` with a non-`repo` error, the missing-remote fallback — the adapter impl spec ✅ (completed: 2026-12-01 22:53; 22 impl tests)
- [x] 2.3.2 Phase gate verification ✅ (completed: 2026-12-01 22:56; npm run verify PASS 1375)

**Deliverables**:
- Adapter validity contract, permission rows, flags, and fixtures updated
- All verification passing

**Test slices**: scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/codeops_repo.spec.test.mjs`
**Verify (gate)**: `npm run verify`

---

## Phase 3: Setup-repo skill

> **Phase baseline tree**: 59290cbba22a3f7a29ca92a4f5cf0a7ca1d5fb77
> **Reasoning**: medium — one Markdown skill on a finished helper and adapter

### Step 3.1: Specification tests

**Reference**: 07 ST-25, ST-26, ST-30, ST-31 · 03-02
**Objective**: Pin the skill's contract, the drift checks, and the map entry.

- [x] 3.1.1 [spec-author] Write ST-25, ST-26, ST-30, ST-31 — `scripts/setup-repo-content.spec.test.mjs` ✅ (completed: 2026-12-01 23:13; 14 spec cases)
- [x] 3.1.2 Red phase: run only that file; confirm the skill cases fail ✅ (completed: 2026-12-01 23:13; red: 14/14 fail, skill absent)
- [x] 3.1.3 Register both content test files in `codeops/test-map/content.json`; run `node bin/codeops-test.mjs check --strict` (ST-31) ✅ (completed: 2026-12-01 23:14; map ok, both files listed)

### Step 3.2: Implementation

**Reference**: 03-02 · AR #1, #5, #8, #10, #19, #20, #26, #27, #32, #35, #44, #45, #54, #55, #58
**Objective**: The connection skill and its documentation row.

- [x] 3.2.1 Write the skill — `skills/setup-repo/SKILL.md` (03-02 §Flow, §Output) ✅ (completed: 2026-12-01 23:14; 14/14 spec pass)
- [x] 3.2.2 Add the README skills row — `README.md` (03-03 §Documentation) ✅ (completed: 2026-12-01 23:14; README row)
- [x] 3.2.3 Green phase: ST-25, ST-26, ST-30, ST-31 pass and `scripts/skill-descriptions.spec.test.mjs` passes ✅ (completed: 2026-12-01 23:14; spec + description guard pass)

### Step 3.3: Implementation tests and hardening

**Reference**: 07 §Implementation · AR #14
**Objective**: Keep the skill's commands consistent and install it.

- [x] 3.3.1 Write implementation tests: every helper command/flag named in the skill exists; the helper imports the validator and defines no second one — `scripts/setup-repo-content.impl.test.mjs` (the content-only drift is ST-30) ✅ (completed: 2026-12-01 23:14; 17/17 content tests)
- [x] 3.3.2 Refresh the local install and confirm `.opencode/skills/setup-repo/SKILL.md` exists ✅ (completed: 2026-12-01 23:14; local install refreshed)
- [x] 3.3.3 Phase gate verification ✅ (completed: 2026-12-01 23:17; npm run verify PASS 1398)

**Deliverables**:
- `skills/setup-repo/SKILL.md`; README row; the skill installed; the content map updated
- All verification passing

**Test slices**: content.guidance, scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/setup-repo-content.spec.test.mjs`
**Verify (gate)**: `npm run verify`

---

## Phase 4: Workflow integration

> **Phase baseline tree**: b8482b630cb8c8bef8dda8df099c6fded72a259d
> **Reasoning**: high — shared config writers, data preservation, and the session hooks

### Step 4.1: Specification tests

**Reference**: 07 ST-27 … ST-29, ST-32 · 03-03
**Objective**: Pin the offer, scaffold, migration, hint, toggle, and changelog wording.

- [x] 4.1.1 [spec-author] Add ST-27 … ST-29 to `scripts/setup-repo-content.spec.test.mjs` and ST-32 to the toggle spec ✅ (completed: 2026-12-01 23:26; ST-27..29 + ST-32)
- [x] 4.1.2 Red phase: confirm the new cases fail ✅ (completed: 2026-12-01 23:26; red: 9 expected failures)

### Step 4.2: Implementation

**Reference**: 03-03 · AR #5, #22, #28, #35, #36, #41, #42, #43, #49, #53
**Objective**: The workflow hooks and the data-preservation fixes.

- [x] 4.2.1 Add the offer, `--yes`/`--dry-run` rules, the validate-first scaffold (leave a valid config unchanged; write a fresh one through `write-config --create`), and the migration `artifacts` correction through `write-config` — `skills/setup-codeops/SKILL.md`, `scaffold.md`, `migration.md` (03-03 §setup-codeops; ST-27) ✅ (completed: 2026-12-01 23:27; offer/scaffold/migration)
- [x] 4.2.2 Add the exact hint to both session entry points — `skills/exec-plan/SKILL.md`, `skills/preflight/SKILL.md` (03-03 §Hints; ST-28) ✅ (completed: 2026-12-01 23:27; hints in exec-plan/preflight)
- [x] 4.2.3 Route the toggle and `analyze-project --with/--without-discovery` through `write-config` (including the dry-run path; `--create` only for with-discovery; `--without-discovery` with no config writes nothing), and own the layout mapping — `scripts/discovery-toggle.mjs`, `skills/analyze-project/SKILL.md`, `_shared/layout-convention.md` (03-03 §Shared writers, §Layout; ST-29, ST-32) ✅ (completed: 2026-12-01 23:27; toggle/analyze/layout)
- [x] 4.2.4 Add the durable mixed-version note — `CHANGELOG.md` (03-03 §Documentation; ST-29; the release subject is recorded at 5.1.4) ✅ (completed: 2026-12-01 23:27; CHANGELOG compatibility)
- [x] 4.2.5 Green phase: ST-27 … ST-29, ST-32 pass ✅ (completed: 2026-12-01 23:27; 33/33 green)

### Step 4.3: Implementation tests and hardening

**Reference**: 07 §Implementation · AR #14
**Objective**: Verify the integrated state.

- [x] 4.3.1 Add implementation tests: the toggle writes nothing on an invalid config; a valid write is atomic — the toggle spec ✅ (completed: 2026-12-01 23:27; toggle invalid/temp tests)
- [x] 4.3.2 Run `node bin/codeops-test.mjs check --strict`; refresh the local install; confirm `.opencode/skills/` and `.opencode/agents/` match the source ✅ (completed: 2026-12-01 23:27; map ok; installs match)
- [x] 4.3.3 Phase gate verification ✅ (completed: 2026-12-01 23:33; npm run verify PASS 1411)

**Deliverables**:
- Offer, scaffold preservation, migration correction, hints, toggle bridge, layout mapping, CHANGELOG note
- All verification passing

**Test slices**: content.guidance, scripts.tooling (task); full gate at phase exit
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline <phase-baseline-tree> --include scripts/setup-repo-content.spec.test.mjs`
**Verify (gate)**: `npm run verify`

---

## Phase 5: Acceptance

> **Phase baseline tree**: _(recorded by the exec-plan skill before the phase's first task)_
> **Reasoning**: medium — a manual end-to-end run, a release-note check, and the plan's own-file measurement

- [x] 5.1.1 Refresh the local install (`node bin/index.mjs update --project --no-plugin`), confirm `.opencode/skills/setup-repo/SKILL.md` is visible ✅ (completed: 2026-12-01 23:43; local install refreshed)
- [x] 5.1.2 Run the 07 acceptance: the adapter’s `setup-repo`-covering fake-`gh` cases plus the 07 six-step manual smoke; re-run, scaffold preservation, malformed-repo repair, GitLab/Azure no-write, the hint twice, a declined write leaving consent unchanged, and the private-only consent rule; record the outcomes and the smoke evidence ✅ (completed: 2026-12-01 23:47; deterministic pass; live smoke deferred)
- [x] 5.1.3 Measure the plan's own new/changed files against the Phase 1 plan-start baseline tree; judge every `assess` file; record keep-whole; report a split verdict for the user's ruling ✅ (completed: 2026-12-01 23:47; impl test keep-whole; no split)
- [x] 5.1.4 Confirm the durable mixed-version note is present; record the `feat(repo)!:` release-commit subject and the release owner in the plan summary (the release flow is outside this plan) ✅ (completed: 2026-12-01 23:47; subject and owner recorded)
- [x] 5.1.5 Plan gate: `npm run verify` and `node bin/codeops-test.mjs check --strict` ✅ (completed: 2026-12-01 23:49; verify 1415 PASS; map ok)

**Deliverables**:
- RD-08 acceptance criteria 1–12 and the plan-local criteria met
- The plan's own new files measured and judged
- All verification passing

**Verify (gate)**: `npm run verify`

---

## Acceptance Record

**Run:** 2026-12-01 — deterministic acceptance. The live-provider manual smoke was not run: the
user chose deterministic acceptance only, and no external repository was created.

| Acceptance item | Evidence | Result |
|-----------------|----------|--------|
| AC-1 — hint once per session | ST-28 content test; exact text in `exec-plan` and `preflight`; `enabled: false` suppression | PASS |
| AC-2 — provider detection and doctor | ST-18, ST-19; adapter fake-`gh` suite 127/127 | PASS |
| AC-3 — Azure and GitLab write nothing | ST-21 (GitLab no-provider, Azure unsupported-host, `label list` exit 3) | PASS |
| AC-4 — labels created only after approval | ST-19 (label create is not capture-gated); ST-26 declined-label row | PASS |
| AC-5 — GHE reachable | ST-20 (`--host`, `--remote`, first run without a config, consent key) | PASS |
| AC-6 — invalid config stops byte-identical | ST-7, ST-15 (invalid existing and `--create` on an existing target), ST-22 | PASS |
| AC-7 — bytes outside `repo` preserved | ST-6, ST-12 | PASS |
| AC-8 — schema contract | ST-4 (patterns, limits, unknown keyword/type), ST-15 | PASS |
| AC-9 — consent private-only, outside the repo, 0600 | ST-16 (containment, modes, fail-closed, identity); ST-26 private-only rule | PASS |
| AC-10 — re-run unchanged | ST-10; ST-26 re-run rule | PASS |
| AC-11 — durable mixed-version note | ST-29 `## Compatibility`; release subject below | PASS |
| AC-12 — no secrets | ST-24 (credential URLs, scheme-less userinfo, malformed URL); payload exclusion sentence | PASS |
| Plan-local 1 — Python 3.8, stdlib, sibling validator | ST-17 compatibility; ST-17 host-pattern parity | PASS |
| Plan-local 2 — span write and whole-config write | ST-6, ST-12; ST-15 | PASS |
| Plan-local 3 — schema/validator agree | ST-4 | PASS |
| Plan-local 4 — malformed repo repair | ST-8, ST-22 | PASS |
| Plan-local 5 — GHE and remote flags | ST-20, ST-23 | PASS |
| Plan-local 6 — consent file | ST-16 | PASS |
| Plan-local 7 — offer and scaffold preservation | ST-27; ST-32 toggle; `write-config` existing-file validation | PASS |
| Plan-local 8 — hints | ST-28 | PASS |
| Plan-local 9 — CHANGELOG | ST-29 | PASS |
| Plan-local 10 — test map | ST-31; `node bin/codeops-test.mjs check --strict` → map ok | PASS |
| Plan-local 11 — full verify and own-file measurement | `npm run verify`; file-size measurement below | PASS |

**Manual smoke (07 six-step):** not run in this session. The procedure and pass criteria remain in
`07-testing-strategy.md` → Manual smoke, for the maintainer to run on a private scratch repository.
No external repository was created.

**Release subject:** `feat(repo)!: require 4.0.0 for repo integration; 3.x leaves it off`.
**Release owner:** the repository maintainer (the user), who runs the release flow outside this plan.

**Own-file measurement:** `codeops_file_size.py changed --root . --baseline 743b5b7c…` judged
`scripts/codeops_config.impl.test.mjs` (305 lines) keep-whole; every other plan file is `current`
with a keep-whole row, under-threshold, or excluded (docs/config). No split verdict.

## Dependencies

```
Phase 1 (helper + schema)
    ↓
Phase 2 (adapter)
    ↓
Phase 3 (skill)
    ↓
Phase 4 (workflow integration)
    ↓
Phase 5 (acceptance)
```

Within each phase, Step N.1 precedes N.2 precedes N.3; tasks within a step run in order.

---

## Success Criteria

**Feature is complete when:**

1. ✅ All phases completed
2. ✅ All verification passing (`npm run verify`)
3. ✅ No warnings/errors
4. ✅ No dead code
5. ✅ Security hardened — config/consent containment, symlink/non-regular refusal, 0600, no secrets or URLs, validated writes
6. ✅ Documentation updated (README, layout convention, CHANGELOG, analyze-project, migration)
7. ✅ Code reviewed (post-phase reviews; the specialist check is recorded as None)
8. ✅ The plan's own new files measured against the plan-start baseline
9. ✅ Post-completion project re-analysis (handled by the exec-plan skill)
