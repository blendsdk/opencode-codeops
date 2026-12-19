# Testing Strategy: Mandatory Test Selection

> **Document**: 07-testing-strategy.md
> **Parent**: [Index](00-index.md)

## Testing Overview

Proportional coverage for a bug fix: one selector oracle block and one CLI oracle block in the
existing spec files, plus a few impl cases. No new harness (AR-11). Coverage targets are the
project defaults; the new code paths are all exercised by the ST cases below.

## Test Slices & Groups

| Slice | Tier | Test Files | Sources | Depends On | Gate |
| ----- | ---- | ---------- | ------- | ---------- | ---- |
| bin.runtime | task | `bin/**/*.test.mjs` | `bin/**` | — | task |

**Declared spec files** (passed with `--include` by exec-plan): `bin/test-selection.spec.test.mjs`,
`bin/codeops-test.spec.test.mjs`.

## 🚨 Specification Test Cases

### Selector — issue fixture

Fixture ("issue map"): policy `{ full: ["npm","test"], fullThreshold: 1, ignorePaths: [{glob:"**/*.md"}] }`;
groups (all `run.command: ["node","--test","{tests}"]`):
`core` task, sources `["src/core*.ts"]`, tests `["src/core.spec.test.ts"]`;
`app` task, sources `["src/app.ts"]`, tests `["src/app.spec.test.ts"]`, dependsOn `["core"]`;
`slow` phase, sources `["src/slow.ts"]`, tests `["src/slow.spec.test.ts"]`, durationSec 300.
Files: the three spec files plus `src/core.ts`, `src/app.ts`, `src/slow.ts`.

| #    | Input / Scenario | Expected Output / Behavior | Source |
|------|------------------|----------------------------|--------|
| ST-1 | gate task, include `src/slow.spec.test.ts`, changed = [] | mode `groups`; `slow` selected with reason `included`; a `slow` command whose argv contains `src/slow.spec.test.ts`; `slow` not in `deferred` | R1, AR-2 |
| ST-2 | gate task, changed `src/slow.spec.test.ts`, no include | `slow` not selected; `deferred` contains `{id:"slow", reason:"deferred-tier", nextGate:"phase", changedTests:["src/slow.spec.test.ts"]}` | R2, AR-3, AR-7 |
| ST-3 | gate phase, changed `src/slow.spec.test.ts` | `slow` selected (tier allowed); `deferred` empty | R2 (no regression) |
| ST-4 | gate task, changed `src/core.spec.test.ts` | selected ids exactly `["core"]`; `core` reasons include `direct-test` and not `direct-source`; `app` not selected | R3, AR-4 |
| ST-5 | gate task, changed `src/core.ts` | selected `core` (`direct-source`) and `app` (`dependent`) | R3 |
| ST-6 | gate task, changed `src/core.spec.test.ts` + `src/core.ts` | selected `app` and `core` (union) | R3 |
| ST-7 | gate task, changed `src/app.spec.test.ts`, include `src/slow.spec.test.ts` | selected `app` and `slow`; `core` not selected | R1, R3 |
| ST-8 | gate task, include `src/unowned.spec.test.ts` | mode `full`, reason `unknown-path` | R5 |
| ST-9 | issue map with `fullThreshold: 0.6`; changed `src/app.ts`, include `src/slow.spec.test.ts` | mode `full`, reason `threshold` | R5, AR-8 |
| ST-10 | include `src/slow.spec.test.ts`, files without `src/slow.spec.test.ts` (not created yet) | `slow` not selected; `deferred` has `slow` with `nextGate: "phase"`; no group carries `included`. And: gate phase, changed `src/slow.ts`, same files → mode `full`, reason `map.empty-group` | R5, AR-21 |
| ST-11 | changed `plans/notes.md` (ignored), include `src/slow.spec.test.ts` | mode `groups`, `slow` selected | AR-6 |
| ST-12 | changed `plans/notes.md`, include `docs/guide.md` (matches ignorePaths, no owner) | mode is not `none` (it is `full`, `unknown-path`) | AR-6 |
| ST-13 | gate task, include `src/slow.spec.test.ts` | `budget.estimatedSec` = 300 | AR-18 |

