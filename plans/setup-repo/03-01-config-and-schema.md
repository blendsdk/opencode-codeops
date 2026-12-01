# Config and Schema: setup-repo

> **Document**: 03-01-config-and-schema.md
> **Parent**: [Index](00-index.md)

## Overview

`scripts/codeops_config.py` owns the deterministic config work for RD-08: whole-file validation, a
safe span-preserving write of the `repo` section, a preview, and the per-user consent file. It never
talks to a provider and never judges labels. `schemas/codeops-config.schema.json` is the single
validity contract; the helper and the RD-07 adapter share one validator implementation (AR #2, #4,
#30).

## Architecture

### Current Architecture
`scripts/codeops_repo.py` has `load_config`/`validate_config`/`_validate_schema` (`:732-793`) and an
atomic-write precedent in `scripts/codeops_plan.py:367-395`. There is no `repo` schema, no config
writer, and no consent store.

### Proposed Changes
One new module, standard library only, Python 3.8+. It imports `load_config` and `validate_config`
from the sibling `codeops_repo.py` (the script directory is `sys.path[0]`), exactly as
`scripts/codeops_file_size.py:27` imports `snapshot_worktree`. The schema gains the `repo` object;
the shared validator gains `pattern`, `maxLength`, and unknown-key rejection.

## Implementation Details

### Schema (AR #4, #24, #50, #54)

`repo` is a closed object:

| Field | Type | Required | Constraint |
|-------|------|----------|------------|
| `enabled` | boolean | yes | — |
| `provider` | enum | yes | `github` or `azure` |
| `host` | string | no | bare hostname: optional `:port`, no scheme, path, userinfo, whitespace, or leading `-` |
| `remote` | string | no | `^[^:/@\s]+$` — a remote name, never a URL |
| `labels` | object | yes | required `bug`, `gap`, `tech-debt`, `task`, `provenance`; each 1–50 characters |
| `priorityLabels` | object | no | `critical`, `major`, `minor`; each 1–50 characters when present |
| `pinDashboard` | boolean | no | — |

`additionalProperties: false` on `repo`, `labels`, and `priorityLabels`. The helper additionally
rejects a `repo` with non-distinct label values (AR #54) and a `remote`/`host` that fails the
pattern (the schema carries the same pattern).

**Validator keywords.** `_validate_schema` gains:
- `pattern`: `re.search(value, pattern)` is a failure (documented; a full-match pattern starts with
  `^` and ends with `$`);
- `maxLength`;
- unknown-keyword rejection: a schema keyword outside the supported set is a validation error
  (`schema: unsupported keyword <name>`), so a schema edit cannot silently outrun the validator.

### Helper surface (AR #2, #33, #40)

All commands print one JSON object. Validation errors print `{"ok": false, "errors": [...]}` and
exit 1; usage errors exit 2; success exits 0.

| Command | Output | Notes |
|---------|--------|-------|
| `validate --root <dir> [--config <file>]` | `{"ok", "present", "errors"}` | `--config` validates any file (used by the Node toggle); `--root` validates `codeops/codeops.json` |
| `read --root <dir>` | `{"ok", "present", "config"}` | Missing file: `present: false`, `config: null`; invalid: `ok: false` + errors |
| `write-repo --root <dir> --payload <file> [--dry-run] [--create]` | `{"ok", "action": "created\|updated\|unchanged", "config", "errors"}` | Payload is exactly the complete `repo` object; a top-level key is rejected |
| `consent get --host <h> --owner <o> --name <n>` | `{"ok", "value", "key"}` | Missing file/key is `false`; a malformed file is `ok: false` |
| `consent set … --value true\|false` | `{"ok", "value", "key"}` | `false` removes the key; the file is kept |

`write-repo --dry-run` returns the merged object and the action without writing. A merged `repo`
value equal to the existing one returns `unchanged` and writes nothing (AR #56). `--create` is
required to create an absent `codeops/`; without it the command errors with `codeops/ is missing;
rerun with --create after the user agrees`.

### Write contract (AR #13, #25, #48)

1. Resolve `root` with `git rev-parse --show-toplevel`; refuse a directory that is not a repository.
2. Read `codeops/codeops.json` if present; validate the object **excluding** `repo`; a non-`repo`
   error stops with the errors and writes nothing (AR #31, #52). A missing file uses the minimal
   template: `schema: 1`, `mode: "strict"`, `artifacts` from the layout convention, plus `repo`.
3. Merge the payload as the top-level `repo` value and validate the full object.
4. `--dry-run` returns the merged config and action.
5. Otherwise scan the original bytes with a JSON tokenizer: track strings, escapes, and object/array
   depth; find the top-level `repo` member’s value span; reject a duplicate top-level `repo`; if the
   member is absent, insert it before the closing brace with the file’s detected indentation. Bytes
   outside the span are copied unchanged (AC-7).
6. Parse the merged text and validate it again; any failure writes nothing.
7. Containment: resolve `codeops/` and the file; both must be inside the root; neither may be a
   symlink; `codeops/` must be a directory. A failure is `ERROR: registry path is not contained`.
8. Write with a unique temp in `codeops/`, `encoding="utf-8"`, `newline=""`, fsync, the original mode
   (or `0o644`), repeat the containment check, `os.replace`; a failure unlinks the temp.
9. Report `created`, `updated`, or `unchanged`.

### Consent store (AR #7, #37, #38, #39)

- Base: `$CODEOPS_DATA_DIR` expanded and resolved, else `~/.local/share/opencode/codeops`; **not**
  `<base>/discovery`.
- File: `<base>/repo/auto-create.json`; refuse a base that resolves inside the project root.
- Shape: `{"version": 1, "autoCreate": {"<lowercased host>/<owner>/<name>": true}}`.
- Key: the issue repository from `detect` (host + `issueRepository`), never the push repository.
- `get`: missing file/key → `false`; malformed JSON, unreadable file, `version != 1`, or a
  non-object `autoCreate` → `ok: false`, never consent.
- `set`: read-modify-write under a unique temp, mode `0o600` on every write, fsync, `os.replace`;
  refuses symlinks; `false` removes the key and keeps the file.

### Error handling

| Error Case | Handling |
|------------|----------|
| Not a git repository | `ERROR`, exit 1, no write |
| Invalid config outside `repo` | Schema errors, exit 1, byte-identical file |
| Malformed `repo` | Repairable: the pre-check ignores it; the merged object must validate |
| Duplicate top-level `repo` | `ERROR: duplicate "repo" key`, no write |
| Missing `codeops/` without `--create` | `ERROR`, exit 1 |
| Symlinked `codeops/` or config | `ERROR`, no write |
| Consent base inside the root | `ERROR`, no write |
| Payload has a top-level key | `ERROR: payload must be the repo object`, no write |

## Compatibility

Python 3.8: `from __future__ import annotations`; no `removeprefix`, `removesuffix`,
`is_relative_to`, `zoneinfo`, or `match` statements. Every path is handled as a string/POSIX path;
the registry-style containment check uses `os.path`. The helper reads and writes UTF-8 with
`newline=""`. The schema validator is imported, not duplicated.

## Testing Requirements

- Spec: ST-1 … ST-16 in `scripts/codeops_config.spec.test.mjs` (schema, validate, read, write,
  preview, unchanged, duplicate key, containment, consent).
- Impl: tokenizer edge cases, 4-space formatting, corruption, mode, race-free temp cleanup — see 07.
