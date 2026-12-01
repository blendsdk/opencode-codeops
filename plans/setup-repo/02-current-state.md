# Current State: setup-repo and Repository Configuration (RD-08)

> **Document**: 02-current-state.md
> **Parent**: [Index](00-index.md)

## Existing Implementation

### What Exists

- `codeops/codeops.json` is the committed project policy. The schema is closed and has no `repo`
  section (`schemas/codeops-config.schema.json:1-65`). `codeops/codeops.json` is not committed in
  this repository; the project rules live in `AGENTS.md`.
- The RD-07 provider adapter is implemented: `scripts/codeops_repo.py` (3091 lines) exposes
  `detect`, `doctor`, `issue`, `label`, `advisory`, `pipeline`, and `scrub`. It reads the `repo`
  section through `Context.repo_config` (`:245-262`) but does not write it.
- The adapter has a focused whole-config validator: `load_config` (`:732-744`),
  `validate_config` (`:752-758`), `_validate_schema` (`:761-793`). It supports type, const, enum,
  minimum, minLength, required, additionalProperties, and properties; it silently ignores other
  keywords (no `pattern`, `maxLength`, or unknown-key rejection).
- `resolve_context` validates the config **excluding** `repo` (`:947-950`). `doctor` pops `repo`
  again and warns that it is not schema-checked (`:1533-1546`); the final `else` there is
  unreachable.
- `doctor` has one `issue-permission` row using `permissions.pull` (`:1432-1441`) and no label-write
  row, so a read-only user is not distinguished from a label writer.
- `parse_remote` recognizes `github.com`/`www.github.com` and the Azure forms; any other host (GHE,
  GitLab) returns no provider (`:820-866`). The config override needs `repo.provider` + `repo.host`,
  which cannot exist on a first run (`:993-1022`).
- `detect`/`doctor`/`label list` take no `--host`, `--remote`, or `--ignore-repo-config` flags
  (`:2766-2862`). `detect` returns no remote list, and `_git_remotes` returns raw URLs (`:890-904`).
- `require_capture` gates capture-like paths only (`:1089-1098`); `label create` is not behind it.
- `label create` requires `--name`, a six-hex `--color`, and a JSON payload with `description`
  (`:2022-2038`, parser `:2832-2838`).
- `scripts/discovery-toggle.mjs` parses JSON, spreads the object, and writes non-atomically
  (`:120-165`). `skills/analyze-project/SKILL.md:42` claims it validates against the schema. The plan
  routes it through `codeops_config.py write-config`.
- The data-dir helper `bin/lib/discovery-store.mjs:104-109` returns `<base>/discovery`;
  `scripts/codeops_outcomes.py:138-147` resolves the base again. RD-08's consent file needs the base
  without the `discovery` suffix.
- The fresh scaffold writes `codeops/codeops.json` verbatim (`skills/setup-codeops/scaffold.md:26,
  34-49`); the migrator preserves an existing config (`scripts/codeops-migrate.sh:139-154`).
- `release.mjs` replaces the whole `## Unreleased` section with the generated entry
  (`scripts/release.mjs:289-303`); the generated “Breaking Changes” list uses commit subjects
  (`:95-160`).
- `skills/setup-codeops/SKILL.md` has no `setup-repo` offer; `skills/exec-plan/SKILL.md` and
  `skills/preflight/SKILL.md` have no integration hint.
- The exact strings already exist for other surfaces: `SETUP_REPO_WARNING`
  (`scripts/codeops_repo.py:93`), the FR-2 hint text (RD-08), and the doctor absence detail
  (`:1550-1553`).

### Relevant Files

| File | Purpose | Changes Needed |
| ---- | ------- | -------------- |
| `scripts/codeops_repo.py` | Provider adapter | Validate `repo`; fix the permission row; add read-only `--host`/`--remote`/`--ignore-repo-config` |
| `scripts/codeops_repo.spec.test.mjs`, `.impl.test.mjs` | Adapter tests | Full valid `repo` fixtures; new doctor/flag/host/permission cases |
| `schemas/codeops-config.schema.json` | Config schema | Closed `repo` object; host/remote patterns; label lengths |
| `scripts/codeops_config.py` | New config helper | Validate, read, `write-repo` (span), `write-config` (whole), consent |
| `scripts/discovery-toggle.mjs` | Discovery config write | Route through `write-config`; atomic write |
| `skills/setup-repo/SKILL.md` | New skill | The flow, questions, preview, recording |
| `skills/setup-codeops/SKILL.md`, `scaffold.md`, `migration.md` | Setup flow | Offer, `--yes`/`--dry-run`, preserve an existing config, migration `artifacts` |
| `skills/exec-plan/SKILL.md`, `skills/preflight/SKILL.md` | Session entry points | The exact hint, once per session |
| `skills/analyze-project/SKILL.md` | Config guidance | Cite the one layout mapping; correct the toggle claim |
| `_shared/layout-convention.md` | Layout owner | Own `layout → {layout, root}` |
| `CHANGELOG.md`, `README.md`, `codeops/test-map/content.json` | Docs and tests | Mixed-version note; skills row; test registration |

### Code Analysis

