# Testing Strategy: setup-repo

> **Document**: 07-testing-strategy.md
> **Parent**: [Index](00-index.md)

## Testing Overview

### Coverage goals

| Code type | Target |
|-----------|--------|
| `scripts/codeops_config.py` | 90% of branches through the CLI; the tokenizer paths are all exercised |
| Schema/validator additions | Every added keyword and the unknown-keyword rejection |
| Adapter changes | Every new flag, the permission row, and the doctor `repo` branches |
| Skill and integration text | Every ST case below asserted by a content test |
| End to end | The RD-08 AC-1 … AC-12 flows in a scratch repo with the fake `gh` harness |

- Tests spawn `python3` against throwaway git repositories under `$CODEOPS_TMPDIR` (fallback: the OS
  temp directory) and delete them afterward, as `scripts/codeops-plan-mark.spec.test.mjs` does.
- Content tests read repository files, as `scripts/organize-tests-content.spec.test.mjs` does.
- The provider adapter's fake-`gh` harness is reused; no live token is needed.

## Test slices and groups

| Slice | Tier | Test files | Sources | Gate |
|-------|------|------------|---------|------|
| scripts.tooling | task | `scripts/codeops_config.spec.test.mjs`, `scripts/codeops_config.impl.test.mjs`, the adapter suites, `scripts/discovery-toggle.spec.test.mjs` | `scripts/**` | task |
| content.guidance | task | `scripts/setup-repo-content.spec.test.mjs`, `scripts/setup-repo-content.impl.test.mjs` (added to `content.json`) | `skills/**`, `_shared/**`, `schemas/**`, `agents/**`, `agent-templates/**`, `codeops/**` | task |
| full | release | `npm run verify` | all | phase / plan |

**Gate:** `npm run verify`. **Task command:** `node bin/codeops-test.mjs run --gate task --baseline
<phase-baseline-tree> --include <the phase's spec file>`.

## Specification test cases (MANDATORY)

### Config helper — `scripts/codeops_config.spec.test.mjs`

| # | Input / Scenario | Expected output | Source |
|---|------------------|-----------------|--------|
| ST-1 | `validate --root` on a valid config | exit 0; `ok: true`, `present: true`, `errors: []` | FR-10 |
| ST-2 | `validate --root` with no file | exit 0; `present: false` | FR-9 |
| ST-3 | `validate --root` with `mode: "loose"` | exit 1; `ok: false`; an error names `/mode` | FR-10 |
| ST-4 | `validate` with an unknown `repo` field, `remote: "https://x/y"`, a missing `labels.bug`, `host: "https://ghe"`, and a 51-character label | each exit 1 with an error at the right path | FR-7, FR-8, AC-8 |
| ST-5 | `write-repo --create` on a repo with no `codeops/codeops.json` | `created`; the file has exactly `schema`, `mode`, `artifacts`, `repo`; `artifacts` follows the marker | FR-9, AC-5 |
| ST-6 | `write-repo` on a 4-space-formatted config with `quality`, `routing`, `discovery`, `metrics`, and a `repo` | `updated`; every byte outside the `repo` value is unchanged; the existing keys keep their values | FR-10, AC-7 |
| ST-7 | `write-repo` when `mode` is invalid | exit 1; the file is byte-identical | AC-6 |
| ST-8 | `write-repo` when `repo` is partial/malformed | `updated`; the merged section validates | AR #31, #52 |
| ST-9 | `write-repo --dry-run` | the merged config and action; the file is unchanged | FR-3 |
| ST-10 | A second `write-repo` with the same payload | `unchanged`; no write | AR #56 |
| ST-11 | A payload with `{"repo": …}` or another top-level key | exit 1; `payload must be the repo object`; no write | AR #40 |
| ST-12 | A config with two top-level `repo` keys | exit 1; `duplicate "repo" key`; no write | AR #48 |
| ST-13 | A symlinked `codeops/` and a symlinked config | each exit 1; no write outside the root | FR-10, AC-6 |
| ST-14 | No `codeops/` and no `--create` | exit 1; `codeops/ is missing` | AR #33 |
| ST-15 | `consent get` missing → `set true` → `set false`; then a malformed file; then `$CODEOPS_DATA_DIR=.` | `false`; file `<base>/repo/auto-create.json` mode 0600; `false` removes the key; malformed → `ok: false`; a base inside the root → error | FR-11, AC-9 |

