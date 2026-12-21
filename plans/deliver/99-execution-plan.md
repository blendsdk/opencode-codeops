# Execution Plan: deliver — Take a Tracker Issue Through CodeOps

> **Document**: 99-execution-plan.md
> **Parent**: [Index](00-index.md)
> **Last Updated**: 2026-12-21 19:11
> **Progress**: 135/135 tasks (100%)
> **CodeOps Artifact Schema**: 1

## Overview

Implement RD-13 across six phases: adapter reads + `pr create` + comment dedupe; deterministic
deliver/workspace helpers and plan discovery; `/deliver` command and plugin registration;
coordinated skill/shared wiring and docs; the deliver skill and protocol; final acceptance. Every
slice follows the specification-first ordering defined in
[../../_shared/spec-first-ordering.md](../../_shared/spec-first-ordering.md): `[spec-author]`
specification-test task → distinct red-phase verification task → implementation task → distinct
green-phase verification task, then implementation tests and the phase gate. Each slice's spec
file is written from the 07 ST-cases before its implementation task without reading
implementation logic, the `[red-phase]` task runs only the declared spec file through
`**Red verify**` and records expected failures, implementation tasks reference the 03-XX technical
specification, and the green task runs `**Task verify**` and commits spec plus implementation
together. Owner wiring precedes the deliver skill that consumes it.

**🚨 Update this document after EACH completed task!**

**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Task verify evidence**: the docs-only authoring diff selected no groups; include smoke
`--include scripts/codeops_repo.spec.test.mjs` ran `scripts.tooling` and passed (2026-12-21); full
verify passed on the prior tree with 1,758 tests and version `5.2.0`.
**Phase verify**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Gate verify**: `npm run verify`

## Implementation Phases

| Phase | Title | Tasks |
|-------|-------|-------|
| 1 | Adapter deliver extensions and comment safety | 20 |
| 2 | Deterministic deliver helpers and plan discovery | 56 |
| 3 | `/deliver` command and plugin registration | 11 |
| 4 | Skill wiring, shared contracts, and docs | 30 |
| 5 | Deliver skill and protocol | 15 |
| 6 | Acceptance and evidence | 3 |

**Total: 135 tasks across 6 phases** (no fabricated hour estimates)

> **⚠️ EXECUTION RULE — APPLIES TO EVERY AGENT EXECUTING THIS PLAN:**
>
> The task checkboxes in the phase sections below are the **single source of truth** for progress.
> Every task line appears exactly once in this document. The executing agent MUST:
>
> 1. Record every transition with one call:
>    `python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_plan.py" mark --plan <this plan's folder>
>    --task <id> --state implemented` on implementation (`[~]`), `--state done` on verify pass
>    (`[x]`), or `--state blocked --note "<short reason>"` on a blocker (`[!]`). Never batch or
>    hand-edit updates.
> 2. Resume by scanning the phase sections top-to-bottom: the first `[~]` task is resumed first,
>    else the first `[ ]` task.
> 3. Inside each slice follow the ordered tasks exactly: `[spec-author]` writes the declared spec
>    file from the ST-cases → `[red-phase]` task runs only the Step's `**Red verify**` command and
>    records expected failures → implementation task changes the source/owner files → green-phase
>    task runs the Step's `**Task verify**` green and confirms it passes. `[spec-author]` and
>    `[red-phase]` are evidence tasks: mark them `[x]` after recording their evidence but do not
>    commit them; the green task commits the spec and implementation together once the full suite
>    passes. Never start implementation before the slice's spec task and red task are complete.
>    Before a phase leaves, run the phase gate; before plan completion, run `npm run verify`.
>
> `[spec-author]` marks specification-test tasks: with an active quality profile, exec-plan
> dispatches the spec-test-author agent; without a profile the session writes the tests itself with
> the same ordering and immutable-oracle rule. `[red-phase]` marks the distinct red-phase evidence
> task; exec-plan's `Red verify` recognition for deliver plans is wired in `03-05`.

---

## Phase 1: Adapter Deliver Extensions and Comment Safety

> **Phase baseline tree**: `9f73c3205243ce200a7f2e5b14c414e474cc0aa0` (strict scope)
> **Expected modification set** (strict scope): `scripts/codeops_repo.py`, `scripts/codeops_repo_fixtures.mjs`, `scripts/codeops_repo_detect.spec.test.mjs`, `scripts/codeops_repo_branch.spec.test.mjs`, `scripts/codeops_repo_pr.spec.test.mjs`, `scripts/codeops_repo_comment.spec.test.mjs`, `scripts/codeops_repo_issues.spec.test.mjs`, `scripts/codeops_repo_close.spec.test.mjs`, `scripts/codeops_repo.impl.test.mjs`, `scripts/codeops_repo_deliver.impl.test.mjs`, `codeops/file-size-decisions.md` (possible), `plans/deliver/99-execution-plan.md`, `plans/deliver/05-findings.md` (possible), `plans/00-roadmap.md`
> **Reasoning**: high — provider mutation, allowlist, ref/head validation, and security-sensitive comment dedupe.

### Step 1.1: Detect and Read Extensions

**Reference**: [03-01](03-01-adapter-deliver-extensions.md) §Proposed Changes 1–4 · [07](07-testing-strategy.md) ST-1, ST-2, ST-14…16 · AR-22
**Objective**: Add allowlist/user/default-branch/push-remote reads and strict detect.

- [x] 1.1.1 [spec-author] Write `scripts/codeops_repo_detect.spec.test.mjs` (ST-1, ST-2, ST-14, ST-15, malformed `/user` part of ST-16) and extend `scripts/codeops_repo_fixtures.mjs` minimally — `scripts/codeops_repo_detect.spec.test.mjs`, `scripts/codeops_repo_fixtures.mjs` ✅ (completed: 2026-12-21 17:49; spec and minimal fixtures written)
- [x] 1.1.2 [red-phase] Run `scripts/codeops_repo_detect.spec.test.mjs` and record the expected red result (expected failures only) — `scripts/codeops_repo_detect.spec.test.mjs` ✅ (completed: 2026-12-21 17:49; red confirmed: detect extensions absent)
- [x] 1.1.3 Implement `/user` + branch allowlist, additive `detect` fields (`account`, `issueDefaultBranch`, `pushRemote`, `pushRepository`, `branch`) + `--branch` + `--strict` (stable `account:`/`default-branch:` prefixes), and reuse existing `require_capture` — `scripts/codeops_repo.py` ✅ (completed: 2026-12-21 17:49; detect strict/read fields implemented)
- [x] 1.1.4 Run `scripts/codeops_repo_detect.spec.test.mjs` green and complete the slice verification — `scripts/codeops_repo_detect.spec.test.mjs` ✅ (completed: 2026-12-21 17:49; detect spec 11/11 green)

**Test slices**: `scripts.tooling` (task)
**Red verify**: `node --test scripts/codeops_repo_detect.spec.test.mjs`
**Task verify**: `node --test scripts/codeops_repo_detect.spec.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 1.2: Branch Read

**Reference**: [03-01](03-01-adapter-deliver-extensions.md) §Proposed Changes 4 · ST-3, ST-4, malformed branch part of ST-16 · AR-22
**Objective**: Add `branch get` with branch-specific push repository resolution and closed errors.

- [x] 1.2.1 [spec-author] Write `scripts/codeops_repo_branch.spec.test.mjs` (ST-3, ST-4, malformed branch part of ST-16) — `scripts/codeops_repo_branch.spec.test.mjs` ✅ (completed: 2026-12-21 17:50; branch get spec written)
- [x] 1.2.2 [red-phase] Run `scripts/codeops_repo_branch.spec.test.mjs` and record the expected red result — `scripts/codeops_repo_branch.spec.test.mjs` ✅ (completed: 2026-12-21 17:50; red confirmed: branch get absent (7/7 fail))
- [x] 1.2.3 Add `branch get NAME [--repository issue|push]` with branch-specific push repository resolution, private-ref-compatible semantics, validated/URL-encoded branch path, 404 `exists:false`, and provider-error propagation (`cli-error` for read timeout) — `scripts/codeops_repo.py` ✅ (completed: 2026-12-21 17:50; branch get implemented)
- [x] 1.2.4 Run `scripts/codeops_repo_branch.spec.test.mjs` green and complete the slice verification — `scripts/codeops_repo_branch.spec.test.mjs` ✅ (completed: 2026-12-21 17:50; branch spec 7/7 green)

**Test slices**: `scripts.tooling` (task)
**Red verify**: `node --test scripts/codeops_repo_branch.spec.test.mjs`
**Task verify**: `node --test scripts/codeops_repo_branch.spec.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 1.3: `pr create`

**Reference**: [03-01](03-01-adapter-deliver-extensions.md) §Proposed Changes 5 · ST-5…12, malformed PR part of ST-16 · FR-15, AR-147, AR-22
**Objective**: Add the approved PR mutation with payload, ref, head, org-owner, PR-list, and timeout rules.

