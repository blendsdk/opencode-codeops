# Project Registry Implementation Plan

> **Feature**: Register every CodeOps project on a machine and update them all from one `install`/`update`
> **Status**: Planning Complete
> **Created**: 2026-12-19 15:49
> **Implements**: T-19
> **CodeOps Artifact Schema**: 1

## Overview

Today `npx -y opencode-codeops@latest install|update` refreshes only the global scope or the
current project, so updating every project on a computer is manual and projects get missed (AR-1).
This plan adds a per-user registry at `~/.codeops/project-registry.json` (AR-2), filled by a new
`register-projects --scan-folder <FOLDER>` command (AR-3..AR-5) and by the plugin when a project
is opened (AR-6, AR-11).

After every top-level `install`/`update` — and during `upgrade` — CodeOps walks the registry,
drops projects whose folder is gone (AR-8, AR-19), asks once in a terminal (AR-7), updates the
project-scope installs that are behind (AR-13), prints a short summary (AR-20) and writes back
the cleaned registry. All post-update work is mechanical; no AI step is involved (AR-9, AR-22).

## Minimum-Sufficient Baseline

**Original goal:** One `install`/`update` keeps every CodeOps project on the machine up to date, so
no project is missed (AR-1).
**Smallest viable design:** Two new helper modules (`bin/lib/project-registry.mjs` for the file,
detection and scan; `bin/lib/project-loop.mjs` for the update loop), one new CLI command in
`bin/index.mjs`, a deferred best-effort registration call in `plugin/index.ts`, and a small
change in `bin/lib/upgrade.mjs`. Each project reuses the existing project-scope installer as a
child process (AR-12, AR-23).
**Excluded machinery:** a migration-step framework (AR-22), a lock file (AR-17), reading
OpenCode's database or manual add (AR-3), AI notices (AR-9), tracked-file checks (AR-15).
**Approved complexity:** None.

## Planning Coverage

> **Coverage**: 4/4 clusters · 12/12 categories · 26 candidates · 6 residual limits · Effort: inherited (no level active) · Independence: uniform-effort
> **Freshness**: Coverage as of 2026-12-19; artifacts 00-ambiguity-register.md (AR-1..AR-9), hunt packet

| Cluster | Area | Examined | Not examined / limit | Candidates | Notes / limit | Confidence |
|---------|------|----------|----------------------|------------|---------------|------------|
| C1 Product and scope | CLI surface, upgrade, plugin | bin/index.mjs, upgrade.mjs, opencode-plugin.mjs defaultRun, plugin/index.ts | scan/concurrency (C2/C3) | 6 | → AR-10, AR-11, AR-12, AR-14, AR-20, AR-21 | High |
| C2 Behavior and edges | loop, upgrade chain, installers, worktrees | index.mjs, upgrade.mjs, install-skills.mjs, opencode-install.mjs, tmp-hygiene.mjs, codeops-worktree | install-agents internals; Windows/macOS case folding | 9 | → AR-10, AR-12..AR-14, AR-16..AR-20 | High |
| C3 Technical and data | detection, keys, schema, typing | index.mjs, upgrade.mjs, opencode-install.mjs, tmp-hygiene.mjs, codeops_config.py precedent, tsconfig | scan edges and security (C2/C4) | 6 | → AR-10, AR-11, AR-12, AR-13, AR-16, AR-17, AR-23 | High |
| C4 Risk and stakeholders | security, performance, privacy, teams | install-skills guard, opencode-install.mjs, plugin setup, tmp-hygiene modes, codeops-worktree | OpenCode startup budget; Windows ACLs | 6 | → AR-11, AR-15..AR-18 | Med-High |

**Source note:** see `00-ambiguity-register.md` §Coverage Map.

## Document Index

| #   | Document                                       | Description                                 |
| --- | ---------------------------------------------- | ------------------------------------------- |
| AR  | [Ambiguity Register](00-ambiguity-register.md) | Zero-Ambiguity Gate decisions (audit trail) |
| 00  | [Index](00-index.md)                           | This document                               |
| 01  | [Requirements](01-requirements.md)             | Requirements and scope                      |
| 02  | [Current State](02-current-state.md)           | Current implementation analysis             |
| 03-01 | [Registry and Scan](03-01-registry-and-scan.md) | Registry file, detection, scan, plugin registration |
| 03-02 | [Update Loop](03-02-update-loop.md)          | Loop, install/update/upgrade/status integration |
| 07  | [Testing Strategy](07-testing-strategy.md)     | Spec test cases and verification            |
| 99  | [Execution Plan](99-execution-plan.md)         | Phases, tasks and checklist                 |

## Quick Reference

### Usage Examples

```text
$ npx -y opencode-codeops@latest register-projects --scan-folder ~/workdir --scan-folder ~/clients
added /home/me/workdir/shop
removed /home/me/workdir/old-site
Registry: 1 added, 11 kept, 1 removed, 12 total

$ npx -y opencode-codeops@latest update
...global install output...
Update 3 registered projects? [Y/n] y
updated /home/me/workdir/shop (5.0.0 → 5.1.0)
current /home/me/workdir/blog
skipped /home/me/clients/legacy (newer: 6.0.0)
Projects: 1 updated, 1 current, 1 skipped, 0 failed, 0 removed
```

### Key Decisions

| Decision | Outcome |
| -------- | ------- |
| What counts as a CodeOps project | Main worktree root with an installer marker or `codeops/` config (AR-10, AR-15) |
| Which projects get files | Project-scope installs whose marker is older; never downgrade (AR-13) |
| Confirmation | Ask in a terminal; `--all-projects` skips; otherwise list only (AR-7, AR-20) |
| Missing folder | Dropped immediately (AR-8, AR-19) |
| Registry safety | Versioned, fail closed, private modes, atomic re-read-merge-write (AR-17) |

## Specialist Agents

**None** — the plan adds new modules and changes `bin/index.mjs`, `bin/lib/upgrade.mjs` and
`plugin/index.ts`; it does not modify `scripts/install_agents.py`, `bin/install-*.mjs`,
`bin/lib/opencode-install.mjs`, `agent-templates/**`, `agents/*.md` or AGENTS.md managed blocks,
which are the triggers for `agent-pipeline-reviewer`. If execution must touch any of those, the
specialist becomes required for that phase.

_Detection evidence: AGENTS.md "Specialist agents" section; modification set in 02-current-state.md._

## Related Files

- New: `bin/lib/project-registry.mjs` (+ `.d.mts`), `bin/lib/project-loop.mjs`, `bin/project-registry.spec.test.mjs`, `bin/project-loop.spec.test.mjs`, `plugin/project-registration.spec.test.mjs`, `bin/project-registry.impl.test.mjs`, `bin/project-loop.impl.test.mjs`
- Changed: `bin/index.mjs`, `bin/lib/upgrade.mjs`, `plugin/index.ts`, `bin/index.spec.test.mjs` and `bin/upgrade.spec.test.mjs` (temporary `home` only), `README.md`, `CHANGELOG.md`