### Config helper — implementation (tokenizer and errors)

| # | Case | Expected |
|---|------|----------|
| ST-16 | A `"repo"` substring inside a string value, a nested `repo`, an insertion when absent, a 4-space file, a read/write `OSError` | only the top-level span changes; insertion is valid; errors are JSON, never a traceback |
| ST-17 | `docs`, `tests` for Python 3.8-only APIs | no `removeprefix`/`removesuffix`/`is_relative_to`/`zoneinfo`/`match`; every `subprocess` call passes a list |

### Provider adapter additions — `scripts/codeops_repo.spec.test.mjs`

| # | Case | Expected |
|---|------|----------|
| ST-18 | `doctor` with a valid `repo`, a disabled `repo`, an absent `repo`, an invalid `repo` | `pass`, `pass (integration disabled)`, `warn`, `fail` with the path |
| ST-19 | `doctor` with `permissions.pull` only, then with `triage` | `warn` / `pass` on the label-write row |
| ST-20 | `detect --host ghe.example.com`, `--remote upstream`, and `label list --ignore-repo-config` with a malformed `repo` | provider `github` with the host; the chosen remote; labels returned; an invalid `mode` still stops |
| ST-21 | A GitLab remote and an Azure remote | GitLab: no provider, exit 3; Azure: the 4.1.0 warning, exit 3 |

### Skill and integration content — `scripts/setup-repo-content.spec.test.mjs`

| # | Case | Expected |
|---|------|----------|
| ST-22 | `skills/setup-repo/SKILL.md` | name `setup-repo`; description starts “Use when”; ≤500 chars; hygiene link |
| ST-23 | The skill flow | names `detect`, `doctor`, `label list`, `label create`; the GHE question; the remote disagreement question; the defaults/colours; the consent question; the preview; write-before-create; the repair flag |
| ST-24 | `setup-codeops` | the offer text; `--yes`/`--dry-run` skip; scaffold preserves an existing config; the migration layout correction |
| ST-25 | `exec-plan` and `preflight` | the exact hint; once per session; no hint when `enabled: false`; the three “off” strings stay distinct |
| ST-26 | `CHANGELOG.md`, `_shared/layout-convention.md`, `README.md` | the durable mixed-version note; the layout mapping; the `setup-repo` row |
| ST-27 | `scripts/discovery-toggle.mjs` | builds the merge, calls `validate --config`, writes only on success, atomic |
| ST-28 | Cross-file drift | every helper command/flag named in the skill exists; the schema `repo` keys match the skill; the content map lists the new tests |

### End-to-end (manual acceptance)

| Scenario | Steps | Expected |
|----------|-------|----------|
| Connect a GitHub repo | In a scratch repo with the fake `gh`: run `setup-repo`; answer the label/provenance/priority/pin/enable/consent questions; confirm | The `doctor` table is shown; the preview shows the merged object and label creations; the config validates; AC-2/AC-4/AC-5/AC-9 |
| No provider / Azure | Run on a GitLab remote and an Azure remote | The exact message; nothing written; exit behavior as AC-3 |
| Re-run and scaffold | Re-run with unchanged answers; then run `setup-codeops` | `unchanged`; the `repo` section survives the scaffold; AC-10 |
| Malformed repo | Start with a partial `repo` | setup-repo repairs it; a bad `mode` stops byte-identical |

## Test data

Generated inside each test: configs with 2- and 4-space formatting, a marker, a symlink, a malformed
`repo`, a consent file, and the fake-`gh` fixtures already used by RD-07. No new checked-in fixture
is required. Mock requirements: the provider adapter's fake CLI only; the config helper uses real
files.

## Verification checklist

- [ ] Every ST case traces to RD-08 or an AR row
- [ ] Spec tests written before implementation; red phase recorded
- [ ] Green phase passes; implementation tests added
- [ ] `npm run verify` passes and the map check is `ok`
- [ ] No source file outside the modification set changes