- [x] 1.3.1 [spec-author] Write `scripts/codeops_repo_pr.spec.test.mjs` (ST-5…12, malformed pulls/URL part of ST-16) — `scripts/codeops_repo_pr.spec.test.mjs` ✅ (completed: 2026-12-21 17:51; pr create spec and fixtures written)
- [x] 1.3.2 [red-phase] Run `scripts/codeops_repo_pr.spec.test.mjs` and record the expected red result — `scripts/codeops_repo_pr.spec.test.mjs` ✅ (completed: 2026-12-21 17:51; red confirmed: pr create absent (12/12 fail))
- [x] 1.3.3 Add shared framing-aware bounded payload validation (for `pr create` and body-bearing issue commands) and scrubbing, head/base/open-PR checks, validated-scratch body file, argv-only `gh pr create`, URL result, timeout/consent handling — `scripts/codeops_repo.py` ✅ (completed: 2026-12-21 17:52; pr create and framed payload reader implemented)
- [x] 1.3.4 Run `scripts/codeops_repo_pr.spec.test.mjs` green and complete the slice verification — `scripts/codeops_repo_pr.spec.test.mjs` ✅ (completed: 2026-12-21 17:52; pr spec 12/12 green)

**Test slices**: `scripts.tooling` (task)
**Red verify**: `node --test scripts/codeops_repo_pr.spec.test.mjs`
**Task verify**: `node --test scripts/codeops_repo_pr.spec.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 1.4: Own-Account Comment Dedupe and Caller Updates

**Reference**: [03-01](03-01-adapter-deliver-extensions.md) §Proposed Changes 7, §Testing Requirements · ST-13 · AR-25
**Objective**: Scope `_ensure_comment` dedupe to the running account and update every affected caller/harness/test in the same slice.

- [x] 1.4.1 [spec-author] Write `scripts/codeops_repo_comment.spec.test.mjs` (ST-13) — `scripts/codeops_repo_comment.spec.test.mjs` ✅ (completed: 2026-12-21 17:53; comment dedupe spec written)
- [x] 1.4.2 [spec-author] Extend `scripts/codeops_repo_fixtures.mjs` with local fake-gh `/user` data and login/author defaults for existing callers — `scripts/codeops_repo_fixtures.mjs` ✅ (completed: 2026-12-21 17:53; fixtures login/author defaults updated)
- [x] 1.4.3 [spec-author] Update `scripts/codeops_repo_issues.spec.test.mjs`, `scripts/codeops_repo_close.spec.test.mjs`, and `scripts/codeops_repo.impl.test.mjs` duplicate-suppression expectations plus forged-comment regression — `scripts/codeops_repo_issues.spec.test.mjs`, `scripts/codeops_repo_close.spec.test.mjs`, `scripts/codeops_repo.impl.test.mjs` ✅ (completed: 2026-12-21 17:53; existing callers and forged regressions updated)
- [x] 1.4.4 [red-phase] Run the declared comment/close/issues/impl specs and record the expected red result (expected failures only) — `scripts/codeops_repo_comment.spec.test.mjs`, `scripts/codeops_repo_issues.spec.test.mjs`, `scripts/codeops_repo_close.spec.test.mjs`, `scripts/codeops_repo.impl.test.mjs` ✅ (completed: 2026-12-21 17:54; red confirmed: own-account dedupe absent (6 fail))
- [x] 1.4.5 Implement `_account_login` and own-account `_ensure_comment` dedupe in the adapter — `scripts/codeops_repo.py` ✅ (completed: 2026-12-21 17:55; own-account ensure_comment implemented)
- [x] 1.4.6 Run the declared comment/close/issues/impl specs green and complete the slice verification — `scripts/codeops_repo_comment.spec.test.mjs`, `scripts/codeops_repo_issues.spec.test.mjs`, `scripts/codeops_repo_close.spec.test.mjs`, `scripts/codeops_repo.impl.test.mjs` ✅ (completed: 2026-12-21 17:55; comment/close/issues/impl specs 90/90 green)

**Test slices**: `scripts.tooling` (task)
**Red verify**: `node --test scripts/codeops_repo_comment.spec.test.mjs scripts/codeops_repo_issues.spec.test.mjs scripts/codeops_repo_close.spec.test.mjs scripts/codeops_repo.impl.test.mjs`
**Task verify**: `node --test scripts/codeops_repo_comment.spec.test.mjs scripts/codeops_repo_issues.spec.test.mjs scripts/codeops_repo_close.spec.test.mjs scripts/codeops_repo.impl.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 1.5: Implementation Tests and Hardening

- [x] 1.5.1 Create `scripts/codeops_repo_deliver.impl.test.mjs` for allowlist/path edges, read counts, payload framing, temp cleanup + missing-scratch fail-closed, malformed responses, scrub edges, cross-repository head rendering, and forged dedupe — `scripts/codeops_repo_deliver.impl.test.mjs` ✅ (completed: 2026-12-21 17:55; adapter impl suite 8/8 green)

**Test slices**: `scripts.tooling` (task)
**Task verify**: `node --test scripts/codeops_repo_deliver.impl.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 1.6: Phase Gate

- [x] 1.6.1 Run the phase gate, full verify, and file-size check; record evidence — `scripts/codeops_repo.py`, `scripts/codeops_repo_fixtures.mjs` ✅ (completed: 2026-12-21 18:00; full verify 1804 pass; phase gate clean; file-size changed measured)

**Test slices**: full (release/acceptance)
**Task verify**: `npm run verify`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

---

## Phase 2: Deterministic Deliver Helpers and Plan Discovery

> **Phase baseline tree**: `21d7d6a6858f2f2b0e33cb3d594a578ed888fd0f` (strict scope)
> **Expected modification set** (strict scope): `scripts/codeops_deliver.py`, `scripts/codeops_deliver_workspace.py`, `scripts/codeops_plan.py`, `scripts/codeops_deliver_register.spec.test.mjs`, `scripts/codeops_deliver_questions.spec.test.mjs`, `scripts/codeops_deliver_park.spec.test.mjs`, `scripts/codeops_deliver_park_safety.spec.test.mjs`, `scripts/codeops_deliver_answers.spec.test.mjs`, `scripts/codeops_deliver_rederive.spec.test.mjs`, `scripts/codeops_deliver_digest.spec.test.mjs`, `scripts/codeops_deliver_classify.spec.test.mjs`, `scripts/codeops_deliver_report.spec.test.mjs`, `scripts/codeops_deliver_stage.spec.test.mjs`, `scripts/codeops_deliver_workspace.spec.test.mjs`, `scripts/codeops_deliver_workspace_restore.spec.test.mjs`, `scripts/codeops_plan_deliver.spec.test.mjs`, `scripts/codeops_deliver.impl.test.mjs`, `scripts/codeops_deliver_workspace.impl.test.mjs`, `scripts/codeops_plan_deliver.impl.test.mjs`, `codeops/file-size-decisions.md` (possible), `plans/deliver/99-execution-plan.md`, `plans/deliver/05-findings.md` (possible), `plans/00-roadmap.md`
> **Reasoning**: xhigh — trusted answer selection, persisted v1 state, workspace classification, and rerun/preflight predicates are security- and recovery-sensitive.

### Step 2.1: Register Init

**Reference**: [03-02](03-02-deterministic-deliver-helpers.md) §Deliver Register and Comment Formats, §`register-init` · [07](07-testing-strategy.md) ST-19 · AR-21
**Objective**: Establish deterministic deliver register creation and placement.

- [x] 2.1.1 [spec-author] Write `scripts/codeops_deliver_register.spec.test.mjs` (ST-19) — `scripts/codeops_deliver_register.spec.test.mjs` ✅ (completed: 2026-12-21 18:04; register-init spec written)
- [x] 2.1.2 [red-phase] Run `scripts/codeops_deliver_register.spec.test.mjs` and record the expected red result — `scripts/codeops_deliver_register.spec.test.mjs` ✅ (completed: 2026-12-21 18:04; red confirmed: helper missing)
- [x] 2.1.3 Implement `register-init` (placement after the shared register table and before resolution notes, idempotence, marker-conflict refusal, plan-folder path guards) — `scripts/codeops_deliver.py` ✅ (completed: 2026-12-21 18:07; register-init implemented)
- [x] 2.1.4 Run `scripts/codeops_deliver_register.spec.test.mjs` green and complete the slice verification — `scripts/codeops_deliver_register.spec.test.mjs` ✅ (completed: 2026-12-21 18:07; register spec 6/6 green)

**Test slices**: `scripts.tooling` (task)
**Red verify**: `node --test scripts/codeops_deliver_register.spec.test.mjs`
**Task verify**: `node --test scripts/codeops_deliver_register.spec.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 2.2: Question Security Schema and Check

