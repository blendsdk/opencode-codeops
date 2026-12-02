# Testing Strategy: Remove the Local Discovery Page and Its Agent Tools

> **Document**: 07-testing-strategy.md
> **Parent**: [Index](00-index.md)

## Testing Overview

### Coverage Goals

| Code type | Target |
| --------- | ------ |
| Plugin tool surface | The full setup path with a Discovery-enabled config |
| Config contract | The rejection error and the scaffold payload |
| Packaging | Every removed script, files entry, and dependency |
| Guidance | Every flag, link, and page term in the shipped payload; chat-only rounds; the methodology |

Removal is proven mostly by absence. Every absence check is paired with a positive check that the
surviving behavior is still there (tools still register, rounds still exist, the hunt still runs).
No live provider, fixed-port listener, or real home, temp, or data directory is used.

## Test Slices & Groups

Group ownership is taken from `codeops/test-map/*.json` as it is today.

| Group | Sources (fragment) | Runs | Depends On | Plan suites it runs |
| ----- | ------------------ | ---- | ---------- | ------------------- |
| `plugin.runtime` | `plugin/**` (`plugin.json`) | `plugin/**/*.test.mjs` | `bin.runtime` | `plugin/tool-surface.spec.test.mjs` |
| `scripts.tooling` | `scripts/**`, `install.sh` (`scripts.json`) | `scripts/**/*.test.mjs` | — | every `scripts/*.test.mjs` suite in this plan, including the re-pinned content suites |
| `content.guidance` | `skills/**`, `_shared/**`, … (`content.json`) | the explicit list in `content.json` | `shared.schemas` | `scripts/page-removal-content.spec.test.mjs` after 2.1.2 (replaces `scripts/discovery-content.spec.test.mjs`), `scripts/setup-repo-content.spec.test.mjs` |
| `shared.schemas` | `schemas/**` (`shared.json`) | its own suites | — | (schema edit in 2.2.1 selects it) |
| full | all | `npm run verify` | all | release gate |

The map has five groups after task 1.2.1 (`discovery.ui` is deleted).

## Specification Test Cases

| # | Phase | Input / Scenario | Expected Output / Behavior | Source |
|---|-------|------------------|----------------------------|--------|
| ST-1 | 1 | Full plugin setup (`plugin/index.ts` default export) in a temp project whose `codeops/codeops.json` has `discovery: {enabled: true}`; `TMPDIR`, `HOME`, and `CODEOPS_DATA_DIR` point into the fixture; `CODEOPS_DISCOVERY_PORT` is a probed free port; capturing tool transform; the plugin cleanup is awaited and every changed env var is restored | Setup resolves; no captured tool id starts with `codeops_discovery_`; `codeops_progress` is still registered | FR-2, AC-2, AR-15 |
| ST-2 | 1 | Read `plugin/index.ts` | No `discovery` identifier, import, or `discovery-ui` path (case-insensitive) | FR-1, AC-1 |
| ST-3 | 2 | `codeops_config.py validate --root <git repo>` with a config containing `discovery: {enabled: true}` | Exit 1; `ok: false`; errors include `/discovery: unknown property`; the file is unchanged | FR-4, AC-4, AR-4 |
| ST-4 | 1 | `package.json`, `package-lock.json` | No `build:discovery`; no `prepack`; `typecheck` is `tsc --noEmit`; no `files` entry containing `discovery-ui`; none of the eight UI packages in any dependency map; the lock's root `packages[""]` lists none of them | FR-5, AC-5, AR-10 |
| ST-5 | 1 | Filesystem | `discovery-ui/`, `bin/lib/discovery-*`, `bin/discovery-*`, `plugin/discovery-*`, `scripts/build-discovery-ui.mjs`, `scripts/discovery-ui*`, `codeops/test-map/discovery-ui.json` do not exist | FR-1, FR-6, AC-1, AR-14 |
| ST-6 | 2 | `schemas/codeops-config.schema.json` | No `discovery` property; root `additionalProperties` is `false` | FR-4, AC-4 |
| ST-7 | 1 | Test-map layout and selection | Fragments are `shared, bin, content, plugin, scripts`; no group `discovery.ui`; a `bin/lib/tmp-hygiene.mjs` change selects `bin.runtime` and `plugin.runtime`; the release gate selects 5 groups | FR-6, AC-6, AR-9 |
| ST-8 | 2 | Filesystem | `scripts/discovery-toggle.mjs`, `_shared/discovery.md` do not exist; no file under `scripts/` starts with `discovery-` | FR-3, FR-7, AC-1 |
| ST-9 | 2 | Every file in `npm pack --dry-run --json --ignore-scripts` except `CHANGELOG.md`, plus `AGENTS.md` | None contains `discovery-ui`, `codeops_discovery_`, `_shared/discovery.md`, or a Markdown link target ending in `/discovery.md` or `(discovery.md` | FR-7, AC-7, AR-13 |
| ST-10 | 2 | Same payload set | None contains `--no-discovery`, `--enable-discovery`, `--disable-discovery`, `--with-discovery`, or `--without-discovery`; the setup-codeops description names none | FR-3, AC-3 |
| ST-11 | 2 | `skills/make-plan/SKILL.md`, `skills/make-requirements/SKILL.md`, and every file under `skills/` and `_shared/` | Each stage skill has `### Question rounds` saying the round is asked in chat, keeping `CV-NNN`, STOP packets in chat, exact-text answers; no `### Discovery integration`; no `chatMaxQuestions`, `discovery.enabled`, `kind=plan`, `kind=requirements`, `DQ-`, `DQ/`, `Discovery is unavailable`, `local-only binding`, or `discovery toggle` (case-insensitive) under `skills/` or `_shared/`; `_shared/zero-ambiguity-gate.md` has no `## Discovery (optional answer surface)`; `skills/preflight/report-format.md` has no `### Discovery path` | FR-2, FR-9, AC-3, AC-11, AR-6, AR-7 |
| ST-12 | 2 | Methodology files | `skills/make-requirements/SKILL.md` still has Full Discovery mode and links `discovery-phases.md` (which exists); both stage skills keep their coverage-hunt phase; `_shared/coverage-hunt.md` keeps `## Cluster Partition` | FR-9, AC-11, AR-7 |
| ST-13 | 2 | `skills/setup-codeops/SKILL.md` §Legacy guidance cleanup; `skills/analyze-project/SKILL.md`; `skills/setup-codeops/scaffold.md` | setup-codeops states the exact legacy line and the contract (trimmed full-line match; one well-formed `CODEOPS-PROJECT` block; never inside `CODEOPS-TESTING`; the line and its terminator only; malformed markers → no write; symlink → no write); the run outcomes (every layout outcome except `--dry-run`, which reports only, the not-a-git-repo refusal, and a declined migration); "edits only `AGENTS.md`, never `codeops/`"; silent when nothing to remove; suggests analyze-project only for malformed markers with the line present. analyze-project says the line is never rendered and a refresh drops it. scaffold.md's stop rules say "change nothing under `codeops/`" | FR-4, AC-8, AR-2 |
| ST-14 | 2 | The JSON payload in `skills/setup-codeops/scaffold.md` | Parses; has no `discovery`; `codeops_config.py validate` accepts it as `codeops/codeops.json` | FR-4, AR-22 |
| ST-15 | 2 | `README.md` | No `## Discovery` heading, `localhost:4747`, `CODEOPS_DISCOVERY_PORT`, or `build:discovery`; §Repository provider documents `$CODEOPS_DATA_DIR` | FR-7, AC-7, AR-17 |
| ST-16 | 2 | `CHANGELOG.md` `## Compatibility` | Names the page, the three tools, the five flags, the `discovery` key, `/discovery: unknown property`, `CODEOPS_DISCOVERY_PORT`, `$CODEOPS_DATA_DIR/discovery` with the default path, "removed by hand", "never deletes", and open rounds asked in chat | FR-8, AC-9, AC-10, AR-12 |
| ST-17 | 2 | `AGENTS.md` | The testing block says `5 groups, 5 slices`; no `discovery-ui` and no `- Discovery:` line | FR-6, FR-7, AC-6 |

