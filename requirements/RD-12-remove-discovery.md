# RD-12: Remove the local Discovery page and its agent tools

> **Document**: RD-12-remove-discovery.md
> **Status**: Review
> **Created**: 2026-12-02
> **Project**: opencode-codeops
> **Depends On**: —
> **CodeOps Artifact Schema**: 1

---

## Feature Overview

The optional local Discovery answer surface — the browser page, its server/store, the three
`codeops_discovery_*` tools, the config key, and the five flag families that control it — has not
been used since the 2.x cycle. It adds a large UI and dependency surface, a second answer channel
that must be kept in step with chat, and a maintenance burden that no workflow needs.

For 4.0.0 the surface is removed completely. There are no 3.x users, so no compatibility shim and
no migration are needed: the `discovery` config key is removed from the schema, and an old config
fails validation with an error that names the key. Question rounds return to chat, which is the
only answer surface. The requirements/planning **Discovery** interview (make-requirements,
make-plan, preflight question rounds and the coverage hunt) is a different concept and stays.

This removal is a product-scope decision owned by the user (AR-129 … AR-131); it is not part of
RD-08, which shipped the `repo` configuration independently.

---

## Functional Requirements

### Must Have

- [ ] **FR-1 — Remove the page and runtime.** Delete `discovery-ui/`, the Discovery modules under
      `bin/lib/` (server, store, rules, tools and their declarations), the UI build script, and the
      plugin wiring that serves the page. No page, asset, endpoint, or listener remains. (AR-129)
- [ ] **FR-2 — Unregister the tools.** `codeops_discovery_publish`, `codeops_discovery_answers`,
      and `codeops_discovery_resolve` are absent from every session's tool list. Agents ask in chat
      instead; no instruction mentions a page the user cannot use. (AR-129, AR-131)
- [ ] **FR-3 — Remove every feature flag and option.** Remove `--no-discovery` from
      `make-requirements`, `make-plan`, and `preflight`; `--enable-discovery` and
      `--disable-discovery` from `setup-codeops`; `--with-discovery` and `--without-discovery` from
      `analyze-project`; the Discovery option sections, the toggle script, and the toggle tests.
      No remaining skill or command accepts, documents, or forwards a Discovery flag. (AR-131)
- [ ] **FR-4 — Remove the config key and managed line.** Delete `discovery` from
      `schemas/codeops-config.schema.json`. A config that still contains the key fails validation
      with `/discovery: unknown property` (the schema is closed). The managed
      `- Discovery: enabled — question rounds open in the local Discovery page` line is removed
      from every managed `AGENTS.md` block by the next `analyze-project` or `setup-codeops`
      refresh, with every byte outside the managed block preserved. No shim, no deprecated key,
      no migration command. (AR-129, AR-131)
- [ ] **FR-5 — Remove the build and packaging surface.** Remove `build:discovery`, the
      Discovery-only `prepack` step, the `discovery-ui` typecheck project, and the
      `discovery-ui/dist/` package entry. Remove the UI-only dependencies (React, React DOM,
      Fluent UI, Griffel, their type packages, and esbuild) once no other build uses them; the TUI
      keeps its `@opentui/solid` transform. (AR-131)
- [ ] **FR-6 — Remove the tests and the test-map group.** Delete the Discovery script tests, the
      plugin tests, and the UI tests; delete `codeops/test-map/discovery-ui.json`. Refresh the test
      map and the `AGENTS.md` testing block so the map reports five groups and
      `node bin/codeops-test.mjs check --strict` passes. (AR-131)
- [ ] **FR-7 — Remove the documentation.** Delete the README Discovery section and
      `_shared/discovery.md`; remove every skill reference to the page; no dangling links, asset
      paths, or tool names remain. A grep guard for `discovery-ui`, `codeops_discovery_`, and
      `_shared/discovery.md` across the shipped tree stays empty. (AR-131)
- [ ] **FR-8 — Leave user data on disk.** Existing `<data dir>/discovery` files on a user's machine
      are never deleted by this change. The release notes say they are no longer used and may be
      removed by hand. (AR-130)
- [ ] **FR-9 — Keep the methodology.** The requirements/planning Discovery interview, question
      rounds, and coverage hunt remain; they ask in chat. The `--no-discovery` opt-out disappears
      with the page because there is no page to opt out of. (AR-131)