**Reference**: [03-02](03-02-deterministic-deliver-helpers.md) §Input file schemas, §`check-questions` · [07](07-testing-strategy.md) ST-21 (check-questions/schema cases) · AR-24
**Objective**: Establish the closed question/security schema and visibility refusal with no writes.

- [x] 2.2.1 [spec-author] Write `scripts/codeops_deliver_questions.spec.test.mjs` (ST-21 check-questions/schema cases) — `scripts/codeops_deliver_questions.spec.test.mjs` ✅ (completed: 2026-12-21 18:07; questions schema spec written)
- [x] 2.2.2 [red-phase] Run `scripts/codeops_deliver_questions.spec.test.mjs` and record the expected red result — `scripts/codeops_deliver_questions.spec.test.mjs` ✅ (completed: 2026-12-21 18:07; red confirmed: check-questions absent)
- [x] 2.2.3 Implement `check-questions` (closed category/origin/uncertainty/security input schema and visibility refusal; reads only) — `scripts/codeops_deliver.py` ✅ (completed: 2026-12-21 18:08; check-questions and schema implemented)
- [x] 2.2.4 Run `scripts/codeops_deliver_questions.spec.test.mjs` green and complete the slice verification — `scripts/codeops_deliver_questions.spec.test.mjs` ✅ (completed: 2026-12-21 18:08; questions spec 5/5 green)

**Test slices**: `scripts.tooling` (task)
**Red verify**: `node --test scripts/codeops_deliver_questions.spec.test.mjs`
**Task verify**: `node --test scripts/codeops_deliver_questions.spec.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 2.3: Park Core and Comment Rendering

**Reference**: [03-02](03-02-deterministic-deliver-helpers.md) §`park`, §Comment and answer grammars · ST-20 · AR-17, AR-21
**Objective**: Implement park's row allocation, shared-row writes, body hash, marker/revision line, and comment return shape.

- [x] 2.3.1 [spec-author] Write `scripts/codeops_deliver_park.spec.test.mjs` (ST-20) — `scripts/codeops_deliver_park.spec.test.mjs` ✅ (completed: 2026-12-21 18:08; park core spec written)
- [x] 2.3.2 [red-phase] Run `scripts/codeops_deliver_park.spec.test.mjs` and record the expected red result — `scripts/codeops_deliver_park.spec.test.mjs` ✅ (completed: 2026-12-21 18:08; red confirmed: park absent)
- [x] 2.3.3 Implement `park` core: Q/AR allocation, existing-row preservation, dual register-table writes, 16-hex body hash, marker-stamped questions comment with deterministic revision line, and return shape — `scripts/codeops_deliver.py` ✅ (completed: 2026-12-21 18:09; park core implemented)
- [x] 2.3.4 Run `scripts/codeops_deliver_park.spec.test.mjs` green and complete the slice verification — `scripts/codeops_deliver_park.spec.test.mjs` ✅ (completed: 2026-12-21 18:09; park spec 3/3 green)

**Test slices**: `scripts.tooling` (task)
**Red verify**: `node --test scripts/codeops_deliver_park.spec.test.mjs`
**Task verify**: `node --test scripts/codeops_deliver_park.spec.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 2.4: Park Safety, Scrubbing, and Bounds

**Reference**: [03-02](03-02-deterministic-deliver-helpers.md) §`park`, §Comment and answer grammars · ST-21 (park cases) · AR-17, AR-21, AR-24
**Objective**: Harden park with security refusal, scrubbing, escaping, bounds, and option cap.

- [x] 2.4.1 [spec-author] Write `scripts/codeops_deliver_park_safety.spec.test.mjs` (ST-21 park security refusal/comment cases) — `scripts/codeops_deliver_park_safety.spec.test.mjs` ✅ (completed: 2026-12-21 18:09; park safety spec written)
- [x] 2.4.2 [red-phase] Run `scripts/codeops_deliver_park_safety.spec.test.mjs` and record the expected red result — `scripts/codeops_deliver_park_safety.spec.test.mjs` ✅ (completed: 2026-12-21 18:09; red result: shared park core already enforces safety (5/5 pass))
- [x] 2.4.3 Add park security re-check before writes, scrubbing of all tracker-derived strings, decoded-before-escape bounds with no dangling escapes, option cap 2–26, and 60,000-char refusal (`comment-too-large`, no write) — `scripts/codeops_deliver.py` ✅ (completed: 2026-12-21 18:09; park security/scrub/bounds/60k enforced)
- [x] 2.4.4 Run `scripts/codeops_deliver_park_safety.spec.test.mjs` green and complete the slice verification — `scripts/codeops_deliver_park_safety.spec.test.mjs` ✅ (completed: 2026-12-21 18:09; park safety spec 5/5 green)

**Test slices**: `scripts.tooling` (task)
**Red verify**: `node --test scripts/codeops_deliver_park_safety.spec.test.mjs`
**Task verify**: `node --test scripts/codeops_deliver_park_safety.spec.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 2.5: Answer Trust, Grammar, and Consumption

**Reference**: [03-02](03-02-deterministic-deliver-helpers.md) §Comment and answer grammars, §`resolve-answers` · ST-22 · AR-17, AR-21
**Objective**: Implement authoritative marker selection, trust, ordering, attempts, and consumed-answer rules.

- [x] 2.5.1 [spec-author] Write `scripts/codeops_deliver_answers.spec.test.mjs` (ST-22) — `scripts/codeops_deliver_answers.spec.test.mjs` ✅ (completed: 2026-12-21 18:10; answers spec written)
- [x] 2.5.2 [red-phase] Run `scripts/codeops_deliver_answers.spec.test.mjs` and record the expected red result — `scripts/codeops_deliver_answers.spec.test.mjs` ✅ (completed: 2026-12-21 18:10; red confirmed: resolve-answers absent)
- [x] 2.5.3 Implement `resolve-answers` base: `--issue-file` validation, authoritative own-account marker, trust/ordering/tie-break, attempt invalidation, consumed URLs, and atomic register updates/no-write refusals — `scripts/codeops_deliver.py` ✅ (completed: 2026-12-21 18:10; resolve-answers core implemented)
- [x] 2.5.4 Run `scripts/codeops_deliver_answers.spec.test.mjs` green and complete the slice verification — `scripts/codeops_deliver_answers.spec.test.mjs` ✅ (completed: 2026-12-21 18:10; answers spec 6/6 green)

**Test slices**: `scripts.tooling` (task)
**Red verify**: `node --test scripts/codeops_deliver_answers.spec.test.mjs`
**Task verify**: `node --test scripts/codeops_deliver_answers.spec.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 2.6: Re-derivation, Paraphrase, Repark, and Recovery

**Reference**: [03-02](03-02-deterministic-deliver-helpers.md) §Comment and answer grammars, §`resolve-answers` · ST-23, ST-24, ST-21 re-derived security · AR-17, AR-21, AR-24, AR-27
**Objective**: Add all-row re-derivation/Q-ID matching, paraphrase path, missing-marker recovery, revision trigger priority, and open-questions-remain repark rules.

- [x] 2.6.1 [spec-author] Write `scripts/codeops_deliver_rederive.spec.test.mjs` (ST-23, ST-24, re-derived security cases) — `scripts/codeops_deliver_rederive.spec.test.mjs` ✅ (completed: 2026-12-21 18:12; rederive/answers spec written)
- [x] 2.6.2 [red-phase] Run `scripts/codeops_deliver_rederive.spec.test.mjs` and record the expected red result — `scripts/codeops_deliver_rederive.spec.test.mjs` ✅ (completed: 2026-12-21 18:12; red confirmed: rederive/repark missing (7/9 fail))
- [x] 2.6.3 Extend `resolve-answers` with `--rederived`/`--paraphrases`/`--visibility`, added/changed/reopened row rules, paraphrase map, missing-marker recovery, open-remain repark condition, deterministic `Repark-for` priority, and security refusal before writes — `scripts/codeops_deliver.py` ✅ (completed: 2026-12-21 18:12; rederived/paraphrase/repark/recovery implemented)
- [x] 2.6.4 Run `scripts/codeops_deliver_rederive.spec.test.mjs` green and complete the slice verification — `scripts/codeops_deliver_rederive.spec.test.mjs` ✅ (completed: 2026-12-21 18:12; rederive spec 9/9 green)

