# Testing Strategy: Project Registry

> **Document**: 07-testing-strategy.md
> **Parent**: [Index](00-index.md)

## Testing Overview

Real throwaway folders and Git repositories under the OS temp directory, a temporary home passed
as `io.home` / `home`, and real child installs for the loop. Existing harness patterns only
(`bin/index.spec.test.mjs`, `bin/upgrade.spec.test.mjs`, `plugin/repository-effort.spec.test.mjs`);
no new harness. Coverage follows the project defaults.

**Home isolation rule:** every test that can reach registration, the loop or `upgrade` passes a
temporary `home` (CLI/upgrade) or sets `HOME` (plugin). This includes the existing install/update
calls in `bin/index.spec.test.mjs` and the calls in `bin/upgrade.spec.test.mjs`, which gain a
`home: tempDir(...)` argument — a harness change only, no expectation changes. No test may read or
write the real `~/.codeops`.

Fixture vocabulary (used below): **repo(path)** = `git init` at path; **installed(path, v)** = repo
plus `.opencode/skills/.opencode-codeops.json` `{"version": v, ...}` and an agents marker;
**configured(path)** = repo plus `codeops/codeops.json` `{}`; **plain(path)** = repo plus an empty
`.opencode/` only; **linked(path)** = `git worktree add` of a repo.

## Test Slices & Groups

| Slice | Tier | Test Files | Sources | Depends On | Gate |
| ----- | ---- | ---------- | ------- | ---------- | ---- |
| bin.runtime | task | `bin/project-registry.spec.test.mjs`, `bin/project-loop.spec.test.mjs`, `bin/project-registry.impl.test.mjs`, `bin/project-loop.impl.test.mjs` | `bin/**` | — | task |
| plugin.runtime | task | `plugin/project-registration.spec.test.mjs` | `plugin/**` | bin.runtime | task |

**Declared spec files:** phase 1 — `bin/project-registry.spec.test.mjs`,
`plugin/project-registration.spec.test.mjs`; phase 2 — `bin/project-loop.spec.test.mjs`.

## 🚨 Specification Test Cases

### Registry and scan (`bin/project-registry.spec.test.mjs`)

| # | Input / Scenario | Expected Output / Behavior | Source |
|---|------------------|----------------------------|--------|
| ST-1 | `<scan>/a` installed(5.0.0), `<scan>/b` configured, `<scan>/c` plain, `<scan>/d` not Git with `codeops/codeops.json`, `<scan>/node_modules/e` installed, `<scan>/.hidden/f` installed; `register-projects --scan-folder <scan>` | exit 0; registry paths exactly `[real(a), real(b)]`; stdout has `added <a>`, `added <b>`, `Registry: 2 added, 0 kept, 0 removed, 2 total` | AR-10, AR-18, AR-20 |
| ST-2 | `<scan>/a` installed + linked worktree `<scan>/a-wt`; scan | exit 0; `real(a)` registered; `a-wt` not registered | AR-15 |
| ST-3 | `<scan>/l1/l2/l3/l4/p` installed (depth 5); scan default, then `--depth 5` | first: not registered; second: registered | AR-18 |
| ST-4 | `<scan>/a` installed and symlink `<scan>/link → <other>` where `<other>/p` installed; scan `<scan>` | exit 0; `real(a)` registered; `<other>/p` not registered (symlink not followed) | AR-18 |
| ST-5 | registry has `<x>/keep` (exists, outside scan) and `<scan>/gone` (deleted) and `<scan>/now-plain` (configured file removed since); scan `<scan>` | `keep` kept; `gone`, `now-plain` removed; lines `removed <gone>`, `removed <now-plain>` | AR-4, AR-8 |
| ST-6 | two folders `<s1>/a`, `<s2>/b` installed; `--scan-folder <s1> --scan-folder <s2>` | both registered | AR-5 |
| ST-7 | scan through a symlinked scan folder `<alias> → <scan>` where `<scan>/a` installed; then scan `<scan>` | one entry `real(a)`; second run `Registry: 0 added, 1 kept, 0 removed, 1 total` | AR-16 |
| ST-8 | registry has a missing entry and an existing one; `register-projects` (no flags) | lists both paths, `removed <missing>`, registry keeps only the existing one | AR-20, AR-8 |
| ST-9 | `register-projects --scan-folder <scan> --dry-run` with one new project | output lines prefixed `[dry-run] `; registry file not created | AR-21 |
| ST-10 | registry file content `{not json`; `register-projects --scan-folder <scan>` | exit 1; stderr/stdout names the registry; file bytes unchanged | AR-17 |
| ST-11 | registry `{"schema": 2, "projects": []}` | exit 1; file unchanged | AR-17 |
| ST-12 | first write into an empty home | `~/.codeops` mode 0700, registry mode 0600 (POSIX only; skipped on win32) | AR-17 |
| ST-13 | `~/.codeops/project-registry.json` is a symlink to another file | exit 1; target file unchanged | AR-17 |
| ST-14 | `--scan-folder` without value; `--depth 0`; `--depth 11`; unknown `--foo` | exit 2 each | AR-20 |
| ST-15 | scan folder `<scan>/missing-dir` that does not exist while the registry has `<scan>/missing-dir/p` | `note: folder not found: <…>`; `removed <…/p>`; exit 0 | AR-18, AR-8 |
| ST-16 | `updateRegistry(home, add P)` where the file gains entry Q between the caller's read and the write (inject by writing Q before calling) | final registry contains both P and Q | AR-17 |
| ST-39 | registry lists `<scan>/l1/l2/l3/l4/p` (installed, deeper than the default depth); `register-projects --scan-folder <scan>` | the entry is kept; no `removed` line | AR-4, AR-19 (review RV-001) |
| ST-17 | top-level `dispatch(["install", "--project", "--no-plugin"], { cwd: installed-able repo with codeops/codeops.json, home })` | after exit 0 the repo root is registered | AR-12 |