- **Validator reuse.** `scripts/codeops_repo.py` is import-safe (`if __name__ == "__main__"`), stdlib
  only, and Python 3.8-compatible. The new helper can import `load_config`/`validate_config` the same
  way `scripts/codeops_file_size.py` imports `snapshot_worktree` from its sibling (`:27`).
- **Atomic-write pattern.** `scripts/codeops_plan.py:367-395` and
  `plans/file-size-judge/03-01-measurement-helper.md` establish unique temp + fsync + mode +
  `os.replace` + containment checks.
- **Span write.** Python's `json` does not expose value spans; the helper needs a small tokenizer that
  tracks strings/escapes and top-level depth to replace only the `repo` member (AR #13, #48).
- **Test harness.** `scripts/codeops_repo.spec.test.mjs` builds fake-`gh` fixtures and a shared
  `validConfig()` (`:173-181`) and `forkFixture()` (`:217-226`); `scripts/codeops_repo.impl.test.mjs` has a second copy
  (`:126-134`). Both carry `repo: {enabled: true}`, and `validConfig(extra)` is a shallow spread, so
  partial `repo` overrides replace the base. The inline overrides are at spec
  `:719,739,780,789,872,930,1604` and impl `:346,485,591`; the plan adds a deep-merge
  `repoSection(partial)` builder and migrates all ten.
- **Release.** `mergeChangelog` (`scripts/release.mjs:298-306`) replaces `## Unreleased`; a durable
  `## Compatibility` section survives, and a `BREAKING CHANGE` subject feeds the generated entry.

## File-size verdicts

Measured against the plan-start tree with the installed helper (2026-12-01):

| Path | Status | Lines | Row |
| ---- | ------ | ----- | --- |
| `scripts/codeops_repo.py` | current | 3091 | keep-whole 3091 |
| `scripts/codeops_repo.spec.test.mjs` | current | 2731 | keep-whole 2731 |
| `scripts/codeops_repo.impl.test.mjs` | current | 779 | keep-whole 779 |
| `scripts/discovery-toggle.mjs` | under-threshold | 236 | — |
| `scripts/discovery-toggle.spec.test.mjs` | under-threshold | 157 | — |
| `skills/**`, `_shared/**`, `CHANGELOG.md`, `README.md`, `schemas/**`, `codeops/test-map/**` | excluded (docs/config/data) | — | — |

The adapter and both adapter test suites keep their current rows. The tests may cross the growth
threshold while this plan adds cases; the phase-end check re-judges them if they do. No split is
planned.

## Gaps Identified

### Gap 1: No connection step
**Current Behavior:** A project cannot opt into repo integration; there is no `repo` section, no
`setup-repo` skill, and no safe writer.
**Required Behavior:** Discover, ask, preview, write the non-secret section, and record the per-user
consent outside the repository.
**Fix Required:** 03-01, 03-02.

### Gap 2: The adapter cannot validate or reach GHE/remote choices
**Current Behavior:** `doctor` drops `repo`; permissions read as `pull`; GHE and a chosen remote are
unreachable before the first config; a malformed `repo` blocks the repair.
**Required Behavior:** One validity contract, a truthful permission row, read-only flags, and a
repair path.
**Fix Required:** 03-03.

### Gap 3: Shared writers and docs disagree
**Current Behavior:** The scaffold overwrites a config; the migrator keeps a stale `flat` layout;
the discovery toggle writes unvalidated and non-atomically; the layout mapping lives in three
places; the CHANGELOG note would be deleted at release.
**Required Behavior:** Preserve data, one mapping owner, one write contract, and a durable
mixed-version note.
**Fix Required:** 03-03.

## Dependencies

### Internal Dependencies
- RD-07 (`scripts/codeops_repo.py`, its tests, the fake-`gh` harness).
- `schemas/codeops-config.schema.json`, `_shared/layout-convention.md`, `setup-codeops`,
  `exec-plan`, `preflight`, `release.mjs`, the test map.

### External Dependencies
- `gh` on `PATH` for the live path (the fake CLI covers tests); Python 3.8+ standard library; git.

## Risks and Concerns

| Risk | Likelihood | Impact | Mitigation |
| ---- | ---------- | ------ | ---------- |
| A span writer corrupts a hand-formatted config | Low | High | Tokenizer + tests for strings/nesting/duplicates; validate the merged object before replace |
| Removing the `repo` strip breaks partial fixtures | High | Medium | A deep-merge `repoSection(partial)` builder; migrate both `validConfig()` helpers and the ten inline overrides |
| A relative `CODEOPS_DATA_DIR` writes consent into the repo | Low | High | Resolve the base and refuse one inside the project root; test it |
| A GHE/GitLab prompt writes the wrong provider | Medium | High | Conditional GHE question; `--host` implies GitHub; exact AC-3 stop for GitLab |
| Consent is written before the config confirmation | Medium | High | Write consent only after the config write succeeds; the preview shows the pending value |
| A configured remote is missing in a teammate clone | Medium | Medium | Warn and fall back to default detection; never hard-fail |
| Older CodeOps versions silently ignore `repo` | Medium | Low | Truthful `## Compatibility` note; 4.0.0 required for integration |
| Test suites cross the size signal | Medium | Low | Phase-end re-judge; keep the existing rows |