**Test slices**: `scripts.tooling` (task)
**Red verify**: `node --test scripts/codeops_deliver_rederive.spec.test.mjs`
**Task verify**: `node --test scripts/codeops_deliver_rederive.spec.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 2.7: Plan Digest and Preflight State

**Reference**: [03-02](03-02-deterministic-deliver-helpers.md) §`plan-digest`, §`preflight-state` · ST-17, ST-18 · AR-10
**Objective**: Make execution-owned writes digest-stable and completed reports beat leftover notes.

- [x] 2.7.1 [spec-author] Write `scripts/codeops_deliver_digest.spec.test.mjs` (ST-17, ST-18) — `scripts/codeops_deliver_digest.spec.test.mjs` ✅ (completed: 2026-12-21 18:13; digest/preflight spec written)
- [x] 2.7.2 [red-phase] Run `scripts/codeops_deliver_digest.spec.test.mjs` and record the expected red result — `scripts/codeops_deliver_digest.spec.test.mjs` ✅ (completed: 2026-12-21 18:13; red confirmed: digest/preflight absent)
- [x] 2.7.3 Implement `plan-digest` normalization (real phase-header variants, baseline, Fix CI, marks, Progress, Last Updated; plan-relative paths) and `preflight-state` precedence/digest matching — `scripts/codeops_deliver.py` ✅ (completed: 2026-12-21 18:13; plan-digest and preflight-state implemented)
- [x] 2.7.4 Run `scripts/codeops_deliver_digest.spec.test.mjs` green and complete the slice verification — `scripts/codeops_deliver_digest.spec.test.mjs` ✅ (completed: 2026-12-21 18:13; digest spec 5/5 green)

**Test slices**: `scripts.tooling` (task)
**Red verify**: `node --test scripts/codeops_deliver_digest.spec.test.mjs`
**Task verify**: `node --test scripts/codeops_deliver_digest.spec.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 2.8: Question-Mode Classification

**Reference**: [03-02](03-02-deterministic-deliver-helpers.md) §`classify-question` · ST-25 · AR-16
**Objective**: Classify question-tool results deterministically.

- [x] 2.8.1 [spec-author] Write `scripts/codeops_deliver_classify.spec.test.mjs` (ST-25) — `scripts/codeops_deliver_classify.spec.test.mjs` ✅ (completed: 2026-12-21 18:14; classify spec written)
- [x] 2.8.2 [red-phase] Run `scripts/codeops_deliver_classify.spec.test.mjs` and record the expected red result — `scripts/codeops_deliver_classify.spec.test.mjs` ✅ (completed: 2026-12-21 18:14; red confirmed: classify absent)
- [x] 2.8.3 Implement `classify-question` for Form.State/permission/text inputs and the exact OpenCode 2.5.1 message families — `scripts/codeops_deliver.py` ✅ (completed: 2026-12-21 18:14; classify-question implemented)
- [x] 2.8.4 Run `scripts/codeops_deliver_classify.spec.test.mjs` green and complete the slice verification — `scripts/codeops_deliver_classify.spec.test.mjs` ✅ (completed: 2026-12-21 18:14; classify spec 5/5 green)

**Test slices**: `scripts.tooling` (task)
**Red verify**: `node --test scripts/codeops_deliver_classify.spec.test.mjs`
**Task verify**: `node --test scripts/codeops_deliver_classify.spec.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 2.9: Outcome and Status Report

**Reference**: [03-02](03-02-deterministic-deliver-helpers.md) §`report`, §Fixed reason catalog · ST-26 · AR-18
**Objective**: Render and validate fixed outcome lines and status comments.

- [x] 2.9.1 [spec-author] Write `scripts/codeops_deliver_report.spec.test.mjs` (ST-26) — `scripts/codeops_deliver_report.spec.test.mjs` ✅ (completed: 2026-12-21 18:14; report spec written)
- [x] 2.9.2 [red-phase] Run `scripts/codeops_deliver_report.spec.test.mjs` and record the expected red result — `scripts/codeops_deliver_report.spec.test.mjs` ✅ (completed: 2026-12-21 18:14; red confirmed: report absent)
- [x] 2.9.3 Implement the fixed reason catalog, condition/error mapping, `report` validation (issue/branch/commits/reason code/`--issue-ref` substitution), reason-text rendering, and status body — `scripts/codeops_deliver.py` ✅ (completed: 2026-12-21 18:15; report catalog/rendering implemented)
- [x] 2.9.4 Run `scripts/codeops_deliver_report.spec.test.mjs` green and complete the slice verification — `scripts/codeops_deliver_report.spec.test.mjs` ✅ (completed: 2026-12-21 18:15; report spec 5/5 green)

**Test slices**: `scripts.tooling` (task)
**Red verify**: `node --test scripts/codeops_deliver_report.spec.test.mjs`
**Task verify**: `node --test scripts/codeops_deliver_report.spec.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 2.10: Stage State Machine and Completion Evidence

**Reference**: [03-02](03-02-deterministic-deliver-helpers.md) §`stage` · ST-27 · AR-10, AR-12
**Objective**: Derive stage from plan, preflight, exact completion evidence, CI closure, head currency, and roadmap state.

- [x] 2.10.1 [spec-author] Write `scripts/codeops_deliver_stage.spec.test.mjs` (ST-27) — `scripts/codeops_deliver_stage.spec.test.mjs` ✅ (completed: 2026-12-21 18:15; stage spec written)
- [x] 2.10.2 [red-phase] Run `scripts/codeops_deliver_stage.spec.test.mjs` and record the expected red result — `scripts/codeops_deliver_stage.spec.test.mjs` ✅ (completed: 2026-12-21 18:15; red confirmed: stage absent)
- [x] 2.10.3 Implement `stage` output shape, FR-10 order, exact `## Delivery verification` parsing, `--current-head` verification/ledger-only+roadmap ancestry check, `--worktree-clean`/`--evidence-committed`, `--outcome-pushed`, `ci-closure` mapping, plan branch, and done predicate — `scripts/codeops_deliver.py` ✅ (completed: 2026-12-21 18:16; stage state machine implemented)
- [x] 2.10.4 Run `scripts/codeops_deliver_stage.spec.test.mjs` green and complete the slice verification — `scripts/codeops_deliver_stage.spec.test.mjs` ✅ (completed: 2026-12-21 18:16; stage spec 7/7 green)

**Test slices**: `scripts.tooling` (task)
**Red verify**: `node --test scripts/codeops_deliver_stage.spec.test.mjs`
**Task verify**: `node --test scripts/codeops_deliver_stage.spec.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 2.11: Workspace Check

**Reference**: [03-02](03-02-deterministic-deliver-helpers.md) §`codeops_deliver_workspace.py` CLI · ST-28…32 · AR-13, AR-14, AR-15, AR-23
**Objective**: Classify explicit target refs and worktree state without mutating anything.

- [x] 2.11.1 [spec-author] Write `scripts/codeops_deliver_workspace.spec.test.mjs` (ST-28…32, including the post-execution `commits` subcommand) — `scripts/codeops_deliver_workspace.spec.test.mjs` ✅ (completed: 2026-12-21 18:17; workspace spec written)
- [x] 2.11.2 [red-phase] Run `scripts/codeops_deliver_workspace.spec.test.mjs` and record the expected red result — `scripts/codeops_deliver_workspace.spec.test.mjs` ✅ (completed: 2026-12-21 18:17; red confirmed: workspace helper absent)
- [x] 2.11.3 Create `scripts/codeops_deliver_workspace.py` `check` and `commits`: target-ref/private-ref resolution, create/checkout-local/checkout-remote/reuse/stop actions, baseMoved, dirty fields/original branch/detached, author range, conditional remote args, oldest-first merge-base..ref commits range, exit semantics — `scripts/codeops_deliver_workspace.py` ✅ (completed: 2026-12-21 18:17; workspace check/commits implemented)
- [x] 2.11.4 Run `scripts/codeops_deliver_workspace.spec.test.mjs` green and complete the slice verification — `scripts/codeops_deliver_workspace.spec.test.mjs` ✅ (completed: 2026-12-21 18:17; workspace spec 6/6 green)

**Test slices**: `scripts.tooling` (task)
**Red verify**: `node --test scripts/codeops_deliver_workspace.spec.test.mjs`
**Task verify**: `node --test scripts/codeops_deliver_workspace.spec.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 2.12: Workspace Restore

**Reference**: [03-02](03-02-deterministic-deliver-helpers.md) §`restore` · ST-33 · AR-15
**Objective**: Restore the original branch only when the tree is clean and the branch exists.

- [x] 2.12.1 [spec-author] Write `scripts/codeops_deliver_workspace_restore.spec.test.mjs` (ST-33) — `scripts/codeops_deliver_workspace_restore.spec.test.mjs` ✅ (completed: 2026-12-21 18:17; restore spec written)
- [x] 2.12.2 [red-phase] Run `scripts/codeops_deliver_workspace_restore.spec.test.mjs` and record the expected red result — `scripts/codeops_deliver_workspace_restore.spec.test.mjs` ✅ (completed: 2026-12-21 18:17; red confirmed: restore absent)
- [x] 2.12.3 Add `restore` with clean-tree/missing-branch refusals and no-switch guarantees — `scripts/codeops_deliver_workspace.py` ✅ (completed: 2026-12-21 18:18; workspace restore implemented)
- [x] 2.12.4 Run `scripts/codeops_deliver_workspace_restore.spec.test.mjs` green and complete the slice verification — `scripts/codeops_deliver_workspace_restore.spec.test.mjs` ✅ (completed: 2026-12-21 18:18; restore spec 3/3 green)

