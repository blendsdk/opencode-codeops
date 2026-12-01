# Testing Strategy: setup-repo

> **Document**: 07-testing-strategy.md
> **Parent**: [Index](00-index.md)

## Testing overview

### Coverage goals

| Code type | Target |
|-----------|--------|
| `scripts/codeops_config.py` | Every command path and every tokenizer/consent/error branch exercised through the CLI |
| Schema/validator additions | Every added keyword, the metadata allowlist, the distinctness check, and the committed-schema self-check |
| Adapter changes | Every new flag, both permission rows, the doctor `repo` branches, the missing-remote fallback |
| Skill and integration text | Every ST case below asserted by a content test or a named acceptance run |
| End to end | The RD-08 AC-1 … AC-12 flows, run from the adapter’s fake-`gh` cases plus the documented manual smoke |

- Tests spawn `python3` against throwaway git repositories under `$CODEOPS_TMPDIR` (fallback: the OS
  temp directory) and delete them afterward, as `scripts/codeops-plan-mark.spec.test.mjs` does.
- Content tests read repository files, as `scripts/organize-tests-content.spec.test.mjs` does.
- The acceptance uses the adapter’s existing fake-`gh` cases as the executable oracle; the live
  provider smoke is a documented manual step (no token in CI).

## Test slices and groups

| Slice | Tier | Test files | Sources (map contract) | Gate |
|-------|------|------------|------------------------|------|
| scripts.tooling | task | `scripts/codeops_config.spec.test.mjs`, `scripts/codeops_config.impl.test.mjs`, the adapter suites, `scripts/discovery-toggle.spec.test.mjs` | `scripts/**`, `install.sh` | task |
| content.guidance | task | `scripts/setup-repo-content.spec.test.mjs`, `scripts/setup-repo-content.impl.test.mjs` (added to `content.json`) | `skills/**`, `_shared/**`, `standards/**`, `agents/**`, `agent-templates/**`, `references/**`, `codeops/**`, `.opencode/**`; depends on `shared.schemas` | task |
| full | release | `npm run verify` | all | phase / plan |

**Gate:** `npm run verify`. **Task command:** `node bin/codeops-test.mjs run --gate task --baseline
<phase-baseline-tree> --include <the phase's spec file>`. **Task verify evidence:** 696 tests
observed in `scripts.tooling`, 2026-12-01.

## Specification test cases (MANDATORY)

### Config helper — `scripts/codeops_config.spec.test.mjs`

