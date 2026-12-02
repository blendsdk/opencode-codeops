# Current State: Remove the Local Discovery Page and Its Agent Tools

> **Document**: 02-current-state.md
> **Parent**: [Index](00-index.md)

## Existing Implementation

### What Exists

- **Browser page.** `discovery-ui/` is a React 19 + Fluent UI v9 app (`src/`, `index.html`,
  its own `tsconfig.json`). `scripts/build-discovery-ui.mjs` bundles it with esbuild into
  `discovery-ui/dist/`, which is git-ignored (`.gitignore:23-24`) and built at `prepack`.
- **Runtime.** `bin/lib/discovery-{rules,store,server,tools}.mjs` (+ `.d.mts`) hold the answer
  rules, the on-disk store under `$CODEOPS_DATA_DIR/discovery`, the `127.0.0.1:4747` listener, and
  the controller plus the three agent tools `codeops_discovery_publish`, `codeops_discovery_answers`,
  and `codeops_discovery_resolve`.
- **Plugin wiring.** `plugin/index.ts` imports the controller and `resolveDataDir`
  (`plugin/index.ts:18-22`), keeps a controller handle (`:246-251`), forwards `session.deleted`
  (`:293`), creates and syncs the controller, hooks session context, registers the tools
  (`:537-560`), and disposes it on unload (`:563-570`). `packageVersion` stays in use elsewhere
  (`:151-156`, `:491`).
- **Config.** `schemas/codeops-config.schema.json:86-93` declares the closed `discovery` object
  (`enabled`, `chatMaxQuestions`). The shared validator `_validate_schema` in
  `scripts/codeops_repo.py:854-903` is closed: an unlisted top-level key yields
  `"/<key>: unknown property"`. `scripts/codeops_config.py validate` and every writer use it.
- **Flags and toggles.** `--no-discovery` in `skills/make-plan/SKILL.md:40-42`,
  `skills/make-requirements/SKILL.md:53-58`, and `skills/preflight/SKILL.md:44-46`;
  `--enable/--disable-discovery` in `skills/setup-codeops/SKILL.md` (description, `:27-29`,
  `:67-92`, `:96`, `:104`, `:132`) backed by `scripts/discovery-toggle.mjs`;
  `--with/--without-discovery` in `skills/analyze-project/SKILL.md:40-65`, which also renders the
  managed line `- Discovery: enabled — question rounds open in the local Discovery page`.
- **Shipped prose.** `_shared/discovery.md` (the page protocol);
  `_shared/zero-ambiguity-gate.md:224-226` (§Discovery optional answer surface);
  `skills/make-plan/SKILL.md:208`, `:345-350` (§Discovery integration), `:359`, `:384`, `:418`;
  `skills/make-requirements/SKILL.md:300-306`, `:315`, `:324`;
  `skills/preflight/report-format.md:129-131` (§Discovery path); `skills/setup-codeops/scaffold.md:29`,
  `:49` (Discovery on in the default payload); the `DQ-*` source-note keys in
  `_shared/coverage-hunt.md:208`, `skills/make-plan/SKILL.md:329`, `skills/make-plan/templates.md:77`,
  `skills/make-requirements/SKILL.md:286`, and `skills/make-requirements/review-and-add.md:90`.
- **Docs.** `README.md:261-320` (§Discovery); `AGENTS.md` managed project facts (`:76-100`) and the
  testing block (`:105`, `6 groups, 6 slices`); `CHANGELOG.md` has a durable `## Compatibility`
  section above `## Unreleased` (`scripts/release.mjs` `mergeChangelog` replaces only the
  `## Unreleased` section at release).
- **Packaging.** `package.json` has `build:discovery`, a Discovery-only `prepack`,
  `typecheck: tsc --noEmit && tsc -p discovery-ui --noEmit`, the `discovery-ui/dist/` and
  `!discovery-ui/src/` `files` entries, and eight UI-only dev dependencies: `@fluentui/react-components`,
  `@fluentui/react-icons`, `@griffel/react`, `@types/react`, `@types/react-dom`, `esbuild`, `react`,
  `react-dom`. `scripts/build-tui.mjs` uses `@opentui/solid`'s own Babel transform, not esbuild.
