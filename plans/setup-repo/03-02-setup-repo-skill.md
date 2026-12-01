# Setup-Repo Skill: setup-repo

> **Document**: 03-02-setup-repo-skill.md
> **Parent**: [Index](00-index.md)

## Overview

`skills/setup-repo/SKILL.md` is the connection step (RD-08 FR-1 … FR-13). It detects the provider,
checks the tools, discovers labels, asks only what it cannot discover, previews the exact committed
change, writes it after confirmation, creates only the approved labels, and records the per-user
auto-create consent outside the repository. It is safe to re-run and never writes personal consent
into the shared file (AR #1, #8, #45, #55).

## Architecture

### Proposed changes
One new skill directory with one `SKILL.md`. The installer and the description guard pick it up from
`skills/` with no list edit. It calls the existing provider adapter and the new config helper.

The skill carries the mandatory workspace-hygiene link:

> [_shared/workspace-hygiene.md](../../_shared/workspace-hygiene.md)

### Frontmatter

```yaml
---
name: setup-repo
description: >-
  Use when the user wants to connect this repository's issue tracker and CI to CodeOps —
  "setup-repo", "connect the issue tracker", "enable issue capture", "turn on CI watching", "repo
  integration". Detects the provider, checks the CLI, maps labels, writes the committed `repo`
  config section, and records per-user consent. Not for issue capture (RD-09) or for CI watching
  itself.
---
```

The description satisfies `scripts/skill-descriptions.spec.test.mjs` (trigger form, ≤500 characters).

## Flow (AR #8, #19, #20, #32, #35, #44, #45, #55)

1. **Detect.** Run
   `python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_repo.py" detect --root .`. It returns the
   provider, host, issue and push repositories, the remotes as `{name, host, owner, name}`, the
   chosen `issueRemote`, visibility, the CLI version, and sign-in state. No remote URLs are returned
   (AR #57).
2. **Unknown host.** When the host is neither `github.com` nor a known Azure host, ask exactly:
   *“Is this repository on GitHub Enterprise?”* (recommended: no). No → say no supported provider
   was found, write nothing, stop (AC-3). Yes → ask for the bare host (the helper’s host pattern),
   normalize it, and rerun `detect --host <host>`; `--host` implies `provider: github` (AR #19).
3. **Remote choice.** When the parsed remotes disagree on `host/owner/name`, ask which remote is the
   issue repository (recommended: `detect`’s choice). Rerun `detect --remote <name>` so the issue
   repository, visibility, and consent key use the chosen remote. Persist the chosen name as
   `repo.remote`. When the remotes agree, ask nothing and persist `detect`’s remote.
4. **Doctor.** Run `doctor --format table` with the chosen `--host`/`--remote`; show the table. A
   failing `cli-present`/`cli-version` row is a warning that does not block; a `repo-config` failure
   stops if it is outside `repo`; a `label-write` failure disables label creation (AR #44); a
   `pull`-only `issue-permission` row is a warning.
5. **Malformed repo repair.** If `codeops/codeops.json` has a malformed `repo`, run
   `label list --ignore-repo-config` (the flag ignores the `repo` section for context resolution);
   any non-`repo` config error stops with the schema errors and writes nothing (AR #52).
6. **Labels.** Run `label list` with the chosen `--host`/`--remote`. On a failure (rate limit,
   timeout, permission), warn and fall back to the defaults and the user’s answers; never block the
   config write (AR #51). Ask for each kind (`bug`, `gap`, `tech-debt`, `task`) and the provenance
   label: an existing label or the default (`bug`, `enhancement`, `tech-debt`, `task`, `codeops`),
   with one recommendation each. If two of the five answers are equal, re-ask until they are
   pairwise distinct (AR #54). Ask the priority question only when the repository has
   priority-looking labels (case-insensitive `critical|major|minor|p0|p1|p2|high|medium|low` or a
   name containing `priority`). Map each severity by exact match first, then a fixed precedence
   (`critical` > `P0` > `high`; `major` > `P1` > `medium`; `minor` > `P2` > `low`); write
   `priorityLabels` only when all three resolve (all-or-none, AR #26). Show the recommended mapping.
7. **Other questions.** Whether the dashboard issue may be pinned (default no); whether integration
   is enabled (default yes). On a private repository only, read the auto-create consent with
   `consent get`, show the stored value, and ask whether to change it (recommended: keep the
   current value, default no). Do **not** write consent yet (AR #45, #58). If visibility is unknown,
   warn and skip the consent question (AR #17). When integration is disabled, skip it too.
8. **Build the payload.** Write `$CODEOPS_TMPDIR/repo.json` with exactly:
   `enabled`, `provider`, `host` (only for a non-`github.com` host), `remote` (only when it differs
   from `detect`’s default), `labels` (all five), `priorityLabels` (only when complete),
   `pinDashboard`. Build one `label create` payload per approved missing label
   (`{"description": "<fixed text>"}`). No payload contains a URL, token, visibility, or issue
   number.
9. **Preview.** Run `write-repo --dry-run` (with `--create` when `codeops/` is absent; dry-run
   creates nothing). Show the merged `repo` object, the action (`created`/`updated`/`unchanged`),
   the labels that will be created with their colours and descriptions, the shared-vs-per-user line
   (committed `repo` answers are shared; auto-create is per-user), and the pending consent value
   (AR #55). Ask for one confirmation.
10. **Write the config.** On confirmation, run `write-repo` (with `--create` only after the user
    agreed). The file is meant to be committed (FR-9).
11. **Create labels.** Only when integration is enabled, the write succeeded, and the
    `label-write` check passed: create the approved missing labels through `label create` (fixed
    colours/descriptions, AR #27). A failure is a warning; the config stands, and capture skips the
    missing label (AR #32).
12. **Write consent.** Only if the user changed it and the config write succeeded: `consent set`.
    A failure is a warning; the config stands. A declined or failed config write leaves consent
    unchanged (AR #58).
13. **Report.** Show what was written, the labels created/skipped, the consent state, and the next
    step (issue capture arrives with RD-09).

### Default labels and creation data (AR #10, #27)

| Kind | Default label | Colour | Description |
|------|---------------|--------|-------------|
| bug | `bug` | `d73a4a` | Something is not working |
| gap | `enhancement` | `a2eeef` | New capability or behavior |
| tech-debt | `tech-debt` | `fbca04` | Works now but is costly to change |
| task | `task` | `0075ca` | Chore or follow-up |
| provenance | `codeops` | `5319e7` | Tracked by CodeOps |

### Re-run (AR #8, #56)

Show the current `repo` settings and the stored consent value. Ask only the questions whose answers
change. Unchanged answers produce `action: "unchanged"` and no diff. Label creation runs only for
approved labels that are still missing.

### Output

```markdown
## Repo setup: <host>/<owner>/<name>

- **Provider:** github (<host>)
- **Issue repository:** <owner>/<name>
- **Push repository:** <owner>/<name>
- **Remote:** <name>
- **Visibility:** private | public | internal | unknown
- **Doctor:** <pass/warn/fail counts>
- **Enabled:** yes | no
- **Labels:** bug → `…`; gap → `…`; tech-debt → `…`; task → `…`; provenance → `…`
- **Priority labels:** critical → `…`; major → `…`; minor → `…` | none
- **Pin dashboard:** yes | no
- **Config:** `codeops/codeops.json` (<created|updated|unchanged>)
- **Created labels:** <list or none>; **Skipped:** <list or none>
- **Auto-create consent:** enabled | disabled | not asked (<why>)
```

### Error handling

| Error case | Handling |
|------------|----------|
| No provider / GitLab | Say no supported provider was found; write nothing; stop (AC-3) |
| Azure | Say Azure support arrives in 4.1.0; write nothing; stop |
| Missing CLI / not signed in | A failing doctor row that does not block; continue with discovered settings, skip mutations |
| Label list failure | Warn; use defaults/answers; continue |
| Label create failure | Warn; the config stands; capture skips the missing label |
| Invalid config outside `repo` | Show the schema errors; write nothing |
| Duplicate label answers | Re-ask until pairwise distinct |
| Declined label creation | Do not create it; the mapping stays; capture skips the absent label |
| Integration disabled | Write the mappings only; create nothing; no consent question |
| Consent file malformed | Warn; treat as no consent; tell the user to move it aside; `consent set` refuses until then |
| Consent write failure | Warn; the config stands; consent unchanged |
| Visibility unknown | Warn; skip the consent question |
| User declines the write | Nothing written; no labels; consent unchanged |

---

> **Workspace hygiene (non-negotiable):** put every temporary artifact this run creates in
> `$CODEOPS_TMPDIR` (fallback: the OS temp directory), never in the repository, and delete them all
> before reporting completion. Never delete user files, versioned artifacts, worktrees, or another
> session's temporary files. Full rules:
> [_shared/workspace-hygiene.md](../../_shared/workspace-hygiene.md)
