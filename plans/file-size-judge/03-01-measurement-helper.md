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
   `not a regular file: <arg>`. A `ValueError` from `commonpath` (different Windows drives) is
   reported as `outside the repository`, never as a traceback.
4. The reported path is the resolved path relative to the root, with `/` separators.
5. The Path cell written to the registry is **percent-encoded** (see §Registry format); the path in
   JSON output and in every error message is the real, decoded path. The `..`/absolute/empty
   checks run on the decoded path.

### Classification order (AR #19)

The first matching rule wins; each yields `status: "excluded"` with the given `excluded` value:

| Order | Rule | `excluded` |
|-------|------|------------|
| 1 | Documentation or configuration extension, or an extensionless dotfile | `docs-config` |
| 2 | Lock file name or `*.lock` | `lock` |
| 3 | Data extension | `data` |
| 4 | A path segment `vendor`, `node_modules`, `dist`, or `fixtures` | `path-pattern` |
| 5 | `git check-ignore -q -- <path>` exits 0 | `ignored` |
| 6 | `git check-attr -z linguist-generated linguist-vendored -- <path>` reports `set` or `true` | `generated` / `vendored` |
| 7 | A NUL byte in the first 8,192 bytes | `binary` |
| 8 | `@generated` in the first 20 lines | `generated` |

`git check-ignore` exit 1 is the normal **not ignored** result, not an error; only exit > 1, stderr,
or a spawn failure is a git error. `git check-attr` reports an unset attribute as `unspecified` (or
omits it); that is not an error either. Both commands take the raw pathname (not a `:(literal)`
magic prefix, which `check-ignore` rejects and `check-attr` treats as a filename). `-z` makes the
attribute output NUL-separated and safe for non-ASCII paths.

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

- Rows are sorted by the **decoded** path in code-point order (Python `sorted`); the file ends with
  one `\n`; an empty table keeps the header and separator lines.
- **Path cell encoding.** The cell is `urllib.parse.quote(path, safe="/._-~!$&'()*+,;=:@")`, so
  ordinary paths are unchanged and `%`, `|`, CR/LF, control characters, spaces, and non-ASCII
  bytes are percent-encoded (`src/a|b.ts` → `src/a%7Cb.ts`). Parsing applies `unquote` before the
  `..`/absolute/empty/path-segment checks. The encoding is documented here; the canonical two-line
  preamble stays unchanged (ST-16). The JSON output and the working tree always use the real path.
- Parsing ignores the preamble and requires: the exact header line, the separator line, then only
  table rows up to the end of the file or a blank line. Each row has exactly 5 cells: a decoded
  repository-relative POSIX path without `..` or absolute segments; the verdict `keep-whole`; a
  reason that is one line, 1–200 characters, without `|`; `Lines` a non-negative integer;
  `Date` matching `YYYY-MM-DD`. A duplicate path, any other verdict, or any other line inside the
  table is malformed.
- **Reason rule.** The reason must be one physical line. The helper trims leading/trailing
  whitespace and rejects `|`, CR, LF, U+2028, U+2029, and any other `Cc`/`Cf` character, matching
  AR #14's sanitized-write decision. Callers that carry user text (the decline path in 03-03)
  collapse it to one line, replace control characters with spaces, and fall back to a plain reason
  if it still contains `|`.
