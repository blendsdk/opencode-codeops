# Config and Schema: setup-repo

> **Document**: 03-01-config-and-schema.md
> **Parent**: [Index](00-index.md)

## Overview

`scripts/codeops_config.py` owns the deterministic config work for RD-08: whole-file validation, a
safe span-preserving write of the `repo` section, a validated whole-config write for the other
writers, a preview, and the per-user consent file. It never talks to a provider and never judges
labels. `schemas/codeops-config.schema.json` is the single validity contract; the helper, the RD-07
adapter, and the Discovery toggle share one validator implementation (AR #2, #4, #30).

## Architecture

### Current architecture
`scripts/codeops_repo.py` has `load_config`/`validate_config`/`_validate_schema` (`:732-793`) and an
atomic-write precedent in `scripts/codeops_plan.py:367-395`. There is no `repo` schema, no config
writer, and no consent store.

### Proposed changes
One new module, standard library only, Python 3.8+. It imports `load_config` and `validate_config`
from the sibling `codeops_repo.py` (the script directory is `sys.path[0]`), exactly as
`scripts/codeops_file_size.py:27` imports `snapshot_worktree`. The schema gains the `repo` object;
the shared validator gains `pattern`, `maxLength`, and a documented keyword allowlist.

## Implementation details

### Schema (AR #4, #24, #50, #54)

`repo` is a closed object:

| Field | Type | Required | Constraint |
|-------|------|----------|------------|
| `enabled` | boolean | yes | — |
| `provider` | enum | yes | `github` or `azure` |
| `host` | string | no | one anchored hostname pattern: lowercase DNS labels (1–63, no leading/trailing `-`), at least one dot, no port, scheme, path, userinfo, or whitespace; `www.github.com` normalizes to `github.com` |
| `remote` | string | no | `^[^:/@\s]+\Z` — a remote name, never a URL |
| `labels` | object | yes | required `bug`, `gap`, `tech-debt`, `task`, `provenance`; each 1–50 characters; pairwise distinct (shared validator) |
| `priorityLabels` | object | no | all three `critical`, `major`, `minor` when present; each 1–50 characters |
| `pinDashboard` | boolean | no | — |

`additionalProperties: false` on `repo`, `labels`, and `priorityLabels`. The schema patterns use
`\Z`, not `$`, so a trailing newline never matches.

**Validator keywords.** `_validate_schema` supports exactly:
`type`, `const`, `enum`, `minimum`, `minLength`, `maxLength`, `pattern`, `required`, `properties`,
`additionalProperties`.
Metadata keywords are ignored at any depth: `$schema`, `$id`, `title`, `description`, `default`,
`$comment`.
Any other keyword is a validation error (`schema: unsupported keyword <name>`), so a schema edit
cannot silently outrun the validator. `pattern`: **no** `re.search(pattern, value)` match is an
error. The committed schema must validate under its own rules (a spec case).

**Semantic checks in `validate_config`** (shared by doctor, the helper, and the toggle):
- the five label values are pairwise distinct;
- a configured `remote`/`host` also passes the helper-level checks (defense in depth with the
  schema).

### Helper surface (AR #2, #33, #40)

All commands print one JSON object. Validation errors print `{"ok": false, "errors": [...]}` and
exit 1; usage errors exit 2; success exits 0.

| Command | Output | Notes |
|---------|--------|-------|
| `validate --root <dir>` | `{"ok", "present", "errors"}` | Validates `codeops/codeops.json`; the toggle and the scaffold use `write-config`, which validates its payload |
| `read --root <dir>` | `{"ok", "present", "config"}` | Missing: `present: false`; invalid: `ok: false` + errors; used by the re-run/preview to show current settings |
| `write-repo --root <dir> --payload <file> [--dry-run] [--create]` | `{"ok", "action": "created\|updated\|unchanged", "config", "errors"}` | Payload is exactly the complete `repo` object; a top-level key is rejected; span-preserving (AC-7) |
| `write-config --root <dir> --payload <file> [--dry-run] [--create]` | `{"ok", "action": "created\|updated\|unchanged", "config", "errors"}` | Payload is a **complete** config object; validates, reserializes (2-space + newline), writes atomically. Used by the scaffold, the migration layout correction, and the Discovery toggle |
| `consent get --root <dir> --host <h> --owner <o> --name <n>` | `{"ok", "value", "key"}` | Missing file/key → `false`; malformed → `ok: false` and never consent |
| `consent set --root <dir> … --value true\|false` | `{"ok", "value", "key"}` | `false` removes the key; the file is kept |

`--dry-run` returns the merged object and the action without writing; `--dry-run --create` is
allowed and creates nothing. An unchanged payload returns `unchanged` and writes nothing. `--create`
is required to create an absent `codeops/`; without it the command errors with `codeops/ is missing;
rerun with --create after the user agrees`. `--create` is create-only for the config file: an
existing target is refused. `write-config` validates an existing target before replacing it, so an
invalid file is never overwritten.

### Write contract (AR #13, #25, #48)

**`write-repo`** (AC-7, span-preserving):

1. Resolve `root` with `git rev-parse --show-toplevel`; refuse a non-repository.
2. Read `codeops/codeops.json` if present; validate the object **excluding** `repo`; only a
   non-`repo` error stops (AR #31, #52).
3. Merge the payload as the top-level `repo` value and validate the merged object, including the
   distinctness check.
4. Run the read-only containment/symlink/non-regular checks before any preview: `--dry-run` returns the merged config and action only when the real write would be allowed. With `--create`, an absent `codeops/` is allowed; the directory is created (mode `0o755`, never a symlink) after the user agrees and before the temp, except in `--dry-run`.
5. Compare the merged `repo` with the existing one using a **type-strict JSON comparison** (bool is
   not int); equal → `unchanged`, no write.
6. Scan the original bytes with a JSON tokenizer: track strings, escapes, and object/array depth;
   **decode each top-level key** before comparing it to `repo`; find that member’s value span;
   reject a duplicate top-level `repo`; if absent, insert the member before the closing brace with
   the file’s detected indentation. Bytes outside the span are copied unchanged.
7. Parse the merged text and validate it again; any failure writes nothing.
8. Containment: resolve `codeops/` and the file; both must be inside the root; neither may be a
   symlink; the target must be a regular file or absent; `codeops/` must be a directory. A failure
   is `ERROR: config path is not contained`.
9. Write with a unique temp in `codeops/`, `encoding="utf-8"`, `newline=""`, fsync, the original
   mode (or `0o644`), repeat the containment check, `os.replace`; a failure unlinks the temp.
10. Report `created`, `updated`, or `unchanged`.

**`write-config`** (scaffold/migration/toggle): read the complete payload, validate it, refuse
symlinks/non-regular targets, and write atomically with the same containment and mode rules. It
reserializes; AC-7 applies to `write-repo` only.

### Consent store (AR #7, #37, #38, #39)

- Base: `$CODEOPS_DATA_DIR` expanded and resolved, else `~/.local/share/opencode/codeops`; **not**
  `<base>/discovery`. Refuse a base inside `--root`.
- File: `<base>/repo/auto-create.json`; shape
  `{"version": 1, "autoCreate": {"<lowercased host>/<owner>/<name>": true}}`.
- Key: the issue repository from `detect` (`<host>/<repository>`, where `repository` is `owner/name`), never the push repository.
- `get`: missing file/key → `false`; malformed JSON, unreadable file, `version` not an integer equal
  to 1 (a boolean is rejected), a non-object `autoCreate`, or any value that is not a JSON boolean
  → `ok: false`, never consent.
- `set`: refuses a malformed file with `ERROR: consent file is malformed; move it aside and rerun`;
  read-modify-write under a unique temp, mode `0o600` on every write, fsync, `os.replace`; refuses
  symlinks; `false` removes the key and keeps the file.

### Errors

| Error case | Handling |
|------------|----------|
| Not a git repository | `ERROR`, exit 1, no write |
| Invalid config outside `repo` | Schema errors, exit 1, byte-identical file |
| Malformed `repo` | Repairable: the pre-check ignores it; the merged object must validate |
| Duplicate top-level `repo` (plain or escaped key) | `ERROR: duplicate "repo" key`, no write |
| Missing `codeops/` without `--create` | `ERROR`, exit 1 |
| Existing config with `--create` | `ERROR: codeops/codeops.json exists; --create only creates`, no write |
| Invalid existing config on `write-config` | Schema errors, exit 1, byte-identical file |
| Symlinked or non-regular `codeops/`/config | `ERROR: config path is not contained`, no write (also for `--dry-run`) |
| Consent base inside the root | `ERROR`, no write |
| Consent file malformed | `get` → `ok:false`; `set` refuses |
| Payload top-level key | `ERROR: payload must be the repo object` / `a complete config object` |
| Unknown schema keyword | Validation error naming it |

## Compatibility

Python 3.8: `from __future__ import annotations`; no `removeprefix`, `removesuffix`,
`is_relative_to`, `zoneinfo`, or `match` statements. Paths are handled as strings/POSIX paths; the
containment check uses `os.path`. UTF-8 with `newline=""`. The validator is imported, not
duplicated.

## Testing requirements

- Spec: ST-1 … ST-16 in `scripts/codeops_config.spec.test.mjs`.
- Impl: ST-17 (tokenizer/format/error edges, Python 3.8 guard) in
  `scripts/codeops_config.impl.test.mjs` — see 07.
