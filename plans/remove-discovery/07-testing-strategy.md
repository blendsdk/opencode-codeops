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
No live provider, network listener on a fixed port, or real data directory is used.

## Test Slices & Groups

| Slice | Tier | Test Files | Sources | Depends On | Gate |
| ----- | ---- | ---------- | ------- | ---------- | ---- |
| `plugin.runtime` | task | `plugin/tool-surface.spec.test.mjs` | `plugin/**` | `bin.runtime` | task |
| `scripts.tooling` | task | `scripts/codeops_config.spec.test.mjs`, `scripts/test-selection-docs.impl.test.mjs` | `scripts/**`, `schemas/**` | `shared.schemas` | task |
| `content.guidance` | task | `scripts/page-removal-content.spec.test.mjs`, `scripts/plan-coverage-content.spec.test.mjs`, `scripts/requirements-coverage-content.spec.test.mjs`, `scripts/coverage-hunt-content.spec.test.mjs`, `scripts/setup-repo-content.spec.test.mjs` | `skills/**`, `_shared/**` | `shared.schemas` | task |
| full | release | `npm run verify` | all | all task groups | release |

The map has five groups after Phase 1 (`discovery.ui` is deleted).

## Specification Test Cases

| # | Input / Scenario | Expected Output / Behavior | Source |
|---|------------------|----------------------------|--------|
| ST-1 | Full plugin setup (`plugin/index.ts` default export) in a temp project whose `codeops/codeops.json` has `discovery: {enabled: true}`; temp `CODEOPS_DATA_DIR`; free `CODEOPS_DISCOVERY_PORT`; capturing tool transform; cleanup awaited | Setup resolves; no captured tool id starts with `codeops_discovery_`; `codeops_progress` is still registered | FR-2, AC-2, AR-15 |
| ST-2 | Read `plugin/index.ts` | No `discovery` identifier, import, or `discovery-ui` path (case-insensitive) | FR-1, AC-1 |
| ST-3 | `codeops_config.py validate --root <repo>` with a config containing `discovery: {enabled: true}` | Exit 1; `ok: false`; errors include `/discovery: unknown property`; the file is unchanged | FR-4, AC-4, AR-4 |
| ST-4 | `package.json` | No `build:discovery`; no `prepack` mentioning discovery; `typecheck` is `tsc --noEmit`; no `files` entry containing `discovery-ui`; none of the eight UI packages in any dependency map; `package-lock.json` root `packages[""]` lists none of them | FR-5, AC-5, AR-10 |
| ST-5 | Filesystem | `discovery-ui/`, `bin/lib/discovery-*`, `bin/discovery-*`, `plugin/discovery-*`, `scripts/build-discovery-ui.mjs`, `scripts/discovery-ui*` do not exist | FR-1, FR-6, AC-1, AR-14 |
| ST-6 | `schemas/codeops-config.schema.json` | No `discovery` property; root `additionalProperties` is `false` | FR-4, AC-4 |
| ST-7 | Test-map layout and selection | Fragments are `shared, bin, content, plugin, scripts`; no group `discovery.ui`; a `bin/lib/tmp-hygiene.mjs` change selects `bin.runtime` and `plugin.runtime`; the release gate selects 5 groups | FR-6, AC-6, AR-9 |
| ST-8 | Filesystem | `scripts/discovery-toggle.mjs`, `scripts/discovery-*.test.mjs`, `_shared/discovery.md` do not exist; no file under `scripts/` starts with `discovery-` | FR-3, FR-7, AC-1 |
| ST-9 | Every file in `npm pack --dry-run --json --ignore-scripts` except `CHANGELOG.md`, plus `AGENTS.md` | None contains `discovery-ui`, `codeops_discovery_`, `_shared/discovery.md`, or a Markdown link target ending in `discovery.md` | FR-7, AC-7, AR-13 |
| ST-10 | Same payload set | None contains `--no-discovery`, `--enable-discovery`, `--disable-discovery`, `--with-discovery`, or `--without-discovery`; the setup-codeops description names none | FR-3, AC-3 |
| ST-11 | `skills/make-plan/SKILL.md`, `skills/make-requirements/SKILL.md` Phase coverage sections | Each has `### Question rounds` saying the round is asked in chat, keeping `CV-NNN`, STOP packets in chat, exact-text answers; no `### Discovery integration`; no `chatMaxQuestions`, `discovery.enabled`, `kind=`, or `DQ-` in `skills/**` and `_shared/**`; `_shared/zero-ambiguity-gate.md` has no `## Discovery (optional answer surface)`; `skills/preflight/report-format.md` has no `### Discovery path` | FR-2, FR-9, AC-3, AC-11, AR-6, AR-7 |
| ST-12 | Methodology files | `skills/make-requirements/SKILL.md` still has Full Discovery mode and links `discovery-phases.md` (which exists); both stage skills keep the coverage-hunt phase and `_shared/coverage-hunt.md` keeps the cluster partition | FR-9, AC-11, AR-7 |
| ST-13 | `skills/analyze-project/SKILL.md` and `skills/setup-codeops/SKILL.md` | Each states the exact legacy line and the contract: full-line match, `CODEOPS-PROJECT`, every copy inside, outside untouched, dominant line ending, malformed → no write, symlink → no write; setup-codeops runs it after the layout branch including a stop on an invalid config, and `--dry-run` reports only; analyze-project never renders the line | FR-4, AC-8, AR-2 |
| ST-14 | The JSON payload in `skills/setup-codeops/scaffold.md` | Parses; has no `discovery`; `codeops_config.py validate` accepts it as `codeops/codeops.json` | FR-4, AR-22 |
| ST-15 | `README.md` | No `## Discovery` heading, `localhost:4747`, `CODEOPS_DISCOVERY_PORT`, or `build:discovery`; §Repository provider documents `$CODEOPS_DATA_DIR` | FR-7, AC-7, AR-17 |
| ST-16 | `CHANGELOG.md` `## Compatibility` | Names the page, the three tools, the five flags, the `discovery` key, `/discovery: unknown property`, `CODEOPS_DISCOVERY_PORT`, `$CODEOPS_DATA_DIR/discovery` with the default path, "removed by hand", "never deletes", and open rounds asked in chat | FR-8, AC-9, AC-10, AR-12 |
| ST-17 | `AGENTS.md` | The testing block says `5 groups, 5 slices`; no `discovery-ui` or `- Discovery:` fact line; the `CODEOPS-SPECIALISTS` block is unchanged | FR-6, FR-7, AC-6 |