### Plugin (`plugin/project-registration.spec.test.mjs`)

| # | Input / Scenario | Expected Output / Behavior | Source |
|---|------------------|----------------------------|--------|
| ST-18 | plugin setup with `ctx.location.directory = <repo>/src`, `<repo>` configured, `HOME` = temp home | after one `setImmediate` turn the registry lists `real(<repo>)` | AR-11 |
| ST-19 | setup in a plain repo, and in a non-Git folder | registry not created | AR-11, AR-10 |
| ST-20 | registry already lists the repo | file bytes and mtime unchanged after setup | AR-11 |
| ST-21 | registry is invalid JSON | setup resolves without throwing; file unchanged; nothing printed by registration | AR-11, AR-17 |

### Update loop (`bin/project-loop.spec.test.mjs`)

Common: `dispatch(["install", "--global", "--no-plugin", …], { cwd: <outside dir>, home })`, where
V is the running package version (`package.json`); registered projects are installed("0.0.1")
("older"), installed(V) ("current"), installed("99.0.0") ("newer"), configured, and a deleted
folder ("missing").

| # | Input / Scenario | Expected Output / Behavior | Source |
|---|------------------|----------------------------|--------|
| ST-22 | registry: older, current(V), newer, configured, missing; `--all-projects` | lines `updated <older> (0.0.1 → V)`, `current <current>`, `skipped <newer> (newer: 99.0.0)`, `current <configured> (global scope)`, `removed <missing> (missing)`; `Projects: 1 updated, 2 current, 1 skipped, 0 failed, 1 removed`; older's marker now V; newer's marker still 99.0.0; registry no longer lists missing; exit 0 | AR-13, AR-20, AR-8 |
| ST-23 | same registry, no flag, `io.interactive = false` | `behind <older> (0.0.1 → V)`, `Projects: 1 need an update — re-run with --all-projects`; older's marker unchanged; missing still removed from the registry | AR-7, AR-20 |
| ST-24 | `io.interactive = true`, `io.ask` returns `""` | older updated | AR-7 |
| ST-25 | `io.interactive = true`, `io.ask` returns `"n"` | `skipped <older> (declined)`; marker unchanged; the question text contains `.opencode/` | AR-7, AR-15 |
| ST-26 | `--all-projects --dry-run` | `[dry-run] would update <older> …`; no marker or registry change | AR-21 |
| ST-27 | older project whose `.opencode/skills` is a symlink to another folder | `skipped <p> (…symlink…)`; the link target untouched | AR-16 |
| ST-28 | `io.installProject` returns `{status: 3, output: "a\nb"}` for one of two older projects | `failed <p> (exit 3)` with indented tail, the other `updated`; exit 1 | AR-20 |
| ST-29 | registry invalid JSON | `warning: cannot read …`; primary install exit 0; file unchanged | AR-17 |
| ST-30 | no registry file | `Projects: none registered — run npx opencode-codeops register-projects --scan-folder <folder>` | AR-20 |
| ST-31 | env `CODEOPS_PROJECT_LOOP=off` | no `Projects:` line; no registry read or write | AR-12 |
| ST-32 | older project whose `.opencode/skills/<skill>` entry is a symlink | `skipped <p> (link install)` | AR-13 |
| ST-33 | `dispatch(["status", "--global"], { home })` with 2 entries | output contains `projects: 2 registered (` | AR-21 |
| ST-34 | `uninstall --global` with a registry | registry bytes unchanged | AR-21 |

