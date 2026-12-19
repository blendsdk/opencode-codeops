# Registry and Scan: Project Registry

> **Document**: 03-01-registry-and-scan.md
> **Parent**: [Index](00-index.md)

## Overview

`bin/lib/project-registry.mjs` owns the registry file, the CodeOps-project rule, path identity,
the folder scan and single-project registration. `bin/index.mjs` exposes `register-projects`;
`plugin/index.ts` and top-level project-scope installs call `registerProject` (AR-11, AR-12, AR-23).

## Registry file (AR-2, AR-17)

Path: `join(home, ".codeops", "project-registry.json")`.

```json
{ "schema": 1, "projects": [ { "path": "/abs/real/root", "registeredAt": "<ISO>", "lastSeen": "<ISO>" } ] }
```

- `projects` sorted by `path`, unique by `path`.
- **Read** → `{ ok: true, registry }` for a valid file, `{ ok: true, registry: empty }` when the
  file does not exist, `{ ok: false, reason }` for invalid JSON, unknown `schema`, wrong shape, a
  symlinked `~/.codeops` or registry file, or a read error. A failed read is never followed by a
  write.
- **Write** (`updateRegistry(home, mutate)`): create `~/.codeops` with mode 0700 when absent; refuse
  symlinks; re-read the file immediately before writing; apply `mutate` (the caller's own
  additions/removals) to the fresh copy; write `project-registry.json.tmp-<pid>-<random>` with mode
  0600 in the same directory, then rename over the registry. Returns `{ ok, registry | reason }`.

## Project rule (AR-10, AR-15, AR-16)

- `projectRoot(dir)` → realpath (`realpathSync.native`) of `git rev-parse --show-toplevel` run in
  `dir` with `GIT_*` env stripped, or `undefined` (not Git, error).
- `isMainWorktree(root)` → `git rev-parse --git-dir` and `--git-common-dir` resolve to the same
  realpath.
- `isCodeOpsProject(root)` → main worktree and at least one of
  `.opencode/skills/.opencode-codeops.json`, `.opencode/agents/.opencode-codeops.json`,
  `codeops/codeops.json`, `codeops/.codeops.yml` exists as a regular file.
- `installedVersion(root)` → `version` from the skills marker, else the agents marker, else
  `undefined`; a project with a marker is *updatable*.
- `contains(folder, path)` → `path === folder` or `path` starts with `folder + sep` (both realpaths).
- `folderState(path)` → `"present"`, `"missing"` (`lstat` → `ENOENT`/`ENOTDIR`), or
  `"unreachable:<code>"` (AR-19).

## Scan (AR-4, AR-5, AR-18)

`scanFolders(folders, { depth = 4 })`:
- Each folder is realpathed; a non-existent folder is returned in `missingFolders`.
- Breadth-first walk to `depth` levels below the folder; directories only; never follow symlinks;
  skip `node_modules` and every name starting with `.`; keep descending below found projects.
- A directory is reported when it is its own Git top level and passes `isCodeOpsProject`.
- Unreadable directories are counted (`unreadable`) and skipped.
- Returns `{ projects: string[], missingFolders: string[], unreadable: number }`.

## `register-projects` command (AR-3..AR-5, AR-20, AR-21, AR-24)

`opencode-codeops register-projects [--scan-folder <FOLDER>]... [--depth <n>] [--dry-run]`

1. Validate: each `--scan-folder` needs a value; `--depth` is an integer 1–10; unknown options →
   usage error, exit 2.
2. Read the registry; a failed read → `error: cannot read <path>: <reason>`, exit 1, no write.
3. With scan folders: scan; a registered entry the scan did not find is removed (`removed <path>`)
   only when its folder is missing (anywhere, AR-8) or, under a scanned folder, when it is present
   but no longer a CodeOps project (AR-4); an entry the scan merely did not reach (deeper than
   `--depth`, hidden, unreadable) or an unreachable one (AR-19) is kept (review RV-001). Add every
   found project that is not registered (`added <path>`), refresh `lastSeen` of found ones. A scan
   folder that cannot be resolved for another reason than "missing" prints
   `note: folder unreachable: <folder> (<code>)`.
4. Without scan folders: print every entry (`<path>`), then remove missing ones (`removed <path>`).
5. Print `Registry: A added, K kept, R removed, T total`; when unreadable directories were skipped,
   print `note: N unreadable folders skipped`; for a missing scan folder print
   `note: folder not found: <folder>`.
6. `--dry-run`: print the same lines prefixed `[dry-run] ` and write nothing. Otherwise write via
   `updateRegistry` with exactly these additions/removals; a write failure → exit 1.

## Plugin registration (AR-6, AR-11)

In `setup`, after `repositoryRoot` is resolved: when it is defined, schedule
`setImmediate(() => { try { registerProject(repositoryRoot) } catch {} })`.
`registerProject(root, { home })`: return without writing when the registry read fails, the root
is already registered, or `isCodeOpsProject(root)` is false; otherwise add it through
`updateRegistry`. Errors are swallowed; nothing is printed.

## Top-level project install registration (AR-12)

`dispatch` calls `registerProject(projectRoot(cwd), { home: io.home })` after a successful
top-level project-scope `install`/`update` (not in `--dry-run`, not when
`CODEOPS_PROJECT_LOOP=off`). Failures are ignored.

## Error Handling

| Error Case | Handling Strategy | AR Ref |
| ---------- | ----------------- | ------ |
| Invalid/unknown/symlinked registry | read fails; command exits 1 (CLI) or does nothing (plugin); never overwritten | AR-17 |
| Registry write fails | `register-projects` exit 1; plugin silent | AR-17, AR-11 |
| Scan folder missing | note line; entries under it whose folders are missing are removed | AR-18, AR-8 |
| Unreadable directory during scan | counted, note line | AR-18 |
| Folder unreachable (`EACCES`, `EIO`) | entry kept | AR-19 |

## Testing Requirements

ST cases in [07-testing-strategy.md](07-testing-strategy.md) §Registry and scan, §Plugin.