- A malformed registry → error `malformed registry at line <n>: <what>`; nothing is written, and
  `measure`/`changed` fail the same way (AR #18).
- A missing registry is empty. `record` creates it (and `codeops/`) only when a row actually
  changes **and** (`codeops/` already exists or `--create` is passed) (AR #15). A no-op record
  writes nothing and creates nothing.
- **Containment.** Before any write, resolve `root/codeops` and the registry file; both must lie
  inside the resolved root, the directory and the file must not be symlinks, and `codeops/` must
  be a directory. A symlinked directory or file → `ERROR: registry path is not contained:
  <path>`, no write. `--create` creates only an absent directory; it never follows a link.
- **Atomic write.** Create a unique temp with `tempfile.mkstemp` in the contained `codeops/`
  directory, write with `encoding="utf-8", newline=""`, flush and `os.fsync`, preserve the
  existing file's mode (or `0o644`), then `os.replace`. The unique name removes the predictable
  temp-file window; the containment re-check runs immediately before the replace.
- **Single writer.** `record` is a single-writer operation: the phase-end lead records verdicts
  sequentially (AR #11). Concurrent standalone/planning callers are last-write-wins; do not run
  two `record` calls against one worktree at the same time. A future concurrent mode needs a
  compare-before-replace or a lock, not just the atomic replace.

### Row status (RD-06 FR-11; AR #7)

For a measured file with a row: the row is **current** when
`lines < row.lines + 300` **and not** `row.lines < 1500 <= lines`. Otherwise the row is stale.

### Rename map (RD-06 FR-12; AR #17)

`rename_map(base)` returns `{old_path: new_path}` built from, in order, later entries overriding:

1. committed renames since the oldest row date — `git log -M --diff-filter=R --name-status -z
   --format= --since=<date> HEAD`, parsed as NUL-separated records and applied oldest first (the
   log output is newest first, so reverse it);
2. renames from `base` to the current worktree snapshot — `git diff -M --name-status -z <base>
   <snapshot_worktree()>`, where `base` is `HEAD` for `measure`/`record` and the phase baseline tree
   for `changed`.

Chains are followed (`a→b`, `b→c` ⇒ `a→c`). A rename git does not detect is a delete plus an add.
If HEAD is unborn, the rename map is empty and history is `0/0`; `changed` requires a baseline tree
and is unavailable until the first commit.

### Commands

All commands print one JSON object to stdout and exit 0. Validation errors print `ERROR: <message>`
to stderr and exit 1, writing nothing. Argparse usage errors (an unknown or missing argument) print
`usage:` and exit 2; `record --lines 10` is such a usage error (ST-29).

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
  rename map maps to `path` (then `renamedFrom` names it). The row's `path` is decoded.
- `under-threshold` when `lines <= threshold`; `current` when a current row applies; else `assess`.
- `strongerJustification` is `lines >= 1500`.
- `history` is computed only for `assess` and `current`: `git log --follow --format=%H --
  ":(literal)<path>"` counted in total and with `--since=90.days.ago`. The `:(literal)` prefix is
  essential: a framework route such as `pages/[id].tsx` is otherwise a glob pathspec. An untracked
  file, or a repository with an unborn HEAD, has `0`/`0`.

#### `changed --root <dir> --baseline <tree>`

The baseline must be a full object id of an existing tree (as in
`codeops_worktree_snapshot.py:63-64`). The helper snapshots the worktree, diffs it against the
baseline with `-M --name-status -z`, and returns:

```json
{"baseline": "<tree>", "files": [ /* one measure object per added, modified, or renamed path */ ],
 "deleted": ["old/path.ts"], "renamed": [{"from": "a.ts", "to": "b.ts"}],
 "skipped": [{"path": "vendor-link", "reason": "symlink"}]}
```

`files` keeps every changed regular file, excluded ones included, sorted by path. Callers judge only
`status: "assess"` (plus a file over a project maximum, see 03-02). A changed path that is a symlink
(even one that points inside the root), a submodule/gitlink, or a path that resolves outside the
root goes to `skipped` with the reason and does not abort the command; a direct `measure` on a
submodule/gitlink or an out-of-root path still errors. This keeps a normal dependency bump or a docs
symlink from blocking the phase and never judges a link under its target's path.

#### `record --root <dir> --path <path> --verdict keep-whole|split [--reason <text>] [--create]`

`--reason` is required for `keep-whole`; it is optional and unused for `split` (the row is deleted,
so there is nothing to store). The reason is validated as in §Registry format.

1. Validate the path (§Path resolution); reject `..`, absolute, and empty paths. For `keep-whole`,
   validate the reason (1–200 characters after trimming, no `|`); for `split`, a missing reason
   is valid. Reject an excluded file and an under-threshold file with
   `nothing to record: <status>` (RD-06 AC-3).
2. Load the registry (fail closed), move rows for detected renames to their new paths (a row already
   at the new path wins), then prune rows whose path is absent from the worktree **and** the index
   **and** `HEAD` (`git ls-files --error-unmatch -- ":(literal)<path>"` and
   `git cat-file -e HEAD:<path>` both fail). A
   file missing only from the worktree (sparse checkout or uncommitted deletion) keeps its row.
3. `keep-whole`: replace or insert the row with the helper's own line count and today's local date.
   `split`: delete the row for the path if present (AR #5).
4. If the action is `none`, write nothing and create nothing — including when `codeops/` is absent
   (this is the ST-20 no-op; it does not need `--create`). Otherwise write atomically per §Registry
   format and print `{"path", "verdict", "lines", "action": "inserted|replaced|deleted|none",
   "moved": [...], "pruned": [...]}`.

When `codeops/` is absent and no `--create` is passed on a `keep-whole` that must write, error with
`registry directory missing; rerun with --create after the user agrees` (AR #15).

### Integration Points

- 03-02 runs `measure` first and `record` last; dispatched judges never run `record` (AR #11).
- 03-03 §exec-plan runs `changed` at phase end; §make-plan runs `measure` on touched existing files.

## Error Handling

| Error Case | Handling Strategy | AR Ref |
| ---------- | ----------------- | ------ |
| Path outside the root, missing, or a directory | `ERROR`, exit 1, no write | RD-06 Security; AR #14 |
| `commonpath` `ValueError` (different Windows drives) | `ERROR: outside the repository: <arg>` | AR #14 |
| Not a git repository | `ERROR`, exit 1 | AR #4 |
| Malformed registry | `ERROR` naming the line; no write; measure also fails | AR #18 |
| Registry directory/file is a symlink or escapes the root | `ERROR: registry path is not contained`, no write | AR #14 |
| Reason with `|`, a newline/Unicode separator, control characters, empty, or over 200 after trimming | `ERROR`, no write | AR #14, AR #18 |
| `record` on an excluded or under-threshold file | `ERROR nothing to record: <status>` | AR #5, RD-06 AC-3 |
| `record` with no `codeops/` and no `--create` on a write | `ERROR registry directory missing; rerun with --create after the user agrees` | AR #15 |
| `record --verdict split` with no matching row | `action: "none"`, no write, no `codeops/` error | AR #5; ST-20 |
| Invalid baseline id or not a tree | `ERROR`, exit 1 | AR #4 |
| `git check-ignore` exit 1 | not ignored; not an error | AR #19 |
| A git command failure not explicitly handled (`check-ignore` exit 1, unborn HEAD) | `ERROR` with git's first stderr line | AR #4 |
| Unknown or missing argument | argparse `usage:` and exit 2 | 03-01 §Commands |

## Compatibility

Python 3.8: `from __future__ import annotations`; no `str.removeprefix`, `Path.is_relative_to`,
`zoneinfo`, or `match`. Paths are handled as POSIX strings from git; the resolved-path check uses
`os.path` so it works on any OS. The registry is read and written with `encoding="utf-8",
newline=""` so the canonical `\n` bytes and non-ASCII paths are stable on Windows as well. The
Python 3.8+ `urllib.parse.quote`/`unquote` pair does the Path-cell encoding.

## Testing Requirements

- Spec: ST-1 … ST-33 and ST-63 … ST-66 in `scripts/codeops_file_size.spec.test.mjs`.
- Impl: boundary sweeps, chained renames, preamble regeneration, the 3.9+ API guard, a sparse
  checkout row, a symlinked `codeops/`, a CRLF registry, and a cross-drive `commonpath` — see 07.