- **Tests.** Discovery-only suites: `bin/discovery-{rules,server,store}.{spec,impl}.test.mjs`,
  `plugin/discovery-plugin.{spec,impl}.test.mjs`, `scripts/discovery-content.spec.test.mjs`,
  `scripts/discovery-toggle.spec.test.mjs`, `scripts/discovery-ui.{spec,impl}.test.mjs`, and
  `scripts/discovery-ui-redesign-*.test.mjs`. Suites that pin Discovery text in shared files:
  `scripts/plan-coverage-content.spec.test.mjs:186`, `:240-274`;
  `scripts/requirements-coverage-content.spec.test.mjs:116-120`, `:179`;
  `scripts/coverage-hunt-content.spec.test.mjs:281`; `scripts/setup-repo-content.spec.test.mjs:344-353`;
  `scripts/test-selection-docs.impl.test.mjs:57-96`. `scripts/codeops_config.spec.test.mjs:478`,
  `:625`, `:648` use a `discovery` key as an arbitrary preserved key.
- **Test map.** Seven fragments; `codeops/test-map/discovery-ui.json` owns group `discovery.ui`
  (`npm run build:discovery`, depends on `plugin.runtime`); `content.json` lists
  `scripts/discovery-content.spec.test.mjs`.
- **Installer.** `bin/install-skills.mjs` `installSharedDirs` atomically replaces the whole
  installed `_shared/` directory on update (`:196-234`), so an installed `_shared/discovery.md`
  disappears on the next update without new code.
- **Unaffected.** The requirements/planning Discovery methodology (`skills/make-requirements/
  discovery-phases.md`, Full Discovery mode, coverage hunt); generic "discovery" wording in
  `skills/organize-tests/`, `skills/retro-requirements/`, `bin/lib/test-map.mjs`; historical
  `plans/` and `requirements/` records; `scripts/bench/` (dev-only, builds historical refs that may
  still contain the toggle script).

### Relevant Files

