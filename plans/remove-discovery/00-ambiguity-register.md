# Ambiguity Register: Remove the Local Discovery Page and Its Agent Tools

> **Status**: ✅ GATE PASSED — all 25 items resolved; no open material item (revised by preflight PF-001…PF-015)
> **Last Updated**: 2026-12-02 20:05
> **CodeOps Artifact Schema**: 1

## Planning scope baseline

| Boundary | Baseline |
|---|---|
| **Planning target** | RD-12 — Remove the local Discovery page and its agent tools (`requirements/RD-12-remove-discovery.md`), FR-1 … FR-9 and AC-1 … AC-11 |
| **Context artifacts** | The 4.0.0 register rows 129–131; RD-04 FR-13 and RD-05 FR-12/§Question rounds; `plugin/index.ts`; `bin/lib/discovery-*`; `discovery-ui/`; `schemas/codeops-config.schema.json`; `scripts/codeops_repo.py` validator; `scripts/codeops_config.py`; `scripts/discovery-toggle.mjs`; the stage, preflight, setup, and analyze skills; `_shared/`; README/AGENTS/CHANGELOG; `scripts/release.mjs`; the test map and dependent suites; `bin/install-skills.mjs` |
| **Modification set** | The plan documents under `plans/remove-discovery/`; every removal in RD-12's inventory; the skill/shared-protocol/README/AGENTS/CHANGELOG edits in [03-02](03-02-skills-and-docs.md); the dependent test updates; two new test files; the test map; `plans/00-roadmap.md`. No requirements edits; no release. |
| **IN scope** | RD-12 FR-1 … FR-9 and AC-1 … AC-11; the necessary corrections AR-14 and AR-17 |
| **OUT of scope** | The 4.0.0 release; a shim, deprecated key, validator hint, or migration (AR-129); deleting user data (AR-130); the methodology (AR-131); the TUI, `repo` config, issue/CI workflows; `scripts/bench/`; historical `plans/` and `requirements/`; the untracked `.opencode/` install copies |
| **Mode** | Strict scope; `--auto-design` (root `rd12-20261202-01`, policy version 1). No optional additions are planned. |

## Register