### Re-pinned existing cases (Phase 2)

| Suite | Change |
|-------|--------|
| `scripts/plan-coverage-content.spec.test.mjs` | `DQ-*` → assert absent; the Discovery-integration case asserts the `### Question rounds` contract (ST-11); the security case asserts "adds no endpoint" instead of the local binding |
| `scripts/requirements-coverage-content.spec.test.mjs` | `--no-discovery` → assert absent; `DQ-*` → assert absent; `--explore-scope` stays |
| `scripts/coverage-hunt-content.spec.test.mjs` | `DQ-*` → assert absent; `CV-*` stays |
| `scripts/setup-repo-content.spec.test.mjs` | The "analyze-project routes both discovery flags through write-config" case is removed with the section it pinned; the setup-codeops/scaffold `write-config` cases stay |

## Implementation Tests

| # | Scenario | Expected |
|---|----------|----------|
| IT-1 | `npm ci --ignore-scripts` then `npm pack --dry-run --ignore-scripts` on the updated lockfile | Both succeed; `npm ls react esbuild` reports neither |
| IT-2 | `npx tsc --noEmit` | Passes without the Discovery imports |
| IT-3 | A strict adapter command (for example `codeops_repo.py issue list --root <repo>`) with a `discovery` config | `invalid-input` naming `/discovery` (AC-4 evidence) |

## Acceptance smoke (Phase 3)

AC-8 is prose executed by an agent. Phase 3 builds a temp fixture with `AGENTS.md` containing one
well-formed `CODEOPS-PROJECT` block with the legacy line (CRLF), a copy outside the block, and other
content; a fresh agent applies only the setup-codeops `## Legacy guidance cleanup` text; the byte
diff must be exactly the removed in-block line. The fixture lives under `$CODEOPS_TMPDIR` and is
deleted afterwards. The result is recorded in `05-findings.md`.

## Verification Checklist

- [ ] Every ST is red before its implementation and green after.
- [ ] `npm run verify` passes.
- [ ] `node bin/codeops-test.mjs check --strict` reports `map ok`.
- [ ] No test binds a fixed port or writes the real data directory.