| File | Purpose | Changes Needed |
|------|---------|----------------|
| `discovery-ui/**`, `bin/lib/discovery-*`, `scripts/build-discovery-ui.mjs`, `scripts/discovery-toggle.mjs`, `_shared/discovery.md`, `codeops/test-map/discovery-ui.json` | Page, runtime, toggle, protocol, map group | Delete |
| `bin/discovery-*.test.mjs`, `plugin/discovery-*.test.mjs`, `scripts/discovery-*.test.mjs` | Discovery-only tests | Delete |
| `plugin/index.ts` | Plugin entry | Remove the imports, handle, hooks, setup block, and dispose |
| `schemas/codeops-config.schema.json` | Config schema | Remove `discovery` |
| `scripts/codeops_repo.py` | Shared validator docstring | Drop the Discovery-toggle mention (comment only) |
| `package.json`, `package-lock.json`, `.gitignore` | Packaging | Remove the build, prepack, typecheck project, files entries, eight UI dev deps, ignore entry |
| `skills/make-plan/SKILL.md`, `templates.md` | Planning | Remove the option and integration; chat-only question rounds; no `DQ-*` |
| `skills/make-requirements/SKILL.md`, `review-and-add.md` | Requirements | Same |
| `skills/preflight/SKILL.md`, `report-format.md` | Preflight | Remove the option and §Discovery path |
| `skills/analyze-project/SKILL.md` | Guidance refresh | Remove §Discovery switch; state the legacy line is never rendered and a refresh drops it (AR-2) |
| `skills/setup-codeops/SKILL.md`, `scaffold.md` | Setup | Remove flags, toggle, and default key; add `## Legacy guidance cleanup` with the full-line contract (AR-2) |
| `_shared/zero-ambiguity-gate.md`, `_shared/coverage-hunt.md` | Shared protocols | Remove §Discovery answer surface; drop `DQ-*` |
| `README.md`, `AGENTS.md`, `CHANGELOG.md` | Docs | Remove the section and facts; five groups; Compatibility note |
| `scripts/codeops_config.spec.test.mjs` | Config oracle | Drop/replace the `discovery` fixture key; add the rejection case (Phase 2) |
| `scripts/plan-coverage-content.spec.test.mjs`, `scripts/requirements-coverage-content.spec.test.mjs`, `scripts/coverage-hunt-content.spec.test.mjs`, `scripts/setup-repo-content.spec.test.mjs`, `scripts/test-selection-docs.impl.test.mjs` | Dependent suites | Re-pin to chat-only rounds and the five-group map |
| `plugin/tool-surface.spec.test.mjs` | New | Full plugin setup registers no `codeops_discovery_*` tool |
| `scripts/page-removal-content.spec.test.mjs` | New | File absence, grep guard, flags, schema, manifest, legacy-line rule, methodology, release note |
| `codeops/test-map/content.json` | Test map | Swap the deleted content suite for the new one (`plugin.json`'s glob already covers the plugin test) |

### Code Analysis

The removal is mechanical except for three seams. First, the plugin's setup block is wrapped in
`try`/`catch` and the controller handle is read by the event loop and the dispose function; all
three references go together, and nothing else in `plugin/index.ts` reads them. Second, the
managed `AGENTS.md` line was written by two owners (`analyze-project` and the toggle script); after
the toggle is deleted, setup-codeops needs the full-line removal contract and analyze-project must
never render the line again (its refresh then drops it), or the line would linger (RD-12 FR-4, AC-8; AR-2). Third, the closed schema already gives the required
error for an old config, so no validator change is needed — only the schema property goes.

## File-size verdicts

| File | Lines | Measure | Verdict |
|------|-------|---------|---------|
| `scripts/coverage-hunt-content.spec.test.mjs` | 414 | assess | keep-whole, recorded 2026-12-02 (one oracle for one shared protocol; shared section helpers) |
| `scripts/codeops_config.spec.test.mjs` | 803 | current | existing keep-whole |
| `scripts/setup-repo-content.spec.test.mjs` | 423 | current | existing keep-whole |
| `scripts/codeops_repo.py` | 4284 | current | existing keep-whole (comment-only edit) |
| `plugin/index.ts` | 573 | under-threshold | — (shrinks) |
| `scripts/plan-coverage-content.spec.test.mjs`, `scripts/requirements-coverage-content.spec.test.mjs`, `scripts/test-selection-docs.impl.test.mjs` | ≤276 | under-threshold | — |
| Markdown, JSON, and manifest files | — | excluded | — |

## Gaps Identified

### Gap 1: The legacy managed line has no remover after the toggle goes

**Current:** only `analyze-project --without-discovery` and the toggle script remove it.
**Required:** the next `analyze-project` or `setup-codeops` run removes it, bytes outside preserved.
**Fix:** setup-codeops: the full-line removal contract; analyze-project: never renders the line, so a refresh drops it (AR-2).

### Gap 2: Shared coverage wording assumes a page

**Current:** source notes carry `DQ-*` keys; fallback says "when Discovery is unavailable".
**Required:** chat-only rounds; methodology unchanged (FR-9, RD-04 FR-13, RD-05 FR-12).
**Fix:** a `### Question rounds` section in both stage skills; drop `DQ-*` (AR-6, AR-7).

## Dependencies

### Internal Dependencies

- The shared validator (`scripts/codeops_repo.py`) reads the committed schema at run time.
- The test map strict check reads every fragment; removing a fragment requires removing every
  reference to its group.

### External Dependencies

- `npm uninstall` updates `package-lock.json` when the eight dev dependencies are removed (AR-10).

## Risks and Concerns

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| A skill keeps a dangling link to `_shared/discovery.md` | Medium | Medium | Grep guard in the new content suite (AC-7) |
| A user's existing config with `discovery` stops validating | Certain | Low | Intended (AR-129); the error names `/discovery`; the CHANGELOG says what to remove |
| Lockfile update needs the registry | Low | Low | `npm uninstall` of the eight packages (AR-10); stop `[!]` on a registry failure |
| Methodology wording is removed by accident | Low | High | The content suite pins Full Discovery, discovery-phases, and the coverage hunt |