| # | Input / scenario | Expected output | Source |
|---|------------------|-----------------|--------|
| ST-1 | `validate --root` on a valid config; `--root` outside a git repository | valid: exit 0, `ok: true`, `present: true`, `errors: []`; not-git: exit 1 with `not a git repository` | FR-10 |
| ST-2 | `validate --root` with no file; `read --root` on a valid, a missing, and an invalid file | validate: exit 0, `present: false`; read: `present`/`config` or `ok:false` + errors | FR-9 |
| ST-3 | `validate --root` with `mode: "loose"` | exit 1; `ok: false`; an error names `/mode` | FR-10 |
| ST-4 | `validate --root` with: an unknown `repo` field; `remote` values `https://x/y`, `a b`, `a/b`, `a:b`, and strings with an embedded or trailing newline; `host` values `https://ghe`, `user@h`, `h/p`, `-h`, `H.EXAMPLE`, `h:8443`, `h.`; a missing `labels.bug`; a 51-character label; a 50-character label; `priorityLabels` with only `critical`; two equal labels | each invalid case exits 1 at the right path; the 50-character and ordinary host/remote cases pass; the committed schema validates under its own rules | FR-7, FR-8, AC-8 |
| ST-5 | `write-repo --create` on a repo with no `codeops/codeops.json` | `created`; the file has exactly `schema`, `mode`, `artifacts`, `repo`; `artifacts` follows the marker | FR-9, AC-5 |
| ST-6 | `write-repo` on a 4-space config with `quality`, `routing`, `discovery`, `metrics`, and a `repo` | `updated`; every byte outside the `repo` value is unchanged | FR-10, AC-7 |
| ST-7 | `write-repo` when `mode` is invalid | exit 1; the file is byte-identical | AC-6 |
| ST-8 | `write-repo` when `repo` is partial/malformed | `updated`; the merged section validates | AR #31, #52 |
| ST-9 | `write-repo --dry-run` | the merged config and action; the file is unchanged; `--dry-run --create` on a missing `codeops/` returns `created` and writes nothing | FR-3 |
| ST-10 | A second `write-repo` with the same payload; then an existing config with `enabled: 1` and a payload with `enabled: true` | the first is `unchanged`; the second is `updated` and repairs the section (type-strict comparison) | AR #56 |
| ST-11 | A payload with `{"repo": …}` or another top-level key | exit 1; `payload must be the repo object`; no write | AR #40 |
| ST-12 | A config with two top-level `repo` keys (plain and `"\u0072epo"`) | exit 1; `duplicate "repo" key`; no write | AR #48 |
| ST-13 | A symlinked `codeops/`, a symlinked config, and a directory at the config path; each with `--dry-run` as well | each exit 1; no write outside the root; the dry-run also refuses | FR-10, AC-6 |
| ST-14 | No `codeops/` and no `--create` | exit 1; `codeops/ is missing` | AR #33 |
| ST-15 | `write-config` with a complete valid config; then an invalid one | valid → `created/updated`, atomic, mode preserved; invalid → exit 1, nothing written | AR #49 |
| ST-16 | `consent get` missing → `set true` → `set false`; a file with `"true"`, `1`, `null`, or `version: true`; a malformed file; `$CODEOPS_DATA_DIR=.`; a subdirectory run | `false`; file `<base>/repo/auto-create.json` with key `<lowercased host>/<repository>` (repository = owner/name) mode 0600; `false` removes the key; every malformed form → `ok:false`; `set` refuses; a base inside the root → error | FR-11, AC-9 |

### Config helper — implementation (`scripts/codeops_config.impl.test.mjs`)

| # | Case | Expected |
|---|------|----------|
| ST-17 | An escaped `repo` key; a `"repo"` substring in a value; a nested `repo`; insertion when absent; a 4-space file; read/write `OSError`; Python 3.8-only APIs | only the top-level span changes; escaped/duplicate handling is correct; errors are JSON, never a traceback; no 3.9 APIs |

### Provider adapter additions — `scripts/codeops_repo.spec.test.mjs`

| # | Case | Expected |
|---|------|----------|
| ST-18 | `doctor` with a valid `repo`, a disabled `repo`, an absent `repo`, an invalid `repo` | `pass`, `pass (integration disabled)`, `warn`, `fail` with the path |
| ST-19 | `doctor` with `permissions.pull` only, then with `triage`; `label create` with `repo.enabled:false` and with no `repo` section | `issue-permission` pass/read; `label-write` warn / pass; creation succeeds in both cases (capture gate only) |
| ST-20 | `detect --host ghe.example.com`, `detect --remote upstream`, `www.github.com` normalization, and two disagreeing remotes | provider `github` with the host; visibility and consent key from the chosen remote; `remotes` are `{name, host, repository}`, never a URL; `www.github.com` becomes `github.com` |
| ST-21 | GitLab and Azure | GitLab: `detect` returns `provider: null` at exit 0 with a warning; Azure: `detect` returns `provider: "azure"` at exit 0 with the 4.1.0 warning; `label list`/`issue get` exits 3 with the respective message |
| ST-22 | `label list --ignore-repo-config` with a malformed `repo`; then an invalid `mode` | labels returned; the invalid `mode` still stops |
| ST-23 | A config `remote` that is missing in this clone | a warning and the default detection, not a hard error |
| ST-24 | A remote URL with `https://user:token@…` | `detect` output contains no token or URL |

### Skill and integration content — `scripts/setup-repo-content.spec.test.mjs`

