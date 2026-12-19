# Selector and Runner: Mandatory Test Selection

> **Document**: 03-01-selector-and-runner.md
> **Parent**: [Index](00-index.md)

## Overview

Three small changes: the pure selector (`bin/lib/test-selection.mjs`), its human renderer
(`bin/lib/test-selection-explain.mjs`), and `commandRun` in `bin/codeops-test.mjs`. No new module,
dependency, schema or exit code.

## Selector (`bin/lib/test-selection.mjs`)

### 1. Relevance and matching (AR-4, AR-6, AR-14)

- `relevant` = changed paths that are included **or** not matched by `ignorePaths`. Mode `none`
  (docs-only) is reachable only when no include was passed.
- For each relevant path and group G:
  - `testMatch` = G has a `tests` array and it matches; `sourceMatch` = G's `sources` match.
  - `testMatch` → add `direct-test`. Otherwise `sourceMatch` → add `direct-source`.
  - The path is "matched" when either is true (unknown-path logic unchanged).
  - When the path is included, present (in `files`, or `files` is `null`) and (`testMatch`, or G
    has no `tests` array and `sourceMatch`) → add `included` (AR-21). An absent include still
    counts as a changed path, exactly as today.

### 2. Fan-out (AR-4)

Seeds = groups carrying `direct-source`. Breadth-first over `dependsOn` reverse edges with a
`visited` set initialised to the seeds: an unvisited dependent is marked visited and queued; it
gets the `dependent` reason only when it has no reason yet (existing reason semantics preserved).
A group selected only by `direct-test` or `included` is not a seed but is still traversed through
when reached as a dependent.

### 3. Tier deferral (AR-2, AR-3, AR-7, AR-14)

At partial gates, a group outside the gate's tiers is kept when it carries `included`; otherwise it
is removed and recorded as:

```js
{ id, reason: "deferred-tier", nextGate, changedTests }
```

- `nextGate`: `"phase"` for a `phase`-tier group, `"release"` for every other tier.
- `changedTests`: sorted relevant paths that are not included, match the group's `tests` glob and,
  when `files` is provided, are present in `files` (deleted paths are not owed). `[]` when none.

### 4. Budget (AR-18)

`budgetFor` sums `durationSec` of task-tier groups plus selected groups whose tier is outside the
gate's tiers (kept by the include exemption). Status rules and the over-budget warning unchanged.

### 5. Threshold and fallbacks (AR-8, R5)

Unchanged code paths; kept included groups count in `selectedCount`.

### 6. New export: `findUncoveredIncludes` (AR-13, AR-21, AR-22)

```js
/**
 * @param {object} input
 * @param {object|null} input.map Loaded map (policy.caseSensitive honoured).
 * @param {string} input.mode Selection mode.
 * @param {string[]} [input.include=[]] Included paths for this invocation.
 * @param {Array<{id: string, argv: string[]}>} [input.commands=[]] Final commands that will run.
 * @param {string[]|null} [input.files=null] Tracked and untracked-not-ignored files; null skips the presence check.
 * @param {string[]} [input.deleted=[]] Paths deleted relative to the baseline.
 * @returns {{uncovered: string[], notCreated: string[]}} Sorted, de-duplicated paths.
 */
export function findUncoveredIncludes({ map, mode, include = [], commands = [], files = null, deleted = [] })
```

Each normalised include P is classified in this order:

1. P in `deleted` → `uncovered` (every mode, including `full`).
2. `files` given and P not in `files` → `notCreated` (every mode).
3. `mode === "full"` → covered.
4. Otherwise P is covered when some command C has a group G (`C.id === G.id`) and:
   - G expands `{tests}`: C.argv contains P (normalised; case-folded when `caseSensitive === false`);
   - G is target-based: G's `tests` glob matches P, or G has no `tests` array and `sources` matches P.
5. Every other P → `uncovered` (source-only match on a `{tests}` group, owner filtered out by
   `--group`, mode `none`). A gitignored file is absent from the file list, so step 2 classifies
   it as `notCreated`; the note's wording covers that case.

## Explain (`bin/lib/test-selection-explain.mjs`) (AR-7, AR-16)

- `deferred:` lines become `  <id>  <reason>, next gate: <nextGate>` (the suffix is omitted when
  `nextGate` is absent, e.g. an older selection file).
- After `deferred:`, when any entry has non-empty `changedTests`, print `owed:` then one line per
  path: `  <path>  <id>  next gate: <nextGate>`. Missing `changedTests` is treated as `[]`.

## Runner (`bin/codeops-test.mjs` `commandRun`) (AR-5, AR-15, AR-16)

1. Mode `none`: print `no tests required` and return 0 **only** when `options.include` is empty;
   otherwise continue with an empty command list.
2. Full-mode command resolution and `--group` filtering unchanged.
3. After `--group` filtering: `{ uncovered, notCreated } = findUncoveredIncludes({ map, mode:
   result.mode, include: options.include, commands, files: <tracked file list>, deleted:
   <collectChanges deleted paths plus the `from` side of every rename or copy that is no longer
   in the file list, [] when the change collection fell back> })` — a renamed-away path no longer
   exists, exactly like a deletion. `computeSelection`
   returns the `deleted` list alongside the result. Each uncovered path pushes one result entry
   `{ id: "include", status: "failed", exitCode: 1, durationMs: 0, logPath: null, output, tail }`
   with `tail = "include.uncovered: <path> (no selected command runs this file; check the path exists and matches a group's tests glob, and do not filter its group out with --group)"`,
   or for a deleted path `"include.uncovered: <path> (deleted since the baseline; restore it or stop including it)"`.
   With `--fail-fast` and any uncovered path, no command is executed. Each `notCreated` path prints
   `include.not-created: <path> (not found among tracked or untracked files; not run)` (always,
   even with `--quiet`) and does not fail the run.
4. Existing result printing prints `include FAIL 0ms` + tail; the final line is `FAIL`; exit 1.
   `--record` captures the entries unchanged.
5. Unless `--quiet`, before the final `PASS`/`FAIL` line print `owed: <path> (<id>) at <nextGate>`
   for every path in every deferred entry's `changedTests` (missing fields → nothing / `a later gate`).

`select` output changes only through the explain renderer and the additive JSON fields.

## Error Handling

| Error Case | Handling Strategy | AR Ref |
| ---------- | ----------------- | ------ |
| Included path not executed by any final command | `include.uncovered` failed entry, exit 1 | AR-5, AR-13 |
| Included path deleted since the baseline | `include.uncovered` in every mode, exit 1 | AR-22 |
| Included path does not exist and was not deleted | `include.not-created` note, run not failed | AR-21 |
| Mode `none` with includes (fresh or replayed) | Empty command list → every include uncovered | AR-15 |
| `--group` drops the include's owner | uncovered | AR-15 |
| Kept group's requirement missing | existing `requires.missing` failure | AR-19 |
| Unowned include | existing `unknown-path` full fallback | R5 |
| Older selection file without new fields | rendered without next gate / owed | AR-16 |

## Testing Requirements

ST cases in [07-testing-strategy.md](07-testing-strategy.md).
