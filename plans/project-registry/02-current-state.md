# Current State: Project Registry

> **Document**: 02-current-state.md
> **Parent**: [Index](00-index.md)

## Existing Implementation

### What Exists

- `bin/index.mjs` (252 lines): `dispatch(argv, io)` routes `install`/`update`/`upgrade`/`status`/
  `uninstall`/`help`; `resolveScope` (`:102-113`) treats any `.opencode/` or
  `codeops/.codeops.yml` as project scope; `runCombined` (`:121-173`) runs the skills and agents
  installers for one scope, then registers the plugin (global in OpenCode 2). `io` injects `cwd`,
  `home`, `run`, `version`.
- `bin/lib/upgrade.mjs` (148 lines): `npm install --global <spec>`, removes stale plugin entries,
  `npx -y <spec> install --global`, then `npx -y <spec> install --project --no-plugin` for the
  current folder only. Children run through `defaultRun` with piped stdio (no terminal).
- Installers write a marker `.opencode-codeops.json` with `version` into the target directory
  (`bin/lib/opencode-install.mjs:30`; `bin/install-skills.mjs:138-139,357`); they print through
  `console.log`; the skills installer refuses a symlinked target leaf (`:608`).
- `plugin/index.ts` (567 lines): `setup(ctx)` resolves `repositoryRoot` from
  `ctx.location.directory` via `resolveRepositoryRoot` (`bin/lib/tmp-hygiene.mjs:41-55`, strips
  `GIT_*`, realpaths); reads markers to warn on version skew (`:110-145`).
- No per-user registry exists; `~/.codeops` is unused.

### Relevant Files

| File | Purpose | Changes Needed |
| ---- | ------- | -------------- |
| `bin/lib/project-registry.mjs` (new) | registry file, detection, scan, registration | 03-01 |
| `bin/lib/project-registry.d.mts` (new) | typings for the plugin import | 03-01 |
| `bin/lib/project-loop.mjs` (new) | update loop | 03-02 |
| `bin/index.mjs` | CLI | `register-projects`, loop after install, `status` line, help (03-01 §CLI, 03-02) |
| `bin/lib/upgrade.mjs` | upgrade | ask + forward `--all-projects`, echo summary (03-02 §Upgrade) |
| `plugin/index.ts` | plugin | deferred registration (03-01 §Plugin) |
| `bin/index.spec.test.mjs`, `bin/upgrade.spec.test.mjs` | existing specs | temporary `home` for calls that can reach the registry — harness only (preflight PF-002) |
| `README.md`, `CHANGELOG.md` | docs | AR-26 |

## File-size verdicts

None — every touched existing file is under the size signal (`bin/index.mjs` 252,
`bin/lib/upgrade.mjs` 148, `plugin/index.ts` 567, `bin/index.spec.test.mjs` 232,
`bin/upgrade.spec.test.mjs` 210; measured 2026-12-19). New test files go in new files rather than
growing existing specs.

## Gaps Identified

### Gap 1: No list of projects
**Current:** each project is updated by hand. **Required:** a registry (R1–R4).

### Gap 2: Updates stop at the current folder
**Current:** `install`/`upgrade` touch one project. **Required:** the loop (R5, R6).

### Gap 3: No downgrade guard
**Current:** an older installer overwrites a newer project install. **Required:** AR-13.

## Dependencies

### Internal
- `resolveRepositoryRoot`-style Git resolution (`bin/lib/tmp-hygiene.mjs:27-55`), installer
  markers, `defaultRun` (`bin/lib/opencode-plugin.mjs`).

### External
- None (Node built-ins and `git`).

## Risks and Concerns

| Risk | Likelihood | Impact | Mitigation |
| ---- | ---------- | ------ | ---------- |
| Writing into the wrong folder | Low | High | AR-10, AR-15, AR-16 validation; never `--force`/`--link` |
| Registry lost or corrupted | Low | High | AR-17 fail-closed, atomic, re-read-merge |
| Plugin slows or breaks sessions | Low | High | AR-11 deferred, silent, write only when new |
| Old-version run downgrades projects | Med | Med | AR-13 never downgrades |
| Team repo with committed `.opencode/` gets a diff | Low | Low | Confirmation text names `.opencode/` (AR-15) |
