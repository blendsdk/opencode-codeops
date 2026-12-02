# Requirements: Remove the Local Discovery Page and Its Agent Tools

> **Document**: 01-requirements.md
> **Parent**: [Index](00-index.md)
> **Source**: [RD-12](../../requirements/RD-12-remove-discovery.md) — the OWNING requirements doc

## Scope of this plan (delta view)

### In this plan

- RD-12 FR-1 — delete `discovery-ui/`, the `bin/lib/discovery-*` modules, the UI build script, and
  the plugin wiring; no page, asset, endpoint, or listener remains.
- RD-12 FR-2 — the three `codeops_discovery_*` tools are never registered; no instruction mentions
  the page.
- RD-12 FR-3 — the five flag families, the option sections, the toggle script, and its tests are
  gone.
- RD-12 FR-4 — the `discovery` schema property is gone (old configs fail with
  `/discovery: unknown property`); the legacy managed `AGENTS.md` line is removed by the next
  `analyze-project` or `setup-codeops` run; the scaffold payload no longer writes the key.
- RD-12 FR-5 — the build, prepack, typecheck project, files entries, and eight UI-only dev
  dependencies are gone.
- RD-12 FR-6 — the Discovery tests and the `discovery.ui` map group are gone; the map reports five
  groups; the AGENTS testing block says five.
- RD-12 FR-7 — README §Discovery and `_shared/discovery.md` are gone; no shipped file links to the
  page, its assets, or its tools.
- RD-12 FR-8 — user data on disk is never touched; the CHANGELOG says it may be removed by hand.
- RD-12 FR-9 — the requirements/planning Discovery interview and the coverage hunt stay and ask in
  chat.
- Necessary corrections: remove the ignored on-disk `discovery-ui/dist/` (AR-14); keep
  `$CODEOPS_DATA_DIR` documented in README (AR-17).

### Deferred / out of this plan

- The 4.0.0 release (separate roadmap step; `scripts/release.mjs` owns the version).
- Any shim, deprecated key, validator hint, or migration (AR-129, AR-4).
- `scripts/bench/`, historical `plans/` and `requirements/`, and the untracked `.opencode/` copies
  (AR-19).

## Plan-local decisions

| Decision | Chosen | AR Ref |
| -------- | ------ | ------ |
| Legacy line removal | One contract; setup-codeops edits only `AGENTS.md` after every layout outcome except `--dry-run`, a non-git refusal, or a declined migration; analyze-project never renders the line | AR-2 |
| Plugin unwiring | Module deletion, `plugin/index.ts` edit, and every build caller in task 1.2.1 | AR-3 |
| Old config error | The exact FR-4 error; the remedy is in the CHANGELOG | AR-4 |
| Phase split | Runtime/packaging, then the schema key with the toggle and scaffold, guidance, and docs | AR-5 |
| `DQ-*` keys | Removed from all shipped source notes | AR-6 |
| Question rounds | `### Question rounds` replaces `### Discovery integration`; positive assertions | AR-7 |
| Lockfile | `npm uninstall` of exactly eight packages | AR-10 |
| Specialist review | `agent-pipeline-reviewer` on Phase 2 (all managed-block edits) | AR-11 |
| Release note | Full note in `## Compatibility`; one-line Unreleased bullet | AR-12 |
| Guard scope | The `npm pack` payload minus `CHANGELOG.md`, plus `AGENTS.md` | AR-13 |
| Tool-surface test | Discovery-enabled config, isolated data dir and port, cleanup awaited | AR-15 |
| Breaking commit | Task 1.2.1's commit `feat(discovery)!: …` | AR-24 |

## Acceptance Criteria

RD-12 owns AC-1…AC-11. The plan adds these execution criteria:

1. [ ] `npm run verify` passes, and `node bin/codeops-test.mjs check --strict` reports `map ok`.
2. [ ] `git status --porcelain` shows no `discovery-ui` path after Phase 1.
3. [ ] No test binds a fixed port or writes the real home, temp, or data directory.
4. [ ] The AC-8 smoke diff is exactly the removed in-block line and is recorded in
       `05-findings.md`.
