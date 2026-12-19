# Requirements: Mandatory Test Selection

> **Document**: 01-requirements.md
> **Parent**: [Index](00-index.md)

## Issue sources

| Ref | External | Provenance |
|-----|----------|------------|
| gh:9 | no | Maintainer-filed selector reproduction against 5.0.0 (commit a968fe8); paraphrased, sections 1–2 in scope |

## Feature Overview

Task-level verification must run every explicitly included test, must not widen to unrelated
downstream groups because a test file was edited, and must never report success when an included
test was not executed (gh:9).

## Functional Requirements

### Must Have

- [ ] **R1** — A path passed with `--include` keeps its owning group selected at every gate; tier
  deferral removes only groups selected as dependents or by `direct-source` (AR-2, AR-14).
- [ ] **R2** — A changed, non-included test whose group is a slower tier stays deferred and is listed
  as owed with its next gate in JSON, `select` and `run` output (AR-3, AR-7, AR-16).
- [ ] **R3** — A changed path matching a group's `tests` glob counts as a test change for that group
  only; downstream fan-out seeds only from `direct-source` matches; a match on another group's
  `sources` still fans out; mixed changes take the union (AR-4).
- [ ] **R4** — `run` fails visibly (exit 1, `include.uncovered`) whenever an included path that
  exists is not executed by a partial selection's final command set — including mode `none`,
  `--selection` replays and `--group` filtering — and whenever an included path was deleted or
  renamed away since a resolved baseline, in every mode. An include that does not exist and was not deleted (a later phase's
  spec not written yet) prints `include.not-created` and does not fail; this is a documented limit
  that also covers misspelled paths (AR-5, AR-13, AR-15, AR-16, AR-21, AR-22).
- [ ] **R5** — Existing full fallbacks (full-on paths, unknown paths, invalid map, threshold, forced,
  empty group, unresolved baseline) are unchanged; includes are never removed by `ignorePaths` and
  count toward threshold and budget (AR-6, AR-8, AR-18).
- [ ] **R6** — Docs and release notes describe the new contract (AR-12, AR-17).

### Won't Have (Out of Scope)

- gh:9 sections 3–6: test-design guidance in setup/analyze/organize skills, plan-template changes,
  timing percentiles, shadow rollout, per-runner discovery counting, new map fields (AR-1).
- Storing includes in selection JSON or a new exit code (AR-15, AR-5).
- Push, release, or an issue comment (AR-10).

## Technical Requirements

### Performance
- A kept slower-tier group runs its full contract at the task gate; the budget reports it (AR-18, AR-19).

### Compatibility
- Selection result stays schema 1; new `deferred` fields are additive (AR-7). Map schema unchanged.
- Callers that pass non-test paths with `--include` now get `include.uncovered` (AR-13); no in-repo caller does.
- Exec-plan keeps passing every declared spec file; not-yet-written ones are reported as `include.not-created` instead of failing (AR-21), so exec-plan needs no change.

### Security
- Include paths never reach argv directly; argv is still built from the tracked-file list (C4 finding).

## Scope Decisions

| Decision | Options Considered | Chosen | Rationale | AR Ref |
| -------- | ------------------ | ------ | --------- | ------ |
| Scope | M / full issue | M | User decision | AR-1 |
| Uncovered include | fail / full fallback | fail visibly | surfaces the cause, no silent long gate | AR-5 |
| Extra docs | named files only / plus compact standards and §Evidence | plus | same rule must read the same | AR-17 |

## Acceptance Criteria

1. [ ] The issue's synthetic reproduction is red before and green after: an included or changed slow
   spec is run or listed as owed; a co-located leaf edit excludes `app`; `src/core.ts` still selects `app`.
2. [ ] The CLI false-PASS reproduction exits 1 when the included spec fails and runs it when it passes.
3. [ ] `node bin/codeops-test.mjs run --gate task --baseline HEAD` passes per task and `npm run verify` passes at the end.
4. [ ] `_shared/test-selection.md` (§Selection rules 3, 4–5 and 7, §Spec tests and `--include`, §Evidence), both standards files and `CHANGELOG.md` Unreleased are updated.
