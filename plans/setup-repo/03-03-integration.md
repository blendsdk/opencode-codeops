# Integration: setup-repo

> **Document**: 03-03-integration.md
> **Parent**: [Index](00-index.md)

## Overview

The connection step needs a truthful provider check, a reachable GHE/remote choice, one validated
config-write contract, and the required workflow hooks. This document owns those seams; it does not
restate the schema, the helper, or the skill flow (03-01, 03-02).

## RD-07 adapter changes (AR #3, #19, #20, #30, #44, #50, #52, #57)

### One validity contract

- `resolve_context` validates the **whole** config, including `repo` (`scripts/codeops_repo.py:947-950`
  currently strips it). `--ignore-repo-config` drops the `repo` section before validation **and**
  before the manual remote/provider/host checks, so a malformed section cannot block the repair
  path. The flag applies to `label list` only; `detect`/`doctor` are non-strict and never raise.
- `doctor` validates `repo`: missing → warn; invalid → fail with the errors; `enabled:true` → pass
  “valid”; `enabled:false` → pass “valid (integration disabled)”. The unreachable final `else` is
  removed.
- A configured remote that does not exist in this clone is a **warning with a fallback** to the
  default detection, not a hard error (forks). The chosen name is a per-clone hint, not an identity.

### Permissions

Keep the existing `issue-permission` row (read access) and add a **`label-write`** row:
`triage || push || maintain || admin`. A `pull`-only user gets a warning; setup-repo skips label
creation and says why.

### Read-only flags (AR #19, #20, #52, #57)

`detect`, `doctor`, and `label list` gain `--host`/`--remote`; `label list` also gains
`--ignore-repo-config`:

| Flag | Effect |
|------|--------|
| `--host <host>` | Use this bare host; validates with the shared host pattern; when it is not a known Azure host it **sets `provider: github`**; no write |
| `--remote <name>` | Use this remote as the issue remote; must exist; no write |
| `--ignore-repo-config` | `label list` only: ignore the `repo` section for context resolution; a non-`repo` config error still stops |

`detect` returns `remotes` as `[{name, host, repository}]` (no URLs; `name` is the git remote, `repository` the `owner/name`), the chosen `issueRemote`, and
the issue/push repositories, so the skill can compare remotes and key consent without seeing a
credential URL. `www.github.com` normalizes to `github.com` in `detect`/`--host` output (the single normalization owner); host comparison is case-insensitive.

### Fixtures and tests

Add a `repoSection(partial)` **deep-merge** builder to both adapter test files, built on a full
default section (`enabled`, `provider`, `labels`, `pinDashboard`). Migrate the shared
`validConfig()` (spec `:173-181`, impl `:126-134`) and the ten inline overrides:

`scripts/codeops_repo.spec.test.mjs:719,739,780,789,872,930,1604` and
`scripts/codeops_repo.impl.test.mjs:346,485,591`.

Re-express the behaviour cases that intentionally use `repo:{enabled:false}`, a missing provider, or
a custom label set through `repoSection()`. The missing configured remote at spec `:789` changes
from a negative (`exit 1`) to a warning/fallback behaviour case; the provider-mismatch and
host-contradiction assertions stay negative by breaking the specific field under test. The ten
inline call sites are therefore reclassified individually, not as a 5+3 split. Add cases for: doctor
pass/warn/fail, disabled, the permission rows, each flag, GHE detection with `--host` (provider
github, visibility, consent question), GitLab unchanged, a credential remote URL absent from
`detect`, the missing-remote fallback, `--ignore-repo-config` with a malformed `repo`, and a
non-`repo` error still stopping.

## `setup-codeops` (AR #22, #35, #53)

### Offer

After the layout branch and the discovery toggle, on **any successful interactive run**:

- no `repo` section → show *“Connect the issue tracker and CI now (setup-repo)?”* (recommended: yes
  when the user asked to set up; otherwise no) and run `setup-repo` on a yes;
- a `repo` section exists → show its status (`enabled` + provider) instead of the offer;
- `--yes` or `--dry-run` → skip the offer and enable nothing.

### Scaffold preservation (data loss)

`skills/setup-codeops/scaffold.md` currently writes `codeops/codeops.json` verbatim. New rule:
**step 0** refuses a symlinked/non-directory `codeops/` or a symlinked config before any write.
Validate the existing config next. If it exists and is valid, leave it unchanged and report it; if
it is invalid, stop with its errors and change nothing. When it is absent, build the strict-default
payload and write it through `write-config --create` (validated, contained, atomic). Order: validate
the existing config → create `codeops/features/` → write a fresh config → write the roadmap →
write the marker **last**. A failed earlier step leaves no marker, so the repo never looks
half-set-up. No merge is attempted.