**Test slices**: `scripts.tooling` (task)
**Red verify**: `node --test scripts/codeops_deliver_workspace_restore.spec.test.mjs`
**Task verify**: `node --test scripts/codeops_deliver_workspace_restore.spec.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 2.13: Plan Discovery Extension

**Reference**: [03-02](03-02-deterministic-deliver-helpers.md) §`codeops_plan.py` Extension · ST-34…36 · AR-20
**Objective**: Discover deliver plans by marker or Implements (including at a Git ref) without adding a parser mutation state.

- [x] 2.13.1 [spec-author] Write `scripts/codeops_plan_deliver.spec.test.mjs` (ST-34…36) — `scripts/codeops_plan_deliver.spec.test.mjs` ✅ (completed: 2026-12-21 18:18; plan discovery spec written)
- [x] 2.13.2 [red-phase] Run `scripts/codeops_plan_deliver.spec.test.mjs` and record the expected red result — `scripts/codeops_plan_deliver.spec.test.mjs` ✅ (completed: 2026-12-21 18:18; red confirmed: deliver-plan absent)
- [x] 2.13.3 Add `deliver-plan` discovery (flat/nested, marker/base/open count, Implements fork-qualified refs, completeness/gate, `--ref` tree reads, deterministic order); keep existing mark states unchanged — `scripts/codeops_plan.py` ✅ (completed: 2026-12-21 18:18; deliver-plan discovery implemented)
- [x] 2.13.4 Run `scripts/codeops_plan_deliver.spec.test.mjs` green and complete the slice verification — `scripts/codeops_plan_deliver.spec.test.mjs` ✅ (completed: 2026-12-21 18:18; plan discovery spec 5/5 green)

**Test slices**: `scripts.tooling` (task)
**Red verify**: `node --test scripts/codeops_plan_deliver.spec.test.mjs`
**Task verify**: `node --test scripts/codeops_plan_deliver.spec.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 2.14: Implementation Tests — Deliver Helper

- [x] 2.14.1 Create `scripts/codeops_deliver.impl.test.mjs` for deliver-helper edge, malformed-input, attack-marker, and real-git cases — `scripts/codeops_deliver.impl.test.mjs` ✅ (completed: 2026-12-21 18:19; deliver impl suite 4/4 green)

**Test slices**: `scripts.tooling` (task)
**Task verify**: `node --test scripts/codeops_deliver.impl.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 2.15: Implementation Tests — Workspace Helper

- [x] 2.15.1 Create `scripts/codeops_deliver_workspace.impl.test.mjs` for workspace edge, dirty/author/base, and real-git cases — `scripts/codeops_deliver_workspace.impl.test.mjs` ✅ (completed: 2026-12-21 18:20; workspace impl suite 4/4 green)

**Test slices**: `scripts.tooling` (task)
**Task verify**: `node --test scripts/codeops_deliver_workspace.impl.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 2.16: Implementation Tests — Plan Discovery

- [x] 2.16.1 Create `scripts/codeops_plan_deliver.impl.test.mjs` for plan-discovery edge, `--ref`, fork-ref, and real-git cases — `scripts/codeops_plan_deliver.impl.test.mjs` ✅ (completed: 2026-12-21 18:20; plan discovery impl suite 5/5 green)

**Test slices**: `scripts.tooling` (task)
**Task verify**: `node --test scripts/codeops_plan_deliver.impl.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 2.17: Phase Gate

- [x] 2.17.1 Run the phase gate, full verify, and file-size check; record evidence (measure new helpers and `scripts/codeops_plan.py`; judge at phase end if over signal) — `scripts/codeops_deliver.py`, `scripts/codeops_deliver_workspace.py`, `scripts/codeops_plan.py` ✅ (completed: 2026-12-21 18:25; full verify 1889 pass; phase gate clean; file-size verdicts recorded)

**Test slices**: full (release/acceptance)
**Task verify**: `npm run verify`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

---

## Phase 3: `/deliver` Command and Plugin Registration

> **Phase baseline tree**: `7bf0a2614f60f7852c6ea1c9c44a6d08a01a0d1b` (strict scope)
> **Expected modification set** (strict scope): `bin/lib/deliver-command.mjs`, `bin/lib/deliver-command.d.mts`, `plugin/index.ts`, `plugin/deliver-command.spec.test.mjs`, `plugin/deliver-command-registration.spec.test.mjs`, `plugin/deliver-command.impl.test.mjs`, `plugin/enhance-command.spec.test.mjs`, `codeops/file-size-decisions.md` (possible), `plans/deliver/99-execution-plan.md`, `plans/deliver/05-findings.md` (possible), `plans/00-roadmap.md`
> **Reasoning**: medium — a small command helper matching the existing `/enhance` pattern.

### Step 3.1: Command Parser and Usage Builder

**Reference**: [03-03](03-03-deliver-command-and-plugin.md) §Parsing precedence, §Submission and usage reply · [07](07-testing-strategy.md) ST-37…38 · FR-12/AR-158
**Objective**: Implement exact parsing, submissions, and fixed usage reply.

- [x] 3.1.1 [spec-author] Write `plugin/deliver-command.spec.test.mjs` (ST-37…38) — `plugin/deliver-command.spec.test.mjs` ✅ (completed: 2026-12-21 18:26; deliver command spec written)
- [x] 3.1.2 [red-phase] Run `plugin/deliver-command.spec.test.mjs` and record the expected red result — `plugin/deliver-command.spec.test.mjs` ✅ (completed: 2026-12-21 18:26; red confirmed: deliver command absent)
- [x] 3.1.3 Create `bin/lib/deliver-command.mjs` and `.d.mts` with parser, exact usage-only reply, and prompt builder — `bin/lib/deliver-command.mjs`, `bin/lib/deliver-command.d.mts` ✅ (completed: 2026-12-21 18:26; deliver command parser/builder implemented)
- [x] 3.1.4 Run `plugin/deliver-command.spec.test.mjs` green and complete the slice verification — `plugin/deliver-command.spec.test.mjs` ✅ (completed: 2026-12-21 18:26; deliver command spec 3/3 green)

**Test slices**: `plugin.runtime` (task)
**Red verify**: `node --test plugin/deliver-command.spec.test.mjs`
**Task verify**: `node --test plugin/deliver-command.spec.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 3.2: Plugin Registration

**Reference**: [03-03](03-03-deliver-command-and-plugin.md) §Plugin registration · ST-39
**Objective**: Add the full helper `registerDeliverCommand` API and register `/deliver` behind feature detection.

- [x] 3.2.1 [spec-author] Write `plugin/deliver-command-registration.spec.test.mjs` (ST-39) and update `plugin/enhance-command.spec.test.mjs` for both commands — `plugin/deliver-command-registration.spec.test.mjs`, `plugin/enhance-command.spec.test.mjs` ✅ (completed: 2026-12-21 18:26; registration and plugin specs written)
- [x] 3.2.2 [red-phase] Run the registration and enhance plugin specs and record the expected red result — `plugin/deliver-command-registration.spec.test.mjs`, `plugin/enhance-command.spec.test.mjs` ✅ (completed: 2026-12-21 18:26; red confirmed: registration absent)
- [x] 3.2.3 Add `registerDeliverCommand` and its declaration to the command helper — `bin/lib/deliver-command.mjs`, `bin/lib/deliver-command.d.mts` ✅ (completed: 2026-12-21 18:26; registerDeliverCommand added)
- [x] 3.2.4 Wire the guarded `/deliver` registration in `plugin/index.ts` — `plugin/index.ts` ✅ (completed: 2026-12-21 18:26; plugin index wired guarded deliver command)
- [x] 3.2.5 Run the registration and enhance plugin specs green and complete the slice verification — `plugin/deliver-command-registration.spec.test.mjs`, `plugin/enhance-command.spec.test.mjs` ✅ (completed: 2026-12-21 18:26; registration/enhance specs 10/10 green)

**Test slices**: `plugin.runtime` (task)
**Red verify**: `node --test plugin/deliver-command-registration.spec.test.mjs plugin/enhance-command.spec.test.mjs`
**Task verify**: `node --test plugin/deliver-command-registration.spec.test.mjs plugin/enhance-command.spec.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 3.3: Implementation Tests and Hardening

- [x] 3.3.1 Create `plugin/deliver-command.impl.test.mjs` for whitespace, leading-zero, multiline follow-up, exact reply text, and host failure behavior — `plugin/deliver-command.impl.test.mjs` ✅ (completed: 2026-12-21 18:27; deliver command impl suite 4/4 green)

**Test slices**: `plugin.runtime` (task)
**Task verify**: `node --test plugin/deliver-command.impl.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 3.4: Phase Gate

