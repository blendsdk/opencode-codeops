# Measurement Helper: File-Size Judge

> **Document**: 03-01-measurement-helper.md
> **Parent**: [Index](00-index.md)

## Overview

`scripts/codeops_file_size.py` owns every deterministic fact the judge needs and is the only writer
of `codeops/file-size-decisions.md` (RD-06 FR-10; AR #4). It never judges concerns and never edits
a source file. The `assess-file-size` skill (03-02) calls it; make-plan and exec-plan call it
through the skill's procedure.

## Architecture

### Current Architecture
No size tooling exists. The nearest patterns are `scripts/codeops_plan.py` (argparse subcommands,
atomic writes) and `scripts/codeops_worktree_snapshot.py` (`snapshot_worktree`, `run_git`).

### Proposed Changes
One new module, standard library only, Python 3.8+. It imports `snapshot_worktree` from the sibling
`codeops_worktree_snapshot.py` (the script directory is `sys.path[0]` when run as a script) and
runs every git command as an argument list with `--` before paths (RD-06 Security; AR #14).

## Implementation Details

### Constants (AR #7, AR #19; RD-06 Technical Requirements)

| Name | Value |
|------|-------|
| `SOURCE_THRESHOLD` | 700 — a source file is a candidate when `lines > 700` |
| `TEST_THRESHOLD` | 300 — a test file is a candidate when `lines > 300` |
| `STRONG_LINE` | 1500 |
| `GROWTH_STEP` | 300 |
| `HISTORY_DAYS` | 90 |
| `GENERATED_SCAN_LINES` | 20 |
| `BINARY_SCAN_BYTES` | 8192 |
| `REASON_MAX` | 200 |
| `REGISTRY_PATH` | `codeops/file-size-decisions.md` (both layouts) |

Classification lists are exactly the AR-19 resolution note. Matching is case-sensitive on the
repository-relative POSIX path; extensions compare the final suffix (`a.test.ts` → `.ts`), and the
test-file rule is checked on the basename and on each directory segment.

### Path resolution (RD-06 Security; AR #14)

1. `--root` (default `.`) is resolved to the repository top level with
   `git rev-parse --show-toplevel`; outside a repository → error `not a git repository: <root>`.
2. The file argument is joined to the root when relative, then resolved with `os.path.realpath`.
3. The resolved path must lie inside the resolved root (`os.path.commonpath`), exist, and be a
   regular file. Otherwise → error `outside the repository: <arg>`, `not found: <arg>`, or
   `not a regular file: <arg>`.
4. The reported path is the resolved path relative to the root, with `/` separators.

### Classification order (AR #19)

The first matching rule wins; each yields `status: "excluded"` with the given `excluded` value:

| Order | Rule | `excluded` |
|-------|------|------------|
| 1 | Documentation or configuration extension, or an extensionless dotfile | `docs-config` |
| 2 | Lock file name or `*.lock` | `lock` |
| 3 | Data extension | `data` |
| 4 | A path segment `vendor`, `node_modules`, `dist`, or `fixtures` | `path-pattern` |
| 5 | `git check-ignore -q -- <path>` exits 0 | `ignored` |
| 6 | `git check-attr linguist-generated linguist-vendored -- <path>` reports `set` or `true` | `generated` / `vendored` |
| 7 | A NUL byte in the first 8,192 bytes | `binary` |
| 8 | `@generated` in the first 20 lines | `generated` |

A file that passes every rule is `kind: "test"` when the test-file rule matches, else `"source"`.

### Line count (AR #19)

Physical lines = the number of `\n` bytes, plus one when the file is non-empty and does not end with
`\n`. Counting is byte-based, so encoding never matters.

### Registry format (RD-06 FR-10; AR #5, AR #18)

Written exactly as:

```markdown
# File-size decisions

> Written only by the `assess-file-size` skill. One row per file; the newest verdict wins.
> **CodeOps Artifact Schema**: 1

| Path | Verdict | Reason | Lines | Date |
|------|---------|--------|-------|------|
| src/parser/expression.ts | keep-whole | One recursive-descent parser; every rule shares the token cursor | 912 | 2026-12-01 |
```

- Rows are sorted by path in code-point order (Python `sorted`); the file ends with one `\n`; an
  empty table keeps the header and separator lines.
- Parsing ignores the preamble and requires: the exact header line, the separator line, then only
  table rows up to the end of the file or a blank line. Each row has exactly 5 cells: a normalized
  repository-relative POSIX path without `..` segments; the verdict `keep-whole`; a reason that is one
  line, 1–200 characters, without `|`; `Lines` a non-negative integer; `Date` matching
  `YYYY-MM-DD`. A duplicate path, any other verdict, or any other line inside the table is
  malformed.
- A malformed registry → error `malformed registry at line <n>: <what>`; nothing is written, and
  `measure`/`changed` fail the same way (AR #18).
- A missing registry is empty. `record` creates it (and `codeops/`) only when `codeops/` already
  exists or `--create` is passed (AR #15).
- Writes go to a temporary file in the same directory followed by `os.replace` (atomic).

### Row status (RD-06 FR-11; AR #7)

For a measured file with a row: the row is **current** when
`lines < row.lines + 300` **and not** `row.lines < 1500 <= lines`. Otherwise the row is stale.

### Rename map (RD-06 FR-12; AR #17)

`rename_map(base)` returns `{old_path: new_path}` built from, in order, later entries overriding:

1. committed renames since the oldest row date — `git log -M --diff-filter=R --name-status
   --format= --since=<date> HEAD`, applied oldest first;
2. renames from `base` to the current worktree snapshot — `git diff -M --name-status -z <base>
   <snapshot_worktree()>`, where `base` is `HEAD` for `measure`/`record` and the phase baseline tree
   for `changed`.

Chains are followed (`a→b`, `b→c` ⇒ `a→c`). A rename git does not detect is a delete plus an add.

### Commands

All commands print one JSON object to stdout and exit 0; every error prints `ERROR: <message>` to
stderr and exits 1, writing nothing.

#### `measure --root <dir> <path>`

```json
{
  "path": "src/parser/expression.ts",
  "status": "assess",
  "kind": "source",
  "lines": 912,
  "threshold": 700,
  "strongerJustification": false,
  "excluded": null,
  "row": null,
  "renamedFrom": null,
  "history": {"last90Days": 4, "total": 31}
}
```

- `status` is one of `excluded`, `under-threshold`, `current`, `assess` (AR #4).
- `excluded` carries the classification value, and only then are `kind`, `lines`, `threshold`,
  `row`, and `history` `null`.
- `row` is the registry row that applies: the row for `path`, or the row for an old path that the
  rename map maps to `path` (then `renamedFrom` names it).
- `under-threshold` when `lines <= threshold`; `current` when a current row applies; else `assess`.
- `strongerJustification` is `lines >= 1500`.
- `history` is computed only for `assess` and `current`: `git log --follow --format=%H -- <path>`
  counted in total and with `--since=90.days.ago`. An untracked file has `0`/`0`.

#### `changed --root <dir> --baseline <tree>`

The baseline must be a full object id of an existing tree (as in
`codeops_worktree_snapshot.py:63-64`). The helper snapshots the worktree, diffs it against the
baseline with `-M --name-status -z`, and returns:

```json
{"baseline": "<tree>", "files": [ /* one measure object per added, modified, or renamed path */ ],
 "deleted": ["old/path.ts"], "renamed": [{"from": "a.ts", "to": "b.ts"}]}
```

`files` keeps every changed path, excluded ones included, sorted by path. Callers judge only
`status: "assess"`.

#### `record --root <dir> --path <path> --verdict keep-whole|split --reason <text> [--create]`

1. Validate the path (§Path resolution) and the reason (one line, 1–200 characters, no `|`); reject
   an excluded file and an under-threshold file with `nothing to record: <status>` (RD-06 AC-3).
2. Load the registry (fail closed), move rows for detected renames to their new paths (a row already
   at the new path wins), then prune rows whose path no longer exists.
3. `keep-whole`: replace or insert the row with the helper's own line count and today's local date.
   `split`: delete the row for the path if present (AR #5).
4. Write atomically and print `{"path", "verdict", "lines", "action": "inserted|replaced|deleted|none",
   "moved": [...], "pruned": [...]}`.

### Integration Points

- 03-02 runs `measure` first and `record` last; dispatched judges never run `record` (AR #11).
- 03-03 §exec-plan runs `changed` at phase end; §make-plan runs `measure` on touched existing files.

## Error Handling

| Error Case | Handling Strategy | AR Ref |
| ---------- | ----------------- | ------ |
| Path outside the root, missing, or a directory | `ERROR`, exit 1, no write | RD-06 Security; AR #14 |
| Not a git repository | `ERROR`, exit 1 | AR #4 |
| Malformed registry | `ERROR` naming the line; no write; measure also fails | AR #18 |
| Reason with `|`, a newline, empty, or over 200 characters | `ERROR`, no write | AR #14, AR #18 |
| `record` on an excluded or under-threshold file | `ERROR nothing to record: <status>` | AR #5, RD-06 AC-3 |
| `record` with no `codeops/` and no `--create` | `ERROR registry directory missing; rerun with --create after the user agrees` | AR #15 |
| Invalid baseline id or not a tree | `ERROR`, exit 1 | AR #4 |
| A git command fails | `ERROR` with git's first stderr line | AR #4 |

## Compatibility

Python 3.8: `from __future__ import annotations`; no `str.removeprefix`, `Path.is_relative_to`,
`zoneinfo`, or `match`. Paths are handled as POSIX strings from git; the resolved-path check uses
`os.path` so it works on any OS.

## Testing Requirements

- Spec: ST-1 … ST-33 in `scripts/codeops_file_size.spec.test.mjs`.
- Impl: boundary sweeps, chained renames, preamble regeneration, the 3.9+ API guard — see 07.
