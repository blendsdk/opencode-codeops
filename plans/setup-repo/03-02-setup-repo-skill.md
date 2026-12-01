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

### Proposed Changes
One new skill directory with one `SKILL.md`. The installer and the description guard pick it up from
`skills/` with no list edit. It calls only the existing provider adapter and the new config helper.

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
  config section, and records per-user consent. Not for capturing issues (use the issues skill) or
  for CI watching itself.
---
```

The description satisfies `scripts/skill-descriptions.spec.test.mjs` (trigger form, ≤500 characters).

## Flow (AR #8, #19, #20, #32, #35, #44, #45, #55)

1. **Detect.** Run
   `python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_repo.py" detect --root .`. It returns the
   provider, host, issue and push repositories, the remote list, visibility, CLI version, and
   sign-in state.
2. **Unknown host.** When the host is neither `github.com` nor a known Azure host, ask exactly:
   *“Is this repository on GitHub Enterprise?”* (recommended: no). No → say no supported provider
   was found, write nothing, stop (AC-3). Yes → ask for the bare host, validate it with the helper’s
   host pattern, and rerun `detect --host <host>`.
3. **Remote choice.** When `origin` and `upstream` disagree, ask which remote is the issue
   repository (recommended: `detect`’s choice) and pass `--remote <name>` to the next commands. Do
   not ask when they agree.
4. **Doctor.** Run `doctor --format table` (with the chosen `--host`/`--remote`); show the table. A
   failing row is reported with its remedy; a missing CLI or sign-in is a warning, not a stop
   (AR #51). A `pull`-only permission is a warning and disables label creation (AR #44).
5. **Malformed repo repair.** If `codeops/codeops.json` has a malformed `repo`, run the discovery
   commands with `--ignore-repo-config`; any other config error stops with the schema errors and
   writes nothing (AR #52).
6. **Labels.** Run `label list`. On a failure (rate limit, timeout, permission), warn and fall back
   to the defaults and the user’s answers; never block the config write (AR #51). Ask for each kind
   (`bug`, `gap`, `tech-debt`, `task`) and the provenance label: an existing label or the default
   (`bug`, `enhancement`, `tech-debt`, `task`, `codeops`). Show one recommendation per question.
   Ask the priority question only when the repository has priority-looking labels: a case-insensitive
   name matching `critical|major|minor|p0|p1|p2|high|medium|low` or containing `priority`. Map
   `critical`/`major`/`minor` to the best match; write `priorityLabels` only when all three resolve
   (all-or-none, AR #26). Warn when two of the five labels are the same (AR #54).
7. **Other questions.** Whether the dashboard issue may be pinned (default no); whether integration
   is enabled (default yes); and, on a private repository only, the auto-create consent:
   `consent get` first, show the stored value with a recommended “no”, ask, and `consent set` only
   on a change (AR #45). Skip the consent question when integration is disabled; on a public or
   internal repository it is never shown.
8. **Preview.** Show the merged `repo` object, the action (`created`/`updated`/`unchanged`) from
   `write-repo --dry-run`, the labels that will be created with their colours and descriptions, and
   one line naming the committed answers as shared and auto-create as per-user (AR #55). Ask for one
   confirmation.
9. **Write.** On confirmation, run `write-repo` (with `--create` only after the user agrees to create
   an absent `codeops/`). The file is meant to be committed (FR-9).
10. **Create labels.** Only when integration is enabled and the permission check passed: create the
    approved missing labels through `label create` (fixed colours and descriptions, AR #27). A
    failure is a warning; the config stands and capture skips the missing label (AR #32).
11. **Report.** Show what was written, which labels were created, which were skipped, the consent
    state, and the next step (issue capture arrives with RD-09).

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
- **Remote:** <origin|upstream|<name>>
- **Visibility:** private | public | internal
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

| Error Case | Handling |
|------------|----------|
| No provider / GitLab | Say no supported provider was found; write nothing; stop (AC-3) |
| Azure | Say Azure support arrives in 4.1.0; write nothing; stop |
| Missing CLI / not signed in | Doctor warning; continue with discovered settings, skip mutations |
| Label list failure | Warn; use defaults/answers; continue |
| Label create failure | Warn; the config stands; capture skips the missing label |
| Invalid config outside `repo` | Show the schema errors; write nothing |
| Declined label creation | Do not create it; the mapping stays; capture skips the absent label |
| Integration disabled | Write the mappings only; create nothing; no consent question |
| User declines the write | Nothing written; nothing created |

---

> **Workspace hygiene (non-negotiable):** put every temporary artifact this run creates in
> `$CODEOPS_TMPDIR` (fallback: the OS temp directory), never in the repository, and delete them all
> before reporting completion. Never delete user files, versioned artifacts, worktrees, or another
> session's temporary files. Full rules:
> [_shared/workspace-hygiene.md](../../_shared/workspace-hygiene.md)