### Upgrade (`bin/project-loop.spec.test.mjs`, fake `run` like `bin/upgrade.spec.test.mjs`)

| # | Input / Scenario | Expected Output / Behavior | Source |
|---|------------------|----------------------------|--------|
| ST-35 | `upgrade({ allProjects: true, run })` | the global child args end with `--all-projects`; of the child stdout lines `updated x (a → b)`, `Projects: …` and `skipped (not managed by opencode-codeops): y`, the first two are echoed and the third is not | AR-14 |
| ST-36 | `dispatch(["upgrade"], { run, home (2 entries), interactive: true, ask })`, `ask` → `"y"`; then `ask` → `"n"` | yes: the global child gets `--all-projects`; no: it does not | AR-14 |
| ST-37 | `dispatch(["upgrade", "--no-project"], { run, home (2 entries), interactive: true, ask })` | global child invoked with `env.CODEOPS_PROJECT_LOOP === "off"`; `ask` never called | AR-21 |
| ST-38 | `dispatch(["upgrade"], { run, home, interactive: true, ask })` with an empty, then an unreadable registry | `ask` never called; no `--all-projects` | AR-14 |

> Spec tests quote behavior in plain language; they never cite ST/AR ids or plan paths.

## Test Categories

### Specification Tests

| Test File | ST Cases Covered | Component |
| --------- | ---------------- | --------- |
| `bin/project-registry.spec.test.mjs` | ST-1 … ST-17 | registry, scan, register-projects, install registration |
| `plugin/project-registration.spec.test.mjs` | ST-18 … ST-21 | plugin |
| `bin/project-loop.spec.test.mjs` | ST-22 … ST-38 | loop, status, uninstall, upgrade |

All are new files, so cases are red before implementation (the modules do not exist; tests import
them as namespaces so a missing export fails only its own cases). Guard cases that assert absence
or unchanged behavior and may pass before implementation: ST-19, ST-20, ST-21 (phase 1) and ST-34
(phase 2).

### Implementation Tests

`bin/project-loop.impl.test.mjs` (loop rows):

| Description | Priority |
| ----------- | -------- |
| version ordering (pre-release before release, numeric not lexical: 5.10.0 > 5.9.0) | High |
| failure tail keeps only the last 20 lines | Med |

`bin/project-registry.impl.test.mjs` (registry/scan rows):

| Description | Priority |
| ----------- | -------- |
| `contains` boundary (`/a/foo` does not contain `/a/foobar`) | High |
| `folderState` maps ENOENT/ENOTDIR to missing and EACCES to unreachable | Med |
| temp file is removed when the rename fails | Med |
| unreadable directory counted during a scan (POSIX, non-root) | Med |

## Test Data

- Fixtures: temporary homes and Git repositories created per test and removed afterwards.
- Mocks: fake `run` for `upgrade` (existing pattern); injected `ask`/`interactive`/`installProject`
  only where a terminal or a failure cannot be produced for real.

## Verification Checklist
- [ ] ST cases written before implementation and verified red
- [ ] ST cases green after implementation
- [ ] Impl tests written
- [ ] `npm run verify` green
