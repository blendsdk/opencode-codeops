# Installer and Release: The `issues` Skill and Plans From Issues

> **Document**: 03-05-installer-and-release.md
> **Parent**: [Index](00-index.md)

## Overview

The skill rename must not leave an orphaned `github-issues` directory on existing installs, and the
release surface must describe the provider-neutral skill. The installer removes only a skill the
existing marker proves CodeOps installed; a user-made directory is never touched. README,
CHANGELOG, and the remaining reference rows name `issues`.

## Architecture

### Current Architecture

`bin/install-skills.mjs` computes the packaged skill names, installs/replaces them, installs the
shared directories, and writes the marker from the currently packaged names. It never prunes a
skill that the previous marker owned but the package no longer ships. `uninstall` removes
marker-owned skills. README lists `github-issues`; the adapter spec asserts that mention.

### Proposed Changes

1. **Marker-owned removal.** Before `writeMarker`, read the existing marker; if it lists
   `github-issues` and the package no longer ships it, remove the `github-issues` directory. The
   removal is reported in normal and dry-run modes. If no marker exists or the marker does not list
   it, do nothing (AR-1, AR-2).
2. **Reference rename.** `README.md`, `skills/git-commit/SKILL.md`, `skills/roadmap/SKILL.md`, and
   `_shared/reasoning-effort.md` name `issues`. README describes the provider-neutral skill and says
   `gh` is the repository-integration prerequisite, not just the old skill's prerequisite.
3. **Release note.** `CHANGELOG.md` gains the user-facing entry in `Unreleased` (it will ship in
   4.0.0) for the rename, the six modes, the cluster/tracking flow, and the close gate. No version
   bump is hand-edited; the release tool owns the version.
4. **Tests.** `bin/install-skills.spec.test.mjs` covers marker-owned removal, user-dir preservation,
   dry-run, symlink handling, and failure reporting. `scripts/codeops_repo.spec.test.mjs` asserts
   the README no longer contains `github-issues` and does contain `issues`; a content test scans the
   package-shipped Markdown (`README.md`, `skills/**`, `_shared/**`, `references/**`, `standards/**`,
   `agents/**`, `agent-templates/**`) for `github-issues`, exempting `CHANGELOG.md`, and asserts the
   four renamed reference files name `issues`. A positive `/issues/` match alone is not sufficient
   because it also matches the old name. `scripts/skill-descriptions.spec.test.mjs` automatically
   covers the new description.

## Implementation Details

### Installer flow

```text
read marker → remove marker-owned stale github-issues → install packaged skills → write marker
```

Removal runs before the new skills are installed so a failed removal aborts with the old marker and
the old installation still consistent; installing first would leave unrecorded new skills behind.

The removal reuses the same `rmSync` removal pattern as `uninstallSkills` (there is no dedicated
safe-removal helper today; add a small shared helper only if the guard needs to be reused). Guard
the stale path with `entryExists`/`isSymlink`; remove the link itself, never the directory it points
at. A dry run reports `would remove: …` and changes nothing.

### README rows

```markdown
| `issues` | Provider-neutral issue overview/triage, create, cluster, pending closes, and guarded close/reopen |
```

```markdown
- `gh` CLI — required for repository integration through `scripts/codeops_repo.py`, not only for
  the `issues` skill
```

### Integration Points

- `skills/issues/` is created by 03-03; this component removes the old directory and updates the
  references.
- The adapter spec's README assertion is updated here.
- The `Unreleased` CHANGELOG section gains the entry; the existing compatibility note stays about
  the `repo` section, and the release tool derives the version.

## Error Handling

| Error Case | Handling | AR Ref |
|---|---|---|
| Marker lists `github-issues`, directory missing | Treat as already removed; write the new marker | AR-1 |
| No marker, or marker does not list it | Never touch the directory; report skipped | AR-2 |
| Dry run | Report the intended removal; change nothing | AR-2 |
| Removal fails | Keep the old directory, report the path, do not write a marker that hides it | AR-2 |
| Stale entry is a symlink | Remove the link only, never its target; report | AR-2 |
| README assertion or shipped-reference scan missing | The content test fails; update the assertion in the same task | AR-1 |

## Testing Requirements

- `bin/install-skills.spec.test.mjs` — marker-owned removal, user-dir preservation, dry run,
  symlink handling, failure reporting (ST-39).
- `scripts/codeops_repo.spec.test.mjs` — README negative `github-issues` and positive `issues`;
  the shipped-reference scan is ST-40's content case.
- `scripts/skill-descriptions.spec.test.mjs` — the new description is a trigger and within budget.
- `npm run verify` at completion.