### Migration layout

After a successful flat→nested migration, read `codeops/codeops.json`; when it exists, set
`artifacts` to `{"layout": "nested", "root": "codeops"}` and write the complete object through
`write-config` (validated, atomic). `skills/setup-codeops/migration.md` owns the step; it is in the
modification set (AR #22).

## Hints (AR #5, #42)

Add the exact rule to `skills/exec-plan/SKILL.md` (when a plan is loaded) and
`skills/preflight/SKILL.md` (when an audit starts):

> If `codeops/codeops.json` has no `repo` section and this session has not shown it yet, print once:
> `Repo integration is off — run setup-repo to enable issue capture and CI watching.`

No hint when the section exists with `enabled: false`. The per-command refusal keeps
`SETUP_REPO_WARNING` (`scripts/codeops_repo.py:93`); doctor reports absence separately. A content
test asserts the three strings stay distinct, and an acceptance run opens `exec-plan` twice.

## Shared config writers (AR #41, #49)

`scripts/discovery-toggle.mjs` builds the merged object, writes it to a temp file under
`$CODEOPS_TMPDIR`, calls
`python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_config.py" write-config --root <project> --payload
<temp>`, and maps a failure to its existing error path. Its `--dry-run` passes `--dry-run` and
writes nothing (the existing guard stays). `write-config` owns validation, containment,
mode preservation, and the atomic replace, so the toggle no longer parses-and-writes JSON itself.
`skills/analyze-project/SKILL.md` calls `write-config` for both `--with-discovery` and
`--without-discovery` when a config exists: build the complete config, preview with `--dry-run`, then
write (`--create` only for `--with-discovery` when the file is missing; `--without-discovery` with no
config changes no config). It no longer writes
the JSON itself.

## Layout mapping owner (AR #43)

`_shared/layout-convention.md` gains one note: config `artifacts` = `nested → {"layout": "nested",
"root": "codeops"}` and `flat → {"layout": "flat", "root": "."}`; `artifacts` is informational
because the marker is authoritative. `scaffold.md`, `migration.md`, and `skills/analyze-project/SKILL.md`
cite it; `scripts/codeops_config.py` reads the marker and applies the same mapping.

## Documentation (AR #28, #36)

- `CHANGELOG.md`: a durable `## Compatibility` section states: “A `codeops.json` with a `repo`
  section is a 4.0.0 feature. CodeOps 3.x ignores the section, so repo integration stays off there;
  4.0.0 validates it.”
- The feature commit that adds the `repo` section uses the subject
  `feat(repo)!: require 4.0.0 for repo integration; 3.x leaves it off`, so the release tool’s
  generated “Breaking Changes” bullet carries the same fact (`scripts/release.mjs:95-160`). The
  release owner is named in the plan’s acceptance note (task 5.1.4); the release flow itself is
  outside this plan.
- `README.md`: a `setup-repo` skills row.
- `codeops/test-map/content.json`: add only the two `setup-repo-content` test files to
  `content.guidance`; the helper/adapter tests ride the `scripts/**` glob in `scripts.tooling`.

## Error handling

| Error case | Handling |
|------------|----------|
| Doctor cannot read the config | `fail` with the read error; setup-repo stops |
| A non-`repo` config error | Stop; byte-identical file |
| Azure reached `label list` | Stop; write nothing (exclude `unsupported-host` from the fallback) |
| Scaffold finds an invalid config | Stop; byte-identical file |
| Scaffold finds a valid config | Leave it unchanged; report it |
| Migration layout write fails | Report the config error; the marker is correct; the user can rerun |
| `write-config` validation fails | Write nothing; print the errors |
| Symlinked `codeops/` or config | Refuse; explain |
| `--dry-run`/`--yes` | No offer, no write, no label creation; the toggle's dry run uses `write-config --dry-run` |

## Testing requirements

- Adapter: the doctor/permission/flag/host/remote/repair cases in
  `scripts/codeops_repo.spec.test.mjs` and `.impl.test.mjs`.
- Integration content: `scripts/setup-repo-content.spec.test.mjs` (skill, schema, hint, offer,
  scaffold, migration, CHANGELOG, layout mapping).
- Toggle: `scripts/discovery-toggle.spec.test.mjs` (invalid config writes nothing; a valid write is
  atomic).
- Helper: `scripts/codeops_config.spec.test.mjs` and `.impl.test.mjs`.