| # | Case | Expected |
|---|------|----------|
| ST-25 | `skills/setup-repo/SKILL.md` | name `setup-repo`; description starts “Use when”; ≤500 chars; hygiene link; no dangling “issues skill” |
| ST-26 | The skill flow | names `detect`, `doctor`, `label list`, `label create`, `read`, `write-repo`, `consent get/set`; the Azure stop; the remote-first order; `--host`/`--remote` composed on every rerun; the GHE question (skipped when configured); the distinct-label rule; the priority rule; the stored-remote re-run rule; the payload fields incl. `host`/`remote`; the preview; write-before-create; consent after the write; unknown visibility; the error rows |
| ST-27 | `setup-codeops` and `analyze-project` | the offer text; `--yes`/`--dry-run` skip; scaffold step 0 refuses a symlinked/non-directory `codeops/` or symlinked config; validates first, leaves a valid existing config unchanged, writes a fresh one through `write-config --create`, stops on an invalid one, and writes the marker last; the migration writes `artifacts` through `write-config`; `migration.md` is cited; `analyze-project` calls `write-config` (preview + write) |
| ST-28 | `exec-plan` and `preflight` | the exact hint; no hint when `enabled: false`; the three “off” strings stay distinct |
| ST-29 | `CHANGELOG.md`, `_shared/layout-convention.md`, `README.md` | the durable mixed-version note; the layout mapping; the `setup-repo` row (the release subject is checked at 5.1.4, not in the CHANGELOG) |
| ST-30 | Cross-file drift (content) | the schema `repo` keys match the skill; the skill keys consent from `detect`’s issue repository; the re-run names `read` |
| ST-31 | `codeops/test-map/content.json` | the two content test files are listed; the sources/dependency match the map |
| ST-32 | `scripts/discovery-toggle.mjs` (runs in the toggle spec, `scripts.tooling`) | calls `write-config` with a temp payload; writes only on success; an invalid config writes nothing; `--dry-run` passes `--dry-run` and writes nothing |

### End-to-end (acceptance)

| Scenario | Steps | Expected |
|----------|-------|----------|
| Connect a GitHub repo | Run the adapter’s `setup-repo`-covering fake-`gh` cases (label discovery, doctor, label create) and the documented manual smoke on a real repo | The `doctor` table; the preview; the validated config; AC-2/AC-4/AC-5/AC-9 |
| Re-run and scaffold | Re-run with unchanged answers; then run `setup-codeops` | `unchanged`; the `repo` section survives the scaffold; AC-10 |
| Malformed repo and no provider | A partial `repo`; a GitLab remote; an Azure remote | Repair succeeds; GitLab/Azure write nothing; AC-3 |
| Hints and consent | Open `exec-plan` twice without a `repo`; decline the config write after answering the consent question; a public repo | The hint appears once; the declined write leaves consent unchanged; the consent question is not shown on a public repo; AC-1 |

### Manual smoke (release evidence)

Run once on a private scratch GitHub repository (never CI, never a token in the repo):

1. Create a private repository with a clone and a `codeops/` directory; add a `codeops/codeops.json` with `schema`, `mode`, `artifacts`.
2. Run `setup-repo`; confirm the `doctor` table, answer the label/provenance/priority/pin/enable questions, and inspect the preview (merged `repo`, labels, shared-vs-per-user line, pending consent).
3. Confirm; run `codeops_config.py validate --root .` (fresh contract) or the equivalent check; confirm the committed config is the preview.
4. On the private repo, accept the auto-create question; confirm `<data dir>/repo/auto-create.json` exists with mode 0600 and is outside the repository.
5. Re-run `setup-repo` with unchanged answers; expect `unchanged`; run `setup-codeops`; confirm the `repo` section survives.
6. Pass criteria: the config validates, no secret/URL is stored, consent is outside the repo, no source file changed, and the GitLab/Azure runs write nothing.

## Test data

Generated inside each test: configs with 2- and 4-space formatting, a marker, symlinks, a malformed
`repo`, a consent file, and the adapter’s existing fake-`gh` fixtures. No new checked-in fixture is
required. Mocks: the adapter’s fake CLI only; the config helper uses real files.

## Verification checklist

- [ ] Every ST case traces to RD-08 or an AR row
- [ ] Spec tests written before implementation; red phase recorded
- [ ] Green phase passes; implementation tests added
- [ ] `npm run verify` passes and the map check is `ok`
- [ ] The manual smoke note is recorded; no source file outside the modification set changes