- [x] 3.4.1 Run the phase gate and full verify; record evidence — `plugin/index.ts` ✅ (completed: 2026-12-21 18:42; full verify 1908 pass; phase gate clean; file-size verdicts recorded)

**Test slices**: full (release/acceptance)
**Task verify**: `npm run verify`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

---

## Phase 4: Skill Wiring, Shared Contracts, and Docs

> **Phase baseline tree**: `8d565a871888e4d16282e82e0e3ab9999a31498c` (strict scope)
> **Expected modification set** (strict scope): `_shared/auto-design.md`, `_shared/layout-convention.md`, `_shared/issue-capture.md`, `_shared/ci-watch.md`, `skills/make-plan/SKILL.md`, `skills/preflight/SKILL.md`, `skills/preflight/report-format.md`, `skills/exec-plan/SKILL.md`, `skills/exec-plan/execution-protocol.md`, `skills/exec-plan/commit-modes.md`, `skills/git-commit/SKILL.md`, `skills/issues/SKILL.md`, `README.md`, `CHANGELOG.md`, `codeops/test-map/content.json`, `scripts/issues-skill-content.spec.test.mjs`, `scripts/hygiene-content.spec.test.mjs`, `scripts/deliver-auto-design-layout-content.spec.test.mjs`, `scripts/deliver-make-plan-content.spec.test.mjs`, `scripts/deliver-preflight-content.spec.test.mjs`, `scripts/deliver-exec-plan-content.spec.test.mjs`, `scripts/deliver-shared-contracts-content.spec.test.mjs`, `scripts/deliver-docs-content.spec.test.mjs`, `scripts/deliver-wiring-content.impl.test.mjs`, `codeops/file-size-decisions.md` (possible), `plans/deliver/99-execution-plan.md`, `plans/deliver/05-findings.md` (possible), `plans/00-roadmap.md`
> **Reasoning**: high — shared protocol changes affect every workflow and must preserve existing rules.

### Step 4.1: Auto-Design and Layout Contracts

**Reference**: [03-05](03-05-skill-wiring-and-documentation.md) §`_shared/auto-design.md`, §`_shared/layout-convention.md` · [07](07-testing-strategy.md) ST-48 · AR-4, AR-8
**Objective**: Add deliver as a root workflow with downward context and layout awareness.

- [x] 4.1.1 [spec-author] Write `scripts/deliver-auto-design-layout-content.spec.test.mjs` (ST-48) — `scripts/deliver-auto-design-layout-content.spec.test.mjs` ✅ (completed: 2026-12-21 18:43; auto-design/layout spec written)
- [x] 4.1.2 [red-phase] Run `scripts/deliver-auto-design-layout-content.spec.test.mjs` and record the expected red result — `scripts/deliver-auto-design-layout-content.spec.test.mjs` ✅ (completed: 2026-12-21 18:43; red confirmed: deliver wiring absent)
- [x] 4.1.3 Update `_shared/auto-design.md` (deliver root workflow, downward-only context/root inheritance, no client-mode field, token-only rules preserved) and `_shared/layout-convention.md` (deliver layout-aware) — `_shared/auto-design.md`, `_shared/layout-convention.md` ✅ (completed: 2026-12-21 18:43; auto-design deliver root and layout wiring edited)
- [x] 4.1.4 Run `scripts/deliver-auto-design-layout-content.spec.test.mjs` green and complete the slice verification — `scripts/deliver-auto-design-layout-content.spec.test.mjs` ✅ (completed: 2026-12-21 18:43; auto-design/layout spec 4/4 green)

**Test slices**: `content.guidance` (task)
**Red verify**: `node --test scripts/deliver-auto-design-layout-content.spec.test.mjs`
**Task verify**: `node --test scripts/deliver-auto-design-layout-content.spec.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 4.2: make-plan Wiring

**Reference**: [03-05](03-05-skill-wiring-and-documentation.md) §`skills/make-plan/SKILL.md` · ST-49
**Objective**: Add validated `--rd`/`--plan-dir`/`--scope-baseline`, path containment, unlinked-RD/roadmap routing, and pause/return contract.

- [x] 4.2.1 [spec-author] Write `scripts/deliver-make-plan-content.spec.test.mjs` (ST-49) — `scripts/deliver-make-plan-content.spec.test.mjs` ✅ (completed: 2026-12-21 18:43; make-plan content spec written)
- [x] 4.2.2 [red-phase] Run `scripts/deliver-make-plan-content.spec.test.mjs` and record the expected red result — `scripts/deliver-make-plan-content.spec.test.mjs` ✅ (completed: 2026-12-21 18:43; red confirmed: deliver wiring absent)
- [x] 4.2.3 Update `skills/make-plan/SKILL.md` with the validated inputs, live baseline verification, issue-N folder/resume, verify auto-confirm, normal roadmap-question routing, pause/return routing, fork-ref note, and preserved normal-mode wording — `skills/make-plan/SKILL.md` ✅ (completed: 2026-12-21 18:43; make-plan deliver inputs/routing/roadmap wiring edited)
- [x] 4.2.4 Run `scripts/deliver-make-plan-content.spec.test.mjs` green and complete the slice verification — `scripts/deliver-make-plan-content.spec.test.mjs` ✅ (completed: 2026-12-21 18:43; make-plan content spec 5/5 green)

**Test slices**: `content.guidance` (task)
**Red verify**: `node --test scripts/deliver-make-plan-content.spec.test.mjs`
**Task verify**: `node --test scripts/deliver-make-plan-content.spec.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 4.3: preflight Wiring

**Reference**: [03-05](03-05-skill-wiring-and-documentation.md) §`skills/preflight` · ST-50
**Objective**: Wire digest/status, staleness exemption, notes precedence, fix authority, minor-note provenance, blocked interactive recovery, and pause routing.

- [x] 4.3.1 [spec-author] Write `scripts/deliver-preflight-content.spec.test.mjs` (ST-50) — `scripts/deliver-preflight-content.spec.test.mjs` ✅ (completed: 2026-12-21 18:44; preflight content spec written)
- [x] 4.3.2 [red-phase] Run `scripts/deliver-preflight-content.spec.test.mjs` and record the expected red result — `scripts/deliver-preflight-content.spec.test.mjs` ✅ (completed: 2026-12-21 18:44; red confirmed: preflight deliver wiring absent)
- [x] 4.3.3 Update `skills/preflight/SKILL.md` and `report-format.md` with the canonical status/digest contract, execution-owned exemptions, completed-report precedence, `--continue` states, deliver fix authority, minor-note provenance, blocked-report route, and pause routing — `skills/preflight/SKILL.md`, `skills/preflight/report-format.md` ✅ (completed: 2026-12-21 18:44; preflight digest/staleness/authority/routing wiring edited)
- [x] 4.3.4 Run `scripts/deliver-preflight-content.spec.test.mjs` green and complete the slice verification — `scripts/deliver-preflight-content.spec.test.mjs` ✅ (completed: 2026-12-21 18:44; preflight content spec 5/5 green)

**Test slices**: `content.guidance` (task)
**Red verify**: `node --test scripts/deliver-preflight-content.spec.test.mjs`
**Task verify**: `node --test scripts/deliver-preflight-content.spec.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 4.4: exec-plan Wiring

**Reference**: [03-05](03-05-skill-wiring-and-documentation.md) §`skills/exec-plan` · ST-51
**Objective**: Wire all-`[x]` hook resume, exact completion evidence, blocked-note/hand-edit restore, parking exception, pause routing, candidate mapping, and CI override.

- [x] 4.4.1 [spec-author] Write `scripts/deliver-exec-plan-content.spec.test.mjs` (ST-51) — `scripts/deliver-exec-plan-content.spec.test.mjs` ✅ (completed: 2026-12-21 18:44; exec-plan content spec written)
- [x] 4.4.2 [red-phase] Run `scripts/deliver-exec-plan-content.spec.test.mjs` and record the expected red result — `scripts/deliver-exec-plan-content.spec.test.mjs` ✅ (completed: 2026-12-21 18:44; red confirmed: exec-plan deliver wiring absent)
- [x] 4.4.3 Update `skills/exec-plan/SKILL.md`, `execution-protocol.md`, and `commit-modes.md` with the resume/evidence/blocked/parking/pause/candidate/CI wiring while preserving pinned phrases — `skills/exec-plan/SKILL.md`, `skills/exec-plan/execution-protocol.md`, `skills/exec-plan/commit-modes.md` ✅ (completed: 2026-12-21 18:44; exec-plan deliver resume/evidence/blocked/routing/red-phase/parking wiring edited)
- [x] 4.4.4 Run `scripts/deliver-exec-plan-content.spec.test.mjs` green and complete the slice verification — `scripts/deliver-exec-plan-content.spec.test.mjs` ✅ (completed: 2026-12-21 18:44; exec-plan content spec 4/4 green)

**Test slices**: `content.guidance` (task)
**Red verify**: `node --test scripts/deliver-exec-plan-content.spec.test.mjs`
**Task verify**: `node --test scripts/deliver-exec-plan-content.spec.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 4.5: Shared Contracts (issue-capture, ci-watch, git-commit)