### Should Have

- None.

### Won't Have (Out of Scope)

- Deleting any user file or directory on disk (AR-130).
- A compatibility shim, a deprecated `discovery` key, or a migration command (AR-129).
- Removing or changing the requirements/planning Discovery methodology.
- Changing the TUI, the `repo` configuration, or the issue/CI workflows.

---

## Technical Requirements

### Removal inventory

| Area | Removed |
|------|---------|
| UI | `discovery-ui/` (sources, dist entry, build script) |
| Runtime | `bin/lib/discovery-{server,store,rules,tools}.mjs` and `.d.mts` |
| Plugin | The Discovery controller, the assets path, the sync/dispose hooks, the three tools |
| Flags | `--no-discovery`, `--enable-discovery`, `--disable-discovery`, `--with-discovery`, `--without-discovery` |
| Config | The `discovery` schema object; the managed AGENTS Discovery line |
| Packaging | `build:discovery`; the UI typecheck project; the UI dist package entry; UI-only dependencies |
| Tests | `scripts/discovery-*` tests; `plugin/discovery-*` tests; the `discovery.ui` map group |
| Docs | The README Discovery section; `_shared/discovery.md`; skill references |

### Compatibility and release

- The change is a **MAJOR** change and ships in 4.0.0. There are no 3.x users, so no shim or
  migration is provided; the validation error names the `discovery` key and tells the user what to
  remove.
- Release commit subject: `feat(discovery)!: remove the local Discovery page and its agent tools`.
- `CHANGELOG.md` keeps a durable `## Compatibility`-style 4.0.0 breaking note stating that the page,
  tools, flags, and `discovery` key are gone.

### Testing

- `npm run verify` passes without the UI build or the `discovery-ui` typecheck.
- A tool-list test (or the existing plugin test surface) confirms no `codeops_discovery_*` tool is
  registered.
- A grep guard over `skills/`, `_shared/`, `bin/`, `plugin/`, and `scripts/` finds no
  `discovery-ui`, `codeops_discovery_`, or `_shared/discovery.md` reference.
- A config containing `discovery` is rejected with `/discovery: unknown property`.
- The test map reports five groups and `check --strict` passes.
- The package manifest contains no UI-only dependency and no Discovery build/typecheck entry.

---

## Acceptance Criteria

1. [ ] No `discovery-ui/`, `bin/lib/discovery-*`, `scripts/discovery-*`,
       `scripts/build-discovery-ui.mjs`, or `plugin/discovery-*` file remains.
2. [ ] No `codeops_discovery_*` tool is registered in any session.
3. [ ] No skill or command accepts or documents any Discovery feature flag; question rounds are
       chat-only.
4. [ ] A config containing `discovery` fails validation with an error naming `/discovery`, and the
       schema has no `discovery` property.
5. [ ] `npm run verify` passes without the Discovery build and typecheck; `package.json` has no
       Discovery build entry, no `tsc -p discovery-ui`, and no React/Fluent UI/Griffel/esbuild
       dependency that only the UI used.
6. [ ] `codeops/test-map/` reports five groups, `check --strict` passes, and the AGENTS testing
       block says five.
7. [ ] README has no Discovery section; `_shared/discovery.md` is gone; no skill links to it; the
       grep guard is empty.
8. [ ] A managed AGENTS block carrying the Discovery line loses it on the next refresh, with all
       other bytes preserved.
9. [ ] Existing `<data dir>/discovery` files are untouched; the release note says they may be
       removed by hand.
10. [ ] The 4.0.0 CHANGELOG breaking note names the removed page, tools, flags, and `discovery`
        key.
11. [ ] The requirements/planning Discovery interview and coverage hunt still work, answering in
        chat.

---

## Decisions

| Decision | Outcome | Reference |
|----------|---------|-----------|
| Removal scope | Complete removal in 4.0.0, no deprecated key and no migration | AR-129 |
| User data | Existing data files are left on disk and documented | AR-130 |
| Feature flags | All five flag families removed now; rounds are chat-only | AR-131 |
| Methodology | Untouched; only the local page and its opt-out go | AR-131 |
