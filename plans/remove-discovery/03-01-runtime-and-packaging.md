# Runtime, Config, and Packaging Removal

> **Document**: 03-01-runtime-and-packaging.md
> **Parent**: [Index](00-index.md)
> **Implements**: RD-12 FR-1, FR-2, FR-4 (schema — Phase 2), FR-5, FR-6 (map group), FR-8

## Overview

Delete the page, the runtime modules, and the Discovery-only runtime/UI tests; unwire the plugin;
close the config schema over the removed key; and shrink the manifest. Nothing is added to the
runtime. User data on disk is never touched (AR-130).

## Plugin entry (`plugin/index.ts`)

Remove, together, every Discovery reference:

| Location | Removed |
|----------|---------|
| Imports | `createDiscoveryController`, `registerDiscoveryTools` (`../bin/lib/discovery-tools.mjs`) and `resolveDataDir` (`../bin/lib/discovery-store.mjs`) |
| Setup head | The `discovery` handle, its comment, and `currentDiscovery()` |
| `session.deleted` | `await currentDiscovery()?.onSessionDeleted(...)` |
| Setup body | The whole `// Discovery: opt-in browser-based question rounds` block, including the session `context` hook it installs |
| Cleanup | `await discovery?.dispose()`; the comment becomes "Plugin cleanup: stop listening for events." |

`packageVersion`, `PACKAGE_ROOT`, and `join` stay (other users). The plugin registers the same tools
as before minus the three Discovery tools; no listener is opened. The module deletion, this
unwiring, and the removal of every caller of the deleted build (`build:discovery`, `prepack`, the
`discovery-ui` typecheck project, the `discovery.ui` map group) are one task and one commit, so
neither the static imports nor the build callers ever dangle (AR-3).

## Config schema (Phase 2, task 2.2.1)

The schema change runs in Phase 2, in the same task that deletes the toggle script (which writes
the key through the config helper) and drops the key from the scaffold payload, so no surviving
test or shipped instruction writes a key the schema rejects (AR-5).

Delete the `discovery` property from `schemas/codeops-config.schema.json`. The root object stays
closed (`additionalProperties: false`), so `_validate_schema` returns
`/discovery: unknown property` for an old config (AR-129, AR-4). No validator code, shim, hint, or
migration is added. The `validate_config` docstring in `scripts/codeops_repo.py` drops "and the
Discovery toggle" (comment only, AR-23).

## Packaging

| Item | Change |
|------|--------|
| `scripts.build:discovery` | Removed |
| `scripts.prepack` | Removed (it only built the page; `plugin/tui.js` is committed) |
| `scripts.typecheck` | `tsc --noEmit` |
| `files` | Remove `discovery-ui/dist/` and `!discovery-ui/src/` |
| `devDependencies` | Remove `@fluentui/react-components`, `@fluentui/react-icons`, `@griffel/react`, `@types/react`, `@types/react-dom`, `esbuild`, `react`, `react-dom`; keep `@opentui/*`, `solid-js`, `@types/node`, `typescript` |
| `package-lock.json` | Task 1.2.1: updated by `npm uninstall` of exactly the eight packages; `npm ci --ignore-scripts` and `npm pack --dry-run --ignore-scripts` then succeed; never hand-edited (AR-10) |
| `.gitignore` | Remove the Discovery UI build-output comment and entry |

The version field is not touched (owned by `scripts/release.mjs`).

## Deleted files

`discovery-ui/` (entire tree), `bin/lib/discovery-{rules,server,store,tools}.{mjs,d.mts}`,
`scripts/build-discovery-ui.mjs`, `bin/discovery-*.test.mjs`, `plugin/discovery-plugin.*.test.mjs`,
`scripts/discovery-ui.*.test.mjs`, `scripts/discovery-ui-redesign-*.test.mjs`, and
`codeops/test-map/discovery-ui.json`. After `git rm`, the ignored `discovery-ui/dist/` build output
is removed from disk too, so no `discovery-ui/` path remains and `git status --porcelain` stays
clean (AR-14). `scripts/discovery-toggle.mjs`, its test, `scripts/discovery-content.spec.test.mjs`,
and `_shared/discovery.md` go in Phase 2 with the schema and the skills that reference them (AR-5).

## Test map

- Delete `codeops/test-map/discovery-ui.json` (group `discovery.ui`). No group lists it in
  `dependsOn`; `plugin.runtime` depends on `bin.runtime` and stays.
- `scripts/test-selection-docs.impl.test.mjs`: the fragment lists drop `discovery-ui.json`; the
  release-gate count becomes 5; "widens a plugin change to the dependent UI" becomes "widens a bin
  change to the dependent plugin runtime" (`bin/lib/tmp-hygiene.mjs` selects `bin.runtime` and
  `plugin.runtime`), so the widening behavior stays pinned (AR-9).
- `plugin/tool-surface.spec.test.mjs` is picked up by the `plugin/**/*.test.mjs` glob. The content
  suite registration happens in Phase 2 (AR-16).

## Tool-surface test fixture

`plugin/tool-surface.spec.test.mjs` reuses the full-setup pattern of
`plugin/progress-server.spec.test.mjs:238-259` (capturing `transform`, fixture `TMPDIR` and `HOME`,
env restored afterwards). The project config contains `discovery: {enabled: true}` so the red run
registers the three Discovery tools; `CODEOPS_DATA_DIR` points into the fixture and
`CODEOPS_DISCOVERY_PORT` at a probed free port (`resolvePort` rejects `0`); the plugin's returned
cleanup is awaited and every changed env var is restored, so the red run touches no real data and
leaves no listener (AR-15).

## Config fixtures

Phase 2, task 2.1.1. `scripts/codeops_config.spec.test.mjs` uses `discovery` only as an arbitrary
preserved key. At `:478` the fixture already has `metrics`, so the `discovery` line is deleted; at
`:625` and `:648` it becomes `metrics` (already in the schema). The rejection case ST-3 is added
(AR-8).

## Error Handling

| Error Case | Behavior | AR |
|------------|----------|----|
| Old config contains `discovery` | `validate`/`read`/`write-*` and strict adapter commands fail with `/discovery: unknown property`; nothing written | AR-129, AR-4 |
| `npm uninstall` cannot reach the registry | Stop the task `[!]` with the error; do not hand-edit the lockfile | AR-10 |
| An existing `<data dir>/discovery` directory | Untouched; no code reads or deletes it | AR-130 |
| A plugin config with `discovery` | The plugin's routing read does not validate, so the plugin keeps loading | AR-4 |