| # | Category | Ambiguity / Gap | Options Presented | User Decision | Status |
|---|----------|-----------------|-------------------|---------------|--------|
| 1 | Scope | Planning target and boundary | RD-12 only / RD-12 + release | User: "deliver RD-12" — FR-1…FR-9 and AC-1…AC-11 in `plans/remove-discovery/`; the 4.0.0 release is separate | ✅ Resolved |
| 2 | Behavioral | Legacy managed-line removal after the toggle is deleted (C1-CV-003, C2-CV-002, C2-CV-003, C4-CV-003; PF-003…PF-005) | analyze-project only (narrows FR-4) / both skills with one contract / any copy anywhere | AI — delegated by `--auto-design`: one contract — trimmed full-line match of `- Discovery: enabled — question rounds open in the local Discovery page` inside exactly one well-formed `CODEOPS-PROJECT` block, never inside its owned `CODEOPS-TESTING` sub-block; copies outside untouched; only the line and its terminator are removed, no other byte changes; malformed markers → no write. setup-codeops (`## Legacy guidance cleanup`) edits only `AGENTS.md`, never `codeops/`, after the layout branch on every outcome except `--dry-run` (report only), the not-a-git-repo refusal, and a declined migration; never writes a symlinked `AGENTS.md`; silent when nothing to remove; suggests analyze-project only for malformed markers with the line present; scaffold.md stop rules read "change nothing under `codeops/`". analyze-project never renders the line and drops it through its existing managed-section replacement (no new symlink rule). Proof: content contract (ST-13) + a Phase 3 behavioral smoke on a temp fixture by a fresh agent, byte diff recorded | ✅ Resolved |
| 3 | Technical | Plugin load during removal | Delete modules first / edit `index.ts` first / same task | AI — delegated: the module deletion, the `plugin/index.ts` unwiring, and the removal of every caller of the deleted build (`build:discovery`, `prepack`, the `discovery-ui` typecheck project, the `discovery.ui` map group, the `files`/`.gitignore` entries) are task 1.2.1 and one commit; neither imports nor build callers dangle (PF-002) | ✅ Resolved |
| 4 | Behavioral | Error path for 2.x configs that carry `discovery` by default since 2.4.0 (C1-CV-001, C2-CV-001, C4-CV-002) | Bare error + release-note remedy / validator remedy suffix / reconfirm AR-129 | AI — delegated: keep the exact FR-4 error `/discovery: unknown property` (it names the key to remove; a key-specific suffix is shim-like under AR-129). The CHANGELOG Compatibility note says "delete the `discovery` object from `codeops/codeops.json`". AC-4 evidence: `codeops_config.py validate` and one strict adapter command fail naming `/discovery` | ✅ Resolved |
| 5 | Scope | Phase split | Everything in one phase / runtime then guidance | AI — delegated: Phase 1 runtime, packaging, Discovery-only runtime/UI tests, map group; Phase 2 the schema property (with the toggle script and its test, which write the key, and the scaffold key — one task), the content test (task 2.1.2), the skills, `_shared/discovery.md`, README/AGENTS/CHANGELOG. Each phase, and each implementation task, leaves a verify-green tree apart from its own pending spec cases (PF-001, PF-007) | ✅ Resolved |
| 6 | Data & state | `DQ-*` keys after the page is gone (C4-CV-005) | Keep as inert text / remove everywhere | AI — delegated: remove from every source note and from `_shared/coverage-hunt.md`'s map row (`source DQ/AR` → `source AR`), per RD-05 §Question rounds; historical registers keep theirs (no reader parses them) | ✅ Resolved |
| 7 | Integration points | Positive proof that rounds and the hunt still work in chat (AC-11; C1-CV-005, C4-CV-005) | Absence checks only / re-pinned positive assertions | AI — delegated: `### Discovery integration` becomes `### Question rounds` in both stage skills; the re-pinned suites assert chat, `CV-NNN`, STOP packets in chat, exact-text transcription, and that the Phase 1A/coverage-hunt sections, the cluster partition, and Full Discovery mode remain | ✅ Resolved |
| 8 | Technical | `codeops_config.spec` fixtures using `discovery` as an arbitrary key (C3-CV-005) | Leave / switch to `metrics` | AI — delegated (Phase 2): delete the `discovery` line at `:478` (the fixture already has `metrics`), switch `:625` and `:648` to `metrics`, and add the rejection case ST-3 so no case passes for the wrong reason (PF-015) | ✅ Resolved |
| 9 | Technical | Test-selection suite premises (C3-CV-005) | Delete the widening case / re-pin it | AI — delegated: fragments list drops `discovery-ui.json`; the release-gate count becomes 5; the widening case becomes "a bin change widens to the dependent plugin runtime" (verified: `bin/lib/tmp-hygiene.mjs` selects `bin.runtime` + `plugin.runtime`) | ✅ Resolved |
| 10 | Technical | Lockfile regeneration (C3-CV-006) | Hand-edit + broad `npm install` / `npm uninstall <8 names>` | AI — delegated: `npm uninstall` exactly the eight UI-only packages; then `npm ci --ignore-scripts` and `npm pack --dry-run --ignore-scripts` succeed; no other dependency moves. Registry failure → task `[!]` | ✅ Resolved |
| 11 | Integration points | Required specialist review (C4-CV-004) | Both phases / Phase 2 only with every managed-block edit there | AI — delegated: every `AGENTS.md` edit (facts and testing block) and the legacy-line rules are in Phase 2; `agent-pipeline-reviewer` reviews Phase 2. Phase 1 touches none of its trigger paths | ✅ Resolved |
| 12 | Data & state | Durable release note and its content (C1-CV-004, C2-CV-004, C4-CV-001) | `## Unreleased` only / `## Compatibility` / commit body | AI — delegated: the full note lives in the preserved `## Compatibility` section (`mergeChangelog` replaces `## Unreleased`): page, three tools, five flags, `discovery` key, the error and the fix, `CODEOPS_DISCOVERY_PORT` no longer read, `$CODEOPS_DATA_DIR/discovery` (default `~/.local/share/opencode/codeops/discovery`) unused, may hold answer text, removable by hand, never deleted by CodeOps; answer or transcribe open rounds before upgrading, afterwards unresolved questions are asked in chat. `## Unreleased` gets a one-line Breaking Changes bullet | ✅ Resolved |
| 13 | Technical | Grep-guard scope (C1-CV-002, C3-CV-002) | Five directories incl. tests / the shipped payload | AI — delegated: scan every file in `npm pack --dry-run --json --ignore-scripts` except `CHANGELOG.md` (history and the required note), plus `AGENTS.md`; terms `discovery-ui`, `codeops_discovery_`, `_shared/discovery.md`, and a Markdown link to `discovery.md`. The payload already excludes tests, so no self-exclusion is needed; it is a superset of RD-12's five shipped directories | ✅ Resolved |
| 14 | Technical unknowns | Ignored `discovery-ui/dist/` survives `git rm` (C3-CV-001) | `git rm` only / also remove the on-disk directory | AI — delegated (necessary correction): remove the whole on-disk `discovery-ui/` after `git rm`; AC-1 is checked on the filesystem; `git status --porcelain` shows no `discovery-ui` path | ✅ Resolved |
| 15 | Technical | A meaningful, safe red phase for the tool-surface test (C3-CV-003) | `enabled: false` / `enabled: true` with isolation | AI — delegated: config `discovery: {enabled: true}`; `TMPDIR`, `HOME`, and `CODEOPS_DATA_DIR` in the fixture; `CODEOPS_DISCOVERY_PORT` set to a probed free port (`resolvePort` rejects `0`); the full-setup harness pattern from `plugin/progress-server.spec.test.mjs:238-259`; the returned cleanup awaited and every env var restored; red must show the three Discovery tools (PF-006) | ✅ Resolved |
| 16 | Technical | Test-map registration of the new suites (C3-CV-004) | Glob only / explicit content entry | AI — delegated: `content.json` replaces `scripts/discovery-content.spec.test.mjs` with `scripts/page-removal-content.spec.test.mjs`; `plugin/tool-surface.spec.test.mjs` is picked up by the `plugin/**/*.test.mjs` glob | ✅ Resolved |
| 17 | UX & presentation | `CODEOPS_DATA_DIR` loses its only README mention (C4-CV-006) | Drop / one sentence elsewhere | AI — delegated (necessary correction): one sentence under README §Repository provider — consent and opt-in outcome metrics live under `$CODEOPS_DATA_DIR` (default `~/.local/share/opencode/codeops`); verified in `scripts/codeops_config.py:595-599` and `scripts/codeops_outcomes.py:139-146` | ✅ Resolved |
| 18 | Behavioral | A user passes a removed flag (C1-CV-006) | Special rejection message / existing argument handling | AI — delegated: no special handling. FR-3 forbids accepting or documenting a Discovery flag; each skill's existing argument rules apply | ✅ Resolved |
| 19 | Scope | Non-shipped Discovery mentions | Edit / leave | AI — delegated: leave `scripts/bench/harness/build_ref.py` (dev-only; builds historical refs that contain the toggle), `codeops/specialist-check.json` (historical plan name), historical `plans/`/`requirements/`, and the untracked `.opencode/` copies; generic "discovery" wording (test runners, OIDC, requirements discovery) stays | ✅ Resolved |
| 20 | Technical unknowns | Verification commands | — | Task: `node bin/codeops-test.mjs run --gate task --baseline HEAD --include <spec-file>`; phase: `node bin/codeops-test.mjs run --gate phase --baseline HEAD`; full: `npm run verify`; map: `node bin/codeops-test.mjs check --strict` (AGENTS.md testing block) | ✅ Resolved |
| 21 | Data & state | File-size verdicts | Split / keep-whole | `scripts/coverage-hunt-content.spec.test.mjs` keep-whole recorded 2026-12-02; the other touched files are current, under-threshold, or excluded ([02](02-current-state.md) §File-size verdicts) | ✅ Resolved |
| 22 | Behavioral | Fresh scaffold under the closed schema | Keep `discovery` in the payload / drop it | RD-12 FR-4: drop it; an executable case validates the `scaffold.md` payload against the schema | ✅ Resolved |
| 23 | Technical | Validator docstring | Leave / edit | AI — delegated: comment-only edit in `scripts/codeops_repo.py` `validate_config` (drop "and the Discovery toggle") | ✅ Resolved |
| 24 | Integration points | Which commit carries the breaking marker | Any / the Phase 1 implementation commit | RD-12 §Compatibility: task 1.2.1's commit uses the subject `feat(discovery)!: remove the local Discovery page and its agent tools`, which overrides the commit-modes type rule for that task; under `--no-commit` or batched commits, the user's commit for that work must carry it. `scripts/release.mjs` bumps MAJOR on `!`; the version field is not touched here (PF-014) | ✅ Resolved |
| 25 | Integration points | (runtime) `### Discovery path` in `skills/preflight/report-format.md` also carried the Deferred vs. Accepted Risk ruling that RD-09 issue capture pins (`scripts/issue-capture-content.*.test.mjs`) | Delete with the section / keep the ruling as a chat-agnostic paragraph | AI — delegated (necessary correction): keep the ruling sentence before `### Batch presentation rules`; only the page publication wording goes. Found by the 2.2.4 full gate | ✅ Resolved |