**Reference**: [03-05](03-05-skill-wiring-and-documentation.md) §issue-capture, §ci-watch, §git-commit · ST-52 (issue-capture/ci-watch/git-commit parts)
**Objective**: Wire deliver overrides and parking rule in shared contracts while preserving owner phrases.

- [x] 4.5.1 [spec-author] Write `scripts/deliver-shared-contracts-content.spec.test.mjs` (ST-52 issue-capture/ci-watch/git-commit parts) — `scripts/deliver-shared-contracts-content.spec.test.mjs` ✅ (completed: 2026-12-21 18:44; shared contracts spec part written)
- [x] 4.5.2 [red-phase] Run `scripts/deliver-shared-contracts-content.spec.test.mjs` and record the expected red result — `scripts/deliver-shared-contracts-content.spec.test.mjs` ✅ (completed: 2026-12-21 18:44; red confirmed: shared deliver wiring absent)
- [x] 4.5.3 Update `_shared/issue-capture.md`, `_shared/ci-watch.md`, and `skills/git-commit/SKILL.md` — `_shared/issue-capture.md`, `_shared/ci-watch.md`, `skills/git-commit/SKILL.md` ✅ (completed: 2026-12-21 18:45; issue-capture/ci-watch/git-commit deliver wiring edited)
- [x] 4.5.4 Run `scripts/deliver-shared-contracts-content.spec.test.mjs` green and complete the slice verification — `scripts/deliver-shared-contracts-content.spec.test.mjs` ✅ (completed: 2026-12-21 18:45; shared contracts spec 3/3 green)

**Test slices**: `content.guidance` (task)
**Red verify**: `node --test scripts/deliver-shared-contracts-content.spec.test.mjs`
**Task verify**: `node --test scripts/deliver-shared-contracts-content.spec.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 4.6: issues Wording and Existing Oracle Update

**Reference**: [03-05](03-05-skill-wiring-and-documentation.md) §`skills/issues/SKILL.md` · ST-52 (issues part)
**Objective**: Correct the commit-trailer/PR-body distinction and update the existing oracle before the skill edit.

- [x] 4.6.1 [spec-author] Extend `scripts/deliver-shared-contracts-content.spec.test.mjs` with ST-52 issues assertions and update `scripts/issues-skill-content.spec.test.mjs` to pin both forms — `scripts/deliver-shared-contracts-content.spec.test.mjs`, `scripts/issues-skill-content.spec.test.mjs` ✅ (completed: 2026-12-21 18:45; issues spec assertions and oracle updated)
- [x] 4.6.2 [red-phase] Run both specs and record the expected red result — `scripts/deliver-shared-contracts-content.spec.test.mjs`, `scripts/issues-skill-content.spec.test.mjs` ✅ (completed: 2026-12-21 18:45; red confirmed: issues wording old)
- [x] 4.6.3 Update `skills/issues/SKILL.md` — `skills/issues/SKILL.md` ✅ (completed: 2026-12-21 18:45; issues Refs trailer/PR wording corrected)
- [x] 4.6.4 Run both specs green and complete the slice verification — `scripts/deliver-shared-contracts-content.spec.test.mjs`, `scripts/issues-skill-content.spec.test.mjs` ✅ (completed: 2026-12-21 18:45; shared contracts + issues specs 22/22 green)

**Test slices**: `content.guidance` (task)
**Red verify**: `node --test scripts/deliver-shared-contracts-content.spec.test.mjs scripts/issues-skill-content.spec.test.mjs`
**Task verify**: `node --test scripts/deliver-shared-contracts-content.spec.test.mjs scripts/issues-skill-content.spec.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 4.7: README, CHANGELOG, and Recorded Sandbox Checklist

**Reference**: [03-05](03-05-skill-wiring-and-documentation.md) §README/CHANGELOG · ST-53…54 · FR-16, AR-28
**Objective**: Document entry points, headless setup, deny rules, timeout/duration/CI bound, outcome line, parking/answer format, full runtime checklist, and release notes.

- [x] 4.7.1 [spec-author] Write `scripts/deliver-docs-content.spec.test.mjs` (ST-53…54) — `scripts/deliver-docs-content.spec.test.mjs` ✅ (completed: 2026-12-21 18:45; docs content spec written)
- [x] 4.7.2 [red-phase] Run `scripts/deliver-docs-content.spec.test.mjs` and record the expected red result — `scripts/deliver-docs-content.spec.test.mjs` ✅ (completed: 2026-12-21 18:45; red confirmed: deliver docs absent)
- [x] 4.7.3 Update `README.md` (Skills/Commands rows, headless deliver section, recorded sandbox checklist covering runtime-only ACs) and `CHANGELOG.md` — `README.md`, `CHANGELOG.md` ✅ (completed: 2026-12-21 18:45; README deliver section/checklist and CHANGELOG updated)
- [x] 4.7.4 Run `scripts/deliver-docs-content.spec.test.mjs` green and complete the slice verification — `scripts/deliver-docs-content.spec.test.mjs` ✅ (completed: 2026-12-21 18:45; docs content spec 4/4 green)

**Test slices**: `scripts.tooling` (task; new docs spec file selects the scripts group; scoped direct docs spec verify is used)
**Red verify**: `node --test scripts/deliver-docs-content.spec.test.mjs`
**Task verify**: `node --test scripts/deliver-docs-content.spec.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 4.8: Content Map Registration and Green Check

**Reference**: [03-05](03-05-skill-wiring-and-documentation.md) §`codeops/test-map/content.json` · AR-29
**Objective**: Register the green wiring/docs content specs in the test map and prove map health.

- [x] 4.8.1 Append the six green wiring/docs content spec files (`deliver-auto-design-layout-content`, `deliver-make-plan-content`, `deliver-preflight-content`, `deliver-exec-plan-content`, `deliver-shared-contracts-content`, `deliver-docs-content`) as literal arguments to `content.guidance.run.command` in `codeops/test-map/content.json` and run `node bin/codeops-test.mjs check --strict` — `codeops/test-map/content.json` ✅ (completed: 2026-12-21 18:49; content map registered; check strict map ok; full task gate passed)

**Test slices**: `content.guidance` (task; map change triggers full gate)
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 4.9: Phase Gate

- [x] 4.9.1 Run the phase gate, full verify, and file-size check; record evidence — `_shared/auto-design.md`, `_shared/ci-watch.md`, `skills/preflight/SKILL.md`, `skills/exec-plan/SKILL.md` ✅ (completed: 2026-12-21 19:00; full verify 1934 pass; review findings fixed; content 26/26 green; file-size clean)

**Test slices**: full (release/acceptance)
**Task verify**: `npm run verify`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

---

## Phase 5: Deliver Skill and Protocol

> **Phase baseline tree**: `e37e720379368dc211e2a9e1f47b9d2375249acf` (strict scope)
> **Expected modification set** (strict scope): `skills/deliver/SKILL.md`, `scripts/deliver-skill-entry-content.spec.test.mjs`, `scripts/deliver-skill-execution-content.spec.test.mjs`, `scripts/deliver-skill-finish-content.spec.test.mjs`, `scripts/deliver-skill-content.impl.test.mjs`, `scripts/deliver-wiring-content.impl.test.mjs`, `codeops/test-map/content.json`, `scripts/hygiene-content.spec.test.mjs`, `codeops/file-size-decisions.md` (possible), `plans/deliver/99-execution-plan.md`, `plans/deliver/05-findings.md` (possible), `plans/00-roadmap.md`
> **Reasoning**: high — the skill owns the coordination and security stop boundaries across several skills.

### Step 5.1: Skill Entry, Intake, Workspace, and Hygiene Footer

**Reference**: [03-04](03-04-deliver-skill.md) §§1–5, §11, §13 · [07](07-testing-strategy.md) ST-40…42
**Objective**: Create the skill with folded frontmatter, entry/authority, mode/questions, intake, workspace, planning, layout, and the mandatory hygiene footer from the start.

- [x] 5.1.1 [spec-author] Write `scripts/deliver-skill-entry-content.spec.test.mjs` (ST-40…42) — `scripts/deliver-skill-entry-content.spec.test.mjs` ✅ (completed: 2026-12-21 19:00; skill entry content spec written)
- [x] 5.1.2 [red-phase] Run `scripts/deliver-skill-entry-content.spec.test.mjs` and record the expected red result — `scripts/deliver-skill-entry-content.spec.test.mjs` ✅ (completed: 2026-12-21 19:00; red confirmed: skill absent)
- [x] 5.1.3 Create `skills/deliver/SKILL.md` with folded frontmatter, entry/authority, mode/questions, intake, workspace, planning, layout links, and workspace-hygiene footer/link — `skills/deliver/SKILL.md` ✅ (completed: 2026-12-21 19:00; deliver skill entry/mode/intake/workspace/planning/layout/hygiene created)
- [x] 5.1.4 Run `scripts/deliver-skill-entry-content.spec.test.mjs` green and complete the slice verification — `scripts/deliver-skill-entry-content.spec.test.mjs` ✅ (completed: 2026-12-21 19:00; skill entry spec 6/6 green)

**Test slices**: `content.guidance` (task)
**Red verify**: `node --test scripts/deliver-skill-entry-content.spec.test.mjs`
**Task verify**: `node --test scripts/deliver-skill-entry-content.spec.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 5.2: Skill Preflight, Execution, Parking, and Answers