### Re-pinned existing cases (task 2.1.2)

| Suite | Change |
|-------|--------|
| `scripts/plan-coverage-content.spec.test.mjs` | `DQ-*` → assert absent; the Discovery-integration case asserts the `### Question rounds` contract (ST-11); the security case asserts "adds no endpoint" and the absence of the local-binding sentence |
| `scripts/requirements-coverage-content.spec.test.mjs` | `--no-discovery` → assert absent; `DQ-*` → assert absent; `--explore-scope` stays |
| `scripts/coverage-hunt-content.spec.test.mjs` | `DQ-*` → assert absent; `CV-*` stays |
| `scripts/setup-repo-content.spec.test.mjs` | The "analyze-project routes both discovery flags through write-config" case is removed with the section it pinned; the setup-codeops/scaffold `write-config` cases stay |
| `scripts/discovery-content.spec.test.mjs` | Deleted; its `content.json` entry becomes `scripts/page-removal-content.spec.test.mjs` (AR-16) |

## Implementation Tests

| # | Phase | Scenario | Expected |
|---|-------|----------|----------|
| IT-1 | 1 | `npm ci --ignore-scripts` then `npm pack --dry-run --ignore-scripts`; `npm ls react esbuild` | Both succeed; `npm ls` prints `(empty)` — its exit 1 is the expected "not installed" result |
| IT-2 | 1 | `npx tsc --noEmit` | Passes without the Discovery imports |
| IT-3 | 2 | `codeops_repo.py issue list --root <temp git repo>` with a `discovery` config | `invalid-input` naming `/discovery` (AC-4 evidence) |

## Acceptance smoke (Phase 3)

AC-8 is prose executed by an agent. Phase 3 builds a temp fixture with `AGENTS.md` containing one
well-formed `CODEOPS-PROJECT` block with the legacy line (CRLF) and a nested `CODEOPS-TESTING`
block, a copy outside the block, and other content; a fresh agent applies only the setup-codeops
`## Legacy guidance cleanup` text; the byte diff must be exactly the removed in-block line and its
terminator. The fixture lives under `$CODEOPS_TMPDIR` and is deleted afterwards. The result is
recorded in `05-findings.md`.

## Verification Checklist

- [ ] Every ST is red before its implementation and green after.
- [ ] `npm run verify` passes.
- [ ] `node bin/codeops-test.mjs check --strict` reports `map ok`.
- [ ] No test binds a fixed port or writes the real home, temp, or data directory.
