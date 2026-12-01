# Integration: setup-repo

> **Document**: 03-03-integration.md
> **Parent**: [Index](00-index.md)

## Overview

The connection step needs a truthful provider check, a reachable GHE/remote choice, a safe shared
config writer, and the required workflow hooks. This document owns those seams; it does not restate
the schema or the skill flow (03-01, 03-02).

## RD-07 adapter changes (AR #3, #19, #20, #44, #50, #52)

### Doctor validates `repo`

Replace the pop/warning block (`scripts/codeops_repo.py:1533-1546`) with one branch:
missing config → warn (unchanged); invalid config → `fail` with the errors; valid config without
`repo` → warn “the repo section is absent; run setup-repo to enable integration”; valid config with
`repo.enabled: true` → pass “valid”; valid config with `repo.enabled: false` → pass “valid
(integration disabled)”. The unreachable final `else` is removed.

### Permission row

`scripts/codeops_repo.py:1432-1441` checks `permissions.pull`. Change it to
`triage || push || maintain || admin` and label the row “label write access”. A `pull`-only user
gets `warn` and setup-repo skips label creation.

### Read-only flags (AR #19, #20, #52)

`detect`, `doctor`, and `label list` gain:

| Flag | Effect |
|------|--------|
| `--host <host>` | Use this bare host instead of the remote host; same validation as `repo.host`; no write |
| `--remote <name>` | Use this remote as the issue remote; must exist; no write |
| `--ignore-repo-config` | Skip only errors located under `/repo`; a non-`repo` config error still stops |

`www.github.com` normalizes to `github.com`. `detect` returns the remote list and the current issue
remote so the skill can ask the disagreement question.

### Fixtures and tests

Both shared `validConfig()` helpers (`scripts/codeops_repo.spec.test.mjs:173-181`,
`.impl.test.mjs:126-134`) gain a full valid `repo` section. New cases cover: doctor pass/warn/fail
for `repo`, `enabled:false`, the permission row, each flag, GHE detection with `--host`, GitLab
still no provider, and repair with a malformed `repo`.

## `setup-codeops` (AR #22, #35, #53)

### Offer

After the layout branch and the discovery toggle, on **any successful interactive run**:

- no `repo` section → show *“Connect the issue tracker and CI now (setup-repo)?”* (recommended: yes
  when the user asked to set up; otherwise no) and run `setup-repo` on a yes;
- a `repo` section exists → show its status (`enabled` + provider) instead of the offer;
- `--yes` or `--dry-run` → skip the offer and enable nothing.

### Scaffold preservation (data loss)

`skills/setup-codeops/scaffold.md` currently writes `codeops/codeops.json` verbatim. It now: if the
file exists, read it, validate it, merge the scaffold defaults into the missing keys only, and write
through the same safe path; an invalid file stops the scaffold with its errors. This prevents a
later scaffold from deleting a `repo`, routing, quality, metrics, or discovery setting.

### Migration layout

After a successful flat→nested migration, set `artifacts.layout` to `nested` and `artifacts.root` to
`codeops` (the marker is authoritative). The migration engine still owns the moves; the skill
performs this one config correction before reporting success.

## Hints (AR #5, #42)

Add the exact rule to `skills/exec-plan/SKILL.md` (when a plan is loaded) and
`skills/preflight/SKILL.md` (when an audit starts):

> If `codeops/codeops.json` has no `repo` section and this session has not shown it yet, print once:
> `Repo integration is off — run setup-repo to enable issue capture and CI watching.`

No hint when the section exists with `enabled: false`. The per-command refusal keeps
`SETUP_REPO_WARNING` (`scripts/codeops_repo.py:93`); doctor reports absence separately. A content
test asserts the three strings remain distinct.

## Shared config writers (AR #41, #49)

`scripts/discovery-toggle.mjs` builds the merged object, writes it to a temp file under
`$CODEOPS_TMPDIR`, calls
`python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_config.py" validate --config <temp>`, and writes
`codeops/codeops.json` only on exit 0, with the original mode, a unique temp, and `os.replace`;
symlinked directories/files are refused. `skills/analyze-project/SKILL.md:42` cites that behavior
instead of claiming a validation it did not have.

## Layout mapping owner (AR #43)

`_shared/layout-convention.md` gains one row/note: config `artifacts` = `nested → {"layout":
"nested", "root": "codeops"}` and `flat → {"layout": "flat", "root": "."}`; `artifacts` is
informational because the marker is authoritative. `scaffold.md` and `skills/analyze-project/SKILL.md`
cite it; `scripts/codeops_config.py` reads the marker and applies the same mapping.

## Documentation (AR #28, #36)

- `CHANGELOG.md`: a durable `## Compatibility` section near the top states: “A `codeops.json` with a
  `repo` section is a 4.0.0 feature. CodeOps 3.x ignores the section, so repo integration stays off
  there; 4.0.0 validates it.” The release commit uses a `feat(repo)!:` subject carrying the same
  fact, so the generated 4.0.0 “Breaking Changes” bullet states it.
- `README.md`: a `setup-repo` skills row.
- `codeops/test-map/content.json`: add the two new content spec files and the two helper impl files
  to `content.guidance` (the helper specs ride the `scripts/**` glob).

## Error handling

| Error Case | Handling |
|------------|----------|
| Doctor cannot read the config | `fail` with the read error; setup-repo stops |
| A non-`repo` config error | Stop; byte-identical file |
| Scaffold finds an invalid config | Stop; byte-identical file |
| Migration succeeds but the layout update fails | Report the config error; the marker is correct; the user can rerun |
| `discovery-toggle` validation fails | Write nothing; print the errors |
| Symlinked `codeops/` or config | Refuse; explain |
| `--dry-run`/`--yes` | No offer, no write, no label creation |

## Testing requirements

- Adapter: the doctor/permission/flag cases in `scripts/codeops_repo.spec.test.mjs` and
  `.impl.test.mjs`.
- Integration content: `scripts/setup-repo-content.spec.test.mjs` (skill, schema, hint, offer,
  scaffold, CHANGELOG, layout mapping).
- Toggle: `scripts/discovery-toggle.spec.test.mjs` (validation failure writes nothing; a valid write
  is atomic).
- Helper: `scripts/codeops_config.spec.test.mjs` and `.impl.test.mjs`.
