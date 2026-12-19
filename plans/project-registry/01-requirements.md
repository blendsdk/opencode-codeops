# Requirements: Project Registry

> **Document**: 01-requirements.md
> **Parent**: [Index](00-index.md)

## Feature Overview

CodeOps keeps a per-user list of the CodeOps projects on the machine and uses it so that one
`install`/`update` (or `upgrade`) updates every project that is behind (AR-1).

## Functional Requirements

### Must Have

- [ ] **R1 Registry** — `~/.codeops/project-registry.json`, versioned, private, written atomically
  with re-read-merge semantics; a corrupt or unknown file is never overwritten (AR-2, AR-17).
- [ ] **R2 Detection** — one rule decides what is a CodeOps project and what is updatable (AR-10,
  AR-15, AR-16).
- [ ] **R3 `register-projects`** — `--scan-folder <FOLDER>` (repeatable), `--depth <n>`,
  `--dry-run`; adds/keeps projects under the scanned folders, removes entries under them that are
  gone or no longer CodeOps projects, keeps entries elsewhere; without `--scan-folder` lists and
  prunes missing entries (AR-3..AR-5, AR-8, AR-18..AR-20).
- [ ] **R4 Plugin registration** — opening a CodeOps project registers its root, silently and
  without slowing setup (AR-6, AR-11); a top-level project-scope `install` registers too (AR-12).
- [ ] **R5 Update loop** — after a successful top-level `install`/`update`: drop missing folders,
  ask once in a terminal (`--all-projects` skips; otherwise list only), update project-scope
  installs that are behind, never downgrade, print the summary, write back the registry (AR-7,
  AR-8, AR-12, AR-13, AR-19, AR-20).
- [ ] **R6 Upgrade** — `upgrade` asks in its own terminal and passes the answer to the new
  version's global install; `--no-project` skips the loop (AR-14, AR-21).
- [ ] **R7 Interactions** — `--dry-run` writes nothing; `status` reports the registry count;
  `uninstall` leaves the registry alone (AR-21).
- [ ] **R8 Docs** — README and CHANGELOG `## Unreleased` describe the feature (AR-26).

### Won't Have (Out of Scope)

- Migration-step framework (AR-22); AI follow-up steps or notices (AR-9).
- Reading OpenCode's database; manual `add` (AR-3).
- Lock files (AR-17); tracked-file or dirty-tree checks (AR-15).
- Updating global-scope projects' files (they have none to update, AR-10).
- A release (AR-26).

## Technical Requirements

### Performance
- Plugin registration is deferred off the setup path and writes only for new projects (AR-11).
- Scan depth defaults to 4, skips `node_modules` and hidden directories (AR-18).

### Compatibility
- Node 24 (CI); POSIX and Windows paths via `realpathSync.native` (AR-16).
- Older CodeOps versions ignore the registry; an `upgrade` started from one still installs the new
  version, and the next `update` runs the loop (AR-14).

### Security
- Writes only into validated, non-symlinked `.opencode/` of main worktree roots; never `--force`
  or `--link` (AR-12, AR-16).
- Registry directory 0700, file 0600; symlinked registry paths refused (AR-17).

## Scope Decisions

| Decision | Chosen | AR Ref |
| -------- | ------ | ------ |
| Seeding | `register-projects --scan-folder` only | AR-3 |
| Re-scan | keep entries outside scanned folders | AR-4 |
| Confirmation | ask in terminal, `--all-projects` | AR-7 |
| Missing folder | drop immediately | AR-8 |
| No AI steps | mechanical only | AR-9 |
| No migration framework | add when first needed | AR-22 |

## Acceptance Criteria

1. [ ] Scanning two folders registers every CodeOps project under them and nothing else; a re-scan
   removes deleted projects under the scanned folders only.
2. [ ] `update --all-projects` updates every behind project-scope install, reports current, newer,
   missing and failed projects, and exits 1 if any project failed.
3. [ ] Opening a CodeOps project in OpenCode registers it; opening a non-CodeOps folder does not.
4. [ ] `upgrade` updates registered projects after one confirmation.
5. [ ] `npm run verify` passes; README and CHANGELOG are updated.