### Selector — fan-out edges

| #    | Input / Scenario | Expected Output / Behavior | Source |
|------|------------------|----------------------------|--------|
| ST-14 | All groups task tier, policy `fullThreshold: 1`. Groups: `a` (tests `["test/**/*.test.ts"]`, sources `["lib/a/**"]`), `b` (sources `["test/shared/**"]`, tests `["test/b/*.check.ts"]`), `c` (sources `["lib/c/**"]`, tests `["test/c/*.check.ts"]`, dependsOn `["b"]`), filler `z` (sources `["lib/z/**"]`, tests `["test/z/*.spec.ts"]`). Files: `test/shared/fixture.test.ts`, `test/b/one.check.ts`, `test/c/one.check.ts`, `test/z/one.spec.ts`. Changed `test/shared/fixture.test.ts` | mode `groups`; selected exactly `a` (`direct-test`), `b` (`direct-source`), `c` (`dependent`); `z` skipped | R3, AR-4 (other-group source keeps fan-out) |
| ST-15 | All groups task tier, policy `fullThreshold: 1`. Groups: `p` (sources `["lib/p/**"]`, tests `["test/p/*.test.ts"]`), `q` (sources `["lib/q/**"]`, tests `["test/q/*.test.ts"]`, dependsOn `["p"]`), `r` (sources `["lib/r/**"]`, tests `["test/r/*.test.ts"]`, dependsOn `["q"]`), filler `z` (sources `["lib/z/**"]`, tests `["test/z/*.test.ts"]`). Files: `test/p/one.test.ts`, `test/q/y.test.ts`, `test/r/one.test.ts`, `test/z/one.test.ts`. Changed `lib/p/x.ts` + `test/q/y.test.ts` | mode `groups`; selected exactly `p`, `q`, `r` | R3, 03-01 §Selector.2 |

### Coverage helper `findUncoveredIncludes`

| #    | Input / Scenario | Expected Output / Behavior | Source |
|------|------------------|----------------------------|--------|
| ST-16 | mode `full`, include `["x.test.js","d.test.js"]`, files `["x.test.js"]`, deleted `["d.test.js"]`, commands [] | `{ uncovered: ["d.test.js"], notCreated: [] }` | AR-13, AR-22 |
| ST-17 | `{tests}` group `g` (tests `["t/**/*.test.js"]`, sources `["s/**"]`); commands `[{id:"g", argv:["node","--test","t/a.test.js"]}]`; files `["t/a.test.js","s/x.spec.js"]`; include `["t/a.test.js","t/missing.test.js","s/x.spec.js"]` | `{ uncovered: ["s/x.spec.js"], notCreated: ["t/missing.test.js"] }` | AR-13, AR-21 |
| ST-18 | target-based group `tg` (command `["npm","test"]`, tests `["t/**/*.test.js"]`) and target-based `tn` (command `["make","check"]`, no tests, sources `["n/**"]`); commands both; files `["t/a.test.js","n/b.c"]`; include `["t/a.test.js","n/b.c"]` | `{ uncovered: [], notCreated: [] }` | AR-13 |
| ST-19 | same `g` as ST-17, mode `none`, commands `[]`, files `["t/a.test.js"]`, include `["t/a.test.js"]` | `{ uncovered: ["t/a.test.js"], notCreated: [] }` | AR-13, AR-15 |

### Explain

| #    | Input / Scenario | Expected Output / Behavior | Source |
|------|------------------|----------------------------|--------|
| ST-20 | `formatSelection` of the ST-2 result | contains a `deferred:` line with `slow`, `deferred-tier` and `next gate: phase`, and an `owed:` block line containing `src/slow.spec.test.ts`, `slow` and `next gate: phase` | AR-7, AR-16 |

### CLI (`bin/codeops-test.spec.test.mjs`, existing fixture repo: `a.e2e` release tier owns `tests/e2e/flow.spec.js`)

