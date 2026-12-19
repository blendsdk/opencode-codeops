# Test Selection and the Verification Gate Ladder

> **CodeOps Artifact Schema**: 1

This is the canonical verification protocol. The standards carry the six prime directives; every
skill links here instead of restating the rules. The selector is opt-in: a project with no
`codeops/test-map.json` and no `codeops/test-map/` behaves exactly as before.

## Gate ladder

| Gate | What runs | When |
| --- | --- | --- |
| `task` | The map's selected `task`-tier groups plus always-run groups, or the plan's validated `**Task verify**` command | After each implemented task |
| `phase` | `task` + `phase` groups, or the plan's task command plus the changed phase surface | Plan phase exit |
| `pr` | `task` + `phase` groups, always-run groups, and `policy.prSmoke` groups | Pull request / merge queue |
| `release` | Every group, plus the full verify command | Release branch, hotfix, release tag, package |
| `acceptance` | Every group, plus acceptance groups and acceptance evidence | Acceptance branch or environment |
| `nightly` | Every group, but only when a relevant path changed since the last successful full run | Scheduled |
| `full` | The full verify command; no partial selection | CI fallback, explicit force, release gate |

The full gate is always authoritative. A green task or PR slice is never a release signal.

## No-map contract

With no map:

- selection returns `mode: "full"`, `fullCommand: null`, and a visible `no-map` reason;
- `run` requires an explicit `--full-command` and refuses to invent one;
- CI uses the project's existing full job.

Deleting the map, or setting `CODEOPS_FULL_TESTS=1`, restores full behavior at every gate.

## Map overview

A map is either one file, `codeops/test-map.json`, or a directory containing `policy.json`,
`shared.json`, and domain fragments. A group declares:

- `id`, `slice`, `tier` (`task`, `phase`, `release`, `acceptance`);
- `sources` and optional `tests` globs (target-based runners may omit `tests`);
- `run.command` as an argv array; `{tests}` expands to the group's full resolved test set;
- `dependsOn`, `alwaysRun`, `durationSec`, `parallelSafe`, `requires`;
- an optional per-slice `acceptance` record.

`policy.json` owns `full` (argv), budgets, branches, ignore/full-on paths, acceptance mode,
`prSmoke`, `requirements` probes, `caseSensitive`, and `fullThreshold`. The JSON Schema is
`schemas/test-map.schema.json`.

## Baseline and change detection

Selection accepts, in priority order:

1. `--baseline <tree|ref>` — exec-plan passes the phase baseline tree here;
2. `CODEOPS_TEST_BASE`;
3. `--last-full-sha <sha>` or `CODEOPS_LAST_FULL_SHA` — the last successful full-run marker;
4. a branch-aware base;
5. `HEAD` only for an explicit local uncommitted-only selection.

On an integration branch, a missing, unreadable, or non-ancestor last-full marker selects full.
The selector never guesses a base.

## Selection rules

1. Collect committed, staged, unstaged, and untracked changes; normalize paths; include both
   sides of renames and deletions.
2. Apply `fullOnPaths` first; an ignored path that is also full-on still selects full.
3. Apply `ignorePaths` to every changed path except `--include` paths, which are never ignored;
   if every changed path is ignored, return `mode: "none"`.
4. Select groups whose `sources` or `tests` match a changed path. A path a group owns as a test
   is a test change for that group (`direct-test`), even when its `sources` glob also covers it.
5. Add downstream dependents through `dependsOn`, seeded only by source changes
   (`direct-source`); never add upstream providers. A test-only edit runs its own group and does
   not fan out. A path that is one group's test and another group's source still fans out from
   the second group, so shared helpers and fixtures belong in a group's `sources` (not matched by
   its `tests` glob) or in `fullOnPaths`.
6. Add `alwaysRun` groups and, at the `pr` gate, `policy.prSmoke` groups.
7. Filter by gate tier and record deferred groups, each with its `nextGate` (`phase` for a
   phase-tier group, otherwise `release`) and the changed tests it owes there (`changedTests`).
   A group that owns an existing `--include` file is never deferred.
8. At partial gates, an over-threshold selection falls back to full.
9. Estimate the task budget (120 s target, 180 s acceptable), counting task-tier groups and any
   slower group kept by an include; never drop a group.
10. Any unknown path, invalid map, unresolved base, or selector error selects full with a visible
    reason. `select` and `plan` return that result with exit 0; `check` reports the map defect.

Globs are case-sensitive on every platform unless policy explicitly opts out. Test paths are
expanded from the group's full test set, independent of the change set, so a source-only change
still runs the whole group.

## Spec tests and `--include`

A feature's specification test file always runs. Exec-plan passes the plan's declared spec
file(s) with `--include`; the selector keeps the owning group at every gate, even when its tier
would otherwise be deferred, and an unowned spec file selects full with `unknown-path`. A kept
slower-tier group runs its whole test set and its `requires` checks, exactly as at its own gate.
A failing spec test means the implementation is wrong, never the test.

`run` checks every included path against the commands that will actually execute:

- an existing file must be named by a selected `{tests}` command, or owned by a selected
  target-based group through its `tests` glob (or `sources` when it declares no tests); a full
  run covers it. Otherwise the run fails with `include.uncovered: <path>` — for example when
  `--group` filters its owner out, when a docs-only selection is replayed, or when only the
  `sources` glob of a `{tests}` group matches it;
- a file deleted or renamed away since the baseline always fails with `include.uncovered`;
- a file that does not exist and was not deleted — a later phase's spec not written yet, a
  misspelled path, or a gitignored file — prints `include.not-created: <path>` and does not fail.

`--include` therefore names test files. Includes apply to one invocation: they are not stored in
selection JSON, and a sharded `--group` run fails if it is given an include another shard owns.
`include.uncovered` is a selection or map problem, not an implementation failure.

## Evidence

Every verification records:

- the gate and baseline (tree/ref);
- selected groups and their reasons (`direct-source`, `direct-test`, `included`, `dependent`,
  `always-run`, `smoke`);
- deferred groups with their next gate, and the changed tests they owe (`owed:` lines in `run`
  and `select` output);
- the budget status;
- any fallback reason and the map hash.

CI evidence is authoritative. The content-free metrics surface, when enabled, emits only gate,
selected/total, budget status, fallback reason, and map hash.

## Lightweight fallback: `**Task verify**`

A plan may record two commands:

```markdown
**Task verify**: `npm run test -- --run web/billing/invoice-dialog`
**Verify (gate)**: `npm run verify`
```

`make-plan` runs the task command once and records the observed test count. A command that runs
zero tests is invalid. `exec-plan` uses the task command per task and the gate command at phase
exit, plan completion, before push, and in CI. A plan with only one `**Verify**` line uses that
line as the gate command; a map may derive the task command, otherwise the gate command serves
both. This is the supported path for projects that never adopt a map.

A changed path outside the phase's expected modification set, or a shared/config/test-infrastructure
change, forces the full gate and a scope note.

## AGENTS.md testing block

`organize-tests` is the sole writer of the `CODEOPS-TESTING` block inside the
`CODEOPS-PROJECT` managed block. `analyze-project` preserves that block byte-for-byte and warns
when it is missing or stale; it never renders it. With no map, the block reads
`Testing: full suite only (no test map)`.

## References

- Selector CLI: `bin/codeops-test.mjs`
- Map schema: `schemas/test-map.schema.json`
- Adoption skill: `skills/organize-tests/SKILL.md`
- Specification-first ordering: `_shared/spec-first-ordering.md`
