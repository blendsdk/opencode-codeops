# Current State: Mandatory Test Selection

> **Document**: 02-current-state.md
> **Parent**: [Index](00-index.md)

## Existing Implementation

### What Exists

`selectTests` (`bin/lib/test-selection.mjs:190-406`) is a pure function: map + changed paths + gate →
`{mode, selected, deferred, skipped, commands, budget, …}`. `commandRun` (`bin/codeops-test.mjs:445-568`)
computes or loads a selection, filters by `--group`, probes `requires`, runs commands and prints
`<id> PASS|FAIL` then `PASS`/`FAIL`.

### Relevant Files

| File | Purpose | Changes Needed |
| ---- | ------- | -------------- |
| `bin/lib/test-selection.mjs` | selector core | match/fan-out/deferral/budget changes; new `findUncoveredIncludes` (03-01 §Selector) |
| `bin/lib/test-selection-explain.mjs` | human summary | next gate + owed lines (03-01 §Explain) |
| `bin/codeops-test.mjs` | CLI | include coverage check, `none` handling, owed lines in `run` (03-01 §Runner) |
| `bin/test-selection.spec.test.mjs` | selector oracle | new spec cases (07) |
| `bin/codeops-test.spec.test.mjs` | CLI oracle | new spec cases (07) |
| `bin/test-selection.impl.test.mjs` | selector internals | impl cases (07) |
| `_shared/test-selection.md`, `standards/coding-standards.md`, `standards/coding-standards-full.md`, `CHANGELOG.md` | docs | AR-12, AR-17 |

### Code Analysis

- `:265-276` adds `direct-source` and `direct-test` independently, and `included` on any match.
- `:303-312` seeds fan-out from every reason key, so a test-only edit fans out.
- `:325-332` deletes every group outside the gate's tiers, including an included owner.
- `:239-259` lets `ignorePaths` remove included paths (mode `none`).
- `:127-139` budget counts task-tier groups only.
- `codeops-test.mjs:467-470` returns 0 for mode `none` before any check; with zero commands the run
  prints `PASS` and exits 0 (reproduced 2026-12-19).

## File-size verdicts

| Path | Lines | Verdict | Reason / AR |
| ---- | ----- | ------- | ----------- |
| `bin/codeops-test.mjs` | 855 | keep-whole | One CLI entry; commands are thin adapters over split lib modules sharing parseArgs, computeSelection and printMetrics (recorded 2026-12-19) |
| `bin/test-selection.spec.test.mjs` | 338 | keep-whole | One selector oracle sharing fixtureMap/FILES/select helpers (recorded 2026-12-19) |
| `bin/codeops-test.spec.test.mjs` | 365 | keep-whole | One CLI oracle sharing the makeRepo/runCli git harness (recorded 2026-12-19) |

Other touched files are under the signal or excluded (docs).

## Gaps Identified

### Gap 1: Included owner dropped by tier
**Current:** deferred, zero commands, PASS. **Required:** kept (R1). **Fix:** 03-01 §Selector.3.

### Gap 2: Leaf test fan-out
**Current:** co-located test edit selects dependents. **Required:** test-only (R3). **Fix:** 03-01 §Selector.1–2.

### Gap 3: False PASS
**Current:** no coverage check. **Required:** visible failure (R4). **Fix:** 03-01 §Runner.

## Dependencies

### Internal Dependencies
- `matchesAnyGlob` (`bin/lib/test-selection-glob.mjs`), `isTargetBasedGroup`/`normalizeRepoPath` (`bin/lib/test-map.mjs`).

### External Dependencies
- None.

## Risks and Concerns

| Risk | Likelihood | Impact | Mitigation |
| ---- | ---------- | ------ | ---------- |
| Test-glob helper files used across groups lose fan-out | Low | Med | Documented: helpers belong in `sources` or `fullOnPaths` (AR-4) |
| Kept e2e group slows/blocks task runs | Med | Med | Budget reports it; `requires.missing` visible (AR-18, AR-19) |
| Session `CODEOPS_TMPDIR` inside the repo makes 3 "outside a Git repository" tests fail | Observed | Low | Pre-existing and environmental: they pass with `CODEOPS_TMPDIR` unset (86/86 on 2026-12-19); run the gate with it unset in this harness |