**Reference**: [03-04](03-04-deliver-skill.md) §§6–8 · ST-43…44
**Objective**: Append preflight, execution, parking, and answers sections without restating owner rules.

- [x] 5.2.1 [spec-author] Write `scripts/deliver-skill-execution-content.spec.test.mjs` (ST-43…44) — `scripts/deliver-skill-execution-content.spec.test.mjs` ✅ (completed: 2026-12-21 19:01; skill execution content spec written)
- [x] 5.2.2 [red-phase] Run `scripts/deliver-skill-execution-content.spec.test.mjs` and record the expected red result — `scripts/deliver-skill-execution-content.spec.test.mjs` ✅ (completed: 2026-12-21 19:01; red confirmed: preflight/execution/parking/answers sections absent)
- [x] 5.2.3 Append the preflight, execution, parking, and answers sections to `skills/deliver/SKILL.md` — `skills/deliver/SKILL.md` ✅ (completed: 2026-12-21 19:01; skill preflight/execution/parking/answers sections appended)
- [x] 5.2.4 Run `scripts/deliver-skill-execution-content.spec.test.mjs` green and complete the slice verification — `scripts/deliver-skill-execution-content.spec.test.mjs` ✅ (completed: 2026-12-21 19:01; skill execution spec 4/4 green)

**Test slices**: `content.guidance` (task)
**Red verify**: `node --test scripts/deliver-skill-execution-content.spec.test.mjs`
**Task verify**: `node --test scripts/deliver-skill-execution-content.spec.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 5.3: Skill Rerun, Finish, Security, and Checklist Coverage

**Reference**: [03-04](03-04-deliver-skill.md) §§9–10, §12 · ST-45…47
**Objective**: Append rerun/stage, finish/follow-ups/PR, and security sections; assert the recorded checklist.

- [x] 5.3.1 [spec-author] Write `scripts/deliver-skill-finish-content.spec.test.mjs` (ST-45…47) — `scripts/deliver-skill-finish-content.spec.test.mjs` ✅ (completed: 2026-12-21 19:01; skill finish content spec written)
- [x] 5.3.2 [red-phase] Run `scripts/deliver-skill-finish-content.spec.test.mjs` and record the expected red result — `scripts/deliver-skill-finish-content.spec.test.mjs` ✅ (completed: 2026-12-21 19:01; red confirmed: rerun/finish/security sections absent)
- [x] 5.3.3 Append the rerun/stage, finish/follow-ups/PR, and security sections to `skills/deliver/SKILL.md` — `skills/deliver/SKILL.md` ✅ (completed: 2026-12-21 19:02; skill rerun/finish/security/checklist sections appended)
- [x] 5.3.4 Run `scripts/deliver-skill-finish-content.spec.test.mjs` green and complete the slice verification — `scripts/deliver-skill-finish-content.spec.test.mjs` ✅ (completed: 2026-12-21 19:02; skill finish spec 5/5 green)

**Test slices**: `content.guidance` (task)
**Red verify**: `node --test scripts/deliver-skill-finish-content.spec.test.mjs`
**Task verify**: `node --test scripts/deliver-skill-finish-content.spec.test.mjs`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 5.4: Skill Implementation Tests and Map Registration

**Reference**: [07](07-testing-strategy.md) §Implementation Tests · AR-29
**Objective**: Add negative/drift checks and register the green skill specs in the content map and hygiene list.

- [x] 5.4.1 Create `scripts/deliver-skill-content.impl.test.mjs`, append the three skill specs and this impl file to `content.guidance.run.command` in `codeops/test-map/content.json`, add `deliver` to `HYGIENE_SKILLS` in `scripts/hygiene-content.spec.test.mjs`, and run `node bin/codeops-test.mjs check --strict` — `scripts/deliver-skill-content.impl.test.mjs`, `codeops/test-map/content.json`, `scripts/hygiene-content.spec.test.mjs` ✅ (completed: 2026-12-21 19:03; skill impl suite 76/76 green; map check strict ok; hygiene list updated)

**Test slices**: `content.guidance` (task; map change triggers full gate)
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 5.5: Wiring Inventory Test and Map Registration

**Reference**: [07](07-testing-strategy.md) §Implementation Tests · ST-55 · AR-29
**Objective**: Verify links, leaks, no direct `gh`, and map registration over the complete shipped file set.

- [x] 5.5.1 Create `scripts/deliver-wiring-content.impl.test.mjs` (ST-55), append it to `content.guidance.run.command` in `codeops/test-map/content.json`, and run `node bin/codeops-test.mjs check --strict` — `scripts/deliver-wiring-content.impl.test.mjs`, `codeops/test-map/content.json` ✅ (completed: 2026-12-21 19:03; wiring inventory impl 3/3 green; map check strict ok)

**Test slices**: `content.guidance` (task; map change triggers full gate)
**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

### Step 5.6: Phase Gate

- [x] 5.6.1 Run the phase gate, full verify, and file-size check; record evidence — `skills/deliver/SKILL.md` ✅ (completed: 2026-12-21 19:08; full verify 1957 pass; phase gate clean; review fixes applied; file-size verdict recorded)

**Test slices**: full (release/acceptance)
**Task verify**: `npm run verify`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

---

## Phase 6: Acceptance and Evidence

> **Phase baseline tree**: `16cec78d33c0e293428ec2494d94e3fc9e210fa7` (strict scope)
> **Expected modification set** (strict scope): `plans/deliver/05-findings.md`, `plans/deliver/99-execution-plan.md`, `plans/00-roadmap.md`, `codeops/file-size-decisions.md` (possible)
> **Reasoning**: medium — acceptance verification only; no new behavior.

### Step 6.1: Acceptance

**Reference**: [07](07-testing-strategy.md) §Verification Checklist · RD-13 AC-1…AC-18
**Objective**: Prove the complete feature meets every acceptance criterion and document residual runtime-only checks.

- [x] 6.1.1 Run `npm run verify` and `node bin/index.mjs install --dry-run --project`; confirm the installer lists `deliver` and all suites pass ✅ (completed: 2026-12-21 19:11; full verify 1957 pass; installer dry-run lists deliver)
- [x] 6.1.2 Walk RD-13 AC-1…AC-18 against the recorded suite evidence and record the mapping or fix any gap — `plans/deliver/05-findings.md` ✅ (completed: 2026-12-21 19:11; AC-1..AC-18 evidence mapping recorded)
- [x] 6.1.3 Run `node bin/codeops-test.mjs check --strict` and leak scans; record the recorded-sandbox checklist outcome or N/A in `plans/deliver/05-findings.md` — `plans/deliver/05-findings.md` ✅ (completed: 2026-12-21 19:11; map/leak scans clean; sandbox checklist N/A recorded)

**Deliverables**:
- Full verify and installer dry-run evidence
- AC-1…AC-18 coverage record
- Residual runtime sandbox checklist outcome/N/A named

**Test slices**: full (release/acceptance)
**Task verify**: `node bin/codeops-test.mjs check --strict`
**Verify (gate)**: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`
**Verify**: `npm run verify`

---

## Dependencies

```
Phase 1 (adapter)
    ↓
Phase 2 (helpers, plan discovery) ─────────────┐
    ↓                                          │
Phase 3 (command/plugin) ──────────────────────┤
    ↓                                          ↓
Phase 4 (owner wiring, shared contracts, docs) ──→ Phase 5 (deliver skill)
                                                       ↓
                                                  Phase 6 (acceptance)
```

## Success Criteria

**Feature is complete when:**

1. ✅ All six phases completed and all 135 tasks `[x]`.
2. ✅ `npm run verify` passes with no failures (including all new adapter/helper/command/content
   suites and updated existing tests).
3. ✅ `node bin/codeops-test.mjs check --strict` passes with the new content files registered.
4. ✅ Every RD-13 AC-1…AC-18 has recorded deterministic or documented N/A evidence.
5. ✅ No dead code, no new dependency, no direct `gh` calls from skills, no `${PLUGIN_ROOT}` or
   `.codex/` leaks, and no inconsistency in `Refs:` vs `Refs` wording.
6. ✅ File-size verdicts recorded at phase ends as required.
7. ✅ Post-completion project re-analysis handled by the exec-plan skill.