## Coverage Map

> **Coverage**: 4/4 clusters · 12/12 categories · 22 candidates (15 merged material root causes) · 9 residual limits · Effort: high→unavailable · Independence: uniform-effort
> **Freshness**: Coverage as of 2026-12-02; artifacts: RD-12, register rows 129–131, the plugin entry and Discovery modules, the schema/validator, the stage/preflight/setup/analyze skills, `_shared/`, README/AGENTS/CHANGELOG, `scripts/release.mjs`, the test map, and the dependent suites.

| Cluster | Area | Examined | Not examined / limit | Candidates | Notes / limit | Confidence |
|---------|------|----------|----------------------|------------|---------------|------------|
| C1 | Product and scope | RD-12, AR-129…131, every `discovery`/`DQ-`/`chatMaxQuestions`/`4747` hit outside records, `plugin/index.ts`, `package.json`, the map, CHANGELOG headers | No written plan yet; no test run; unknown-token handling per skill | 6 → AR-2, 4, 7, 12, 13, 18 | No scope creep found | high |
| C2 | Behavior and edges | Validation path, plugin config reads, scaffold/toggle/managed line, fallback wording, `CODEOPS_DATA_DIR` users | Downstream handling of adapter `invalid-input` in exec-plan/issues; real user configs | 4 → AR-2, 4, 12 | Plugin routing reads do not validate, so the plugin keeps loading on old configs | high |
| C3 | Technical and data | Plugin compile surface, dependency graph, CI workflows, map dependencies and strict check, validator text, importers | No `tsc`/`npm ci` on a modified tree (static only) | 6 → AR-8, 9, 10, 13, 14, 15, 16 | CI uses `npm ci --ignore-scripts`; no workflow builds the page | high |
| C4 | Risk and stakeholders | `release.mjs` bump/merge, CHANGELOG, validator, setup/analyze skills, README data notes, specialist brief, coverage wording | Release workflow steps beyond a grep; how each caller renders validator errors | 6 → AR-2, 4, 6, 11, 12, 17 | `!` bumps 3.1.0 → 4.0.0 | high |