| #    | Input / Scenario | Expected Output / Behavior | Source |
|------|------------------|----------------------------|--------|
| ST-21 | `a.e2e` command set to `["node","runner.mjs","--fail","{tests}"]`; `run --gate task --baseline HEAD --include tests/e2e/flow.spec.js` | exit 1; stdout has `a.e2e FAIL` and final line `FAIL` (today: `PASS`, exit 0) | R1, R4 |
| ST-22 | default fixture; same command | exit 0; stdout has `a.e2e PASS` and `PASS` | R1 |
| ST-23 | `src/a/change.js` added; `run --gate task --baseline HEAD --include tests/e2e/flow.spec.js --group a.unit` | exit 1; stdout has `include FAIL` and `include.uncovered: tests/e2e/flow.spec.js`; last line `FAIL` | R4, AR-15 |
| ST-24 | `git mv tests/a/case.test.js tests/a/renamed.test.js`; run with `--include tests/a/renamed.test.js` → then with `--include tests/a/case.test.js` | first: exit 0, `a.unit PASS`; second: exit 1, stdout has `include.uncovered: tests/a/case.test.js` and `deleted` | R4, AR-13, AR-22 (rename both sides, deletion) |
| ST-25 | untracked `tests/a/new.test.js`; run with `--include tests/a/new.test.js` and `CODEOPS_RUN_RECORD` | exit 0; recorded argv contains `tests/a/new.test.js` | R4 (untracked) |
| ST-26 | `docs/readme.md` added; `select --gate task --baseline HEAD --json` → mode `none`; `run --selection <file> --include tests/a/case.test.js`; and `run --selection <file>` | with include: exit 1, `include.uncovered`; without: exit 0, `no tests required` | AR-15 |
| ST-27 | `tests/e2e/flow.spec.js` modified, no include; `run --gate task --baseline HEAD` | exit 0; stdout contains `owed: tests/e2e/flow.spec.js (a.e2e) at release` | R2, AR-16 |
| ST-28 | `run --gate task --baseline HEAD --include tests/a/later.test.js` (file does not exist, never existed) | exit 0; stdout has `a.unit PASS`, `include.not-created: tests/a/later.test.js` and final `PASS` | AR-21 |

> Spec tests quote behavior in plain language; they never cite ST/AR ids or plan paths.

## Test Categories

### Specification Tests

| Test File | ST Cases Covered | Component |
| --------- | ---------------- | --------- |
| `bin/test-selection.spec.test.mjs` | ST-1 … ST-20 | selector, helper, explain |
| `bin/codeops-test.spec.test.mjs` | ST-21 … ST-28 | CLI run |

Expected to pass before implementation (regression guards, documented at red phase): ST-3, ST-5,
ST-6, ST-8, ST-14, ST-15, ST-25, the first half of ST-24, the empty-group half of ST-10 and the
no-include half of ST-26. Every other case must be red. The selector spec file imports the
selector as a namespace (`import * as selection from "./lib/test-selection.mjs"`) so the
not-yet-existing `findUncoveredIncludes` export fails only its own cases, not the whole file.

### Implementation Tests

| Test File | Description | Priority |
| --------- | ----------- | -------- |
| `bin/test-selection.impl.test.mjs` | `findUncoveredIncludes` case-insensitive policy; duplicate includes reported once; explain tolerates deferred entries without `nextGate`/`changedTests`; deleted changed test not listed in `changedTests`; acceptance-tier `nextGate` is `release` | Med |

### Integration / End-to-End

Covered by the CLI ST cases against real throwaway Git repositories; no extra harness.

## Test Data

- Fixtures: the issue map (inline), the existing CLI `makeRepo` fixture.
- Mocks: none.

## Verification Checklist
- [ ] All ST cases defined with concrete input/output pairs
- [ ] Spec tests written before implementation and verified red
- [ ] Spec tests green after implementation
- [ ] Impl tests written
- [ ] `npm run verify` green