**Source note:** Raw candidates C1-CV-001…006, C2-CV-001…004, C3-CV-001…006, and C4-CV-001…006 (22)
were deduplicated by root cause into the 15 rows AR-2, 4, and 6–18. Residual limits:
no live upgrade of a 2.x project; no live host session with an open round; no `tsc`/`npm ci` on the
modified tree before execution; downstream `invalid-input` rendering in exec-plan and issues; real
configs in the wild; release workflow steps; per-skill unknown-token handling; the AC-8 contract is
prose executed by an agent (smoke-tested in Phase 3, not unit-tested); effort variants were
unavailable to the cluster agents.

### Resolution Notes

**Register scope.** AR-1…AR-24 are this plan's rows; AR-129…AR-131 are rows of `requirements/00-ambiguity-register.md`.

**Delegated provenance (AR-2…AR-19, AR-23; root `rd12-20261202-01`, policy version 1).** Every
delegated row is an implementation mechanism inside RD-12's fixed product behavior (FR-1…FR-9) and
the user's AR-129…131. *Objective:* remove the page surface completely with chat-only rounds and the
methodology intact. *Evidence:* the four coverage reports and the file citations in
[02](02-current-state.md). *Strongest counterargument* (AR-4): a key-specific remedy in the
validator would help 2.x users more than a release note — rejected because FR-4 fixes the error
text and AR-129 rules out shim behavior. *Strongest counterargument* (AR-2): adding an `AGENTS.md`
write to setup-codeops widens a no-op path — accepted because FR-4/AC-8 name setup-codeops, the
edit is confined to one managed line, and it mirrors the deleted toggle's contract. *Confidence:*
High for AR-3, 5–11, 13–16, 19, 23; Med for AR-2, 4, 12, 17, 18 (wording and user-facing
choices). *Hardening:* four independent cluster reviews; no reserved decision was taken; the
Complexity Escalation Gate did not trigger (two test files, no new runtime surface). *Reopen
triggers:* the user asks for a validator remedy or narrows AC-8; a skill turns out to turn unknown
tokens into feature names; `npm uninstall` moves an unrelated dependency.

**Gate confirmation.** All 24 rows are resolved from RD-12, the user's register rows 129–131, and
four independent coverage reviews. No material item is deferred; no reserved authority was used.
The gate is passed; plan documents may be authored.

**Preflight revision (2026-12-02).** [00-preflight-report.md](00-preflight-report.md) PF-001…PF-015 revised AR-2, 3, 5, 8, 15, and 24 in place (delegated, same root); no new row and no reserved decision.
