---
name: setup-repo
description: >-
  Use when the user wants to connect this repository's issue tracker and CI to CodeOps —
  "setup-repo", "connect the issue tracker", "enable issue capture", "turn on CI watching", "repo
  integration". Detects the provider, checks the CLI, maps labels, writes the committed `repo`
  config section, and records per-user consent. Not for issue capture or for CI watching itself.
---

# setup-repo — connect the repository to CodeOps

Repository integration is opt-in. `setup-repo` is the connection step: it detects the provider,
checks the tools, discovers the labels, asks only what it cannot discover, previews the exact
committed change, writes the non-secret `repo` section, and records the per-user auto-create
consent outside the repository. It is safe to re-run and never writes personal consent into the
shared config.

## Commands

- Adapter: `python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_repo.py" <command> --root .`
- Config helper: `python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_config.py" <command> --root .`

Every command prints one JSON object. The adapter prints `{ok, provider, result, error: {code,
message}, warnings}`; the config helper prints `{ok, errors, ...}`. `ok: false` is a stop: show
`error.message` and `warnings` for the adapter and `errors` for the helper, and write nothing
unless the flow below says the error is repairable.

## Flow

1. **Detect.** Run `python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_repo.py" detect --root .`. It
   returns the provider, host, issue and push repositories, the remotes as
   `[{name, host, repository}]` (`repository` is `owner/name`), the chosen `issueRemote`,
   visibility, the CLI version, and sign-in state. No remote URLs are returned.

   On Azure, say **Azure support arrives in 4.1.0** and **write nothing**; stop. Any other host
   continues to the remote and host questions below; the host question decides whether the provider
   is reachable.

2. **Remote choice.** Compare the remotes on `host/repository`. When `origin` and `upstream`
   disagree, ask which is the issue repository (recommended: `detect`'s choice); otherwise ask
   nothing. The git default is `upstream` when present, else `origin`.

   On a re-run, the stored `repo.remote` is the chosen remote when it exists in this clone; show
   it and persist it unless the user changes it — **never drop a stored remote** on a no-op
   re-run. When the stored remote is missing, warn, use the adapter's default-detection
   fallback, and keep the key derived from the detected issue repository.

   Rerun `detect --remote <name>` (plus `--host` when one is chosen) so the issue repository,
   visibility, and consent key use the chosen remote.

3. **Host / GHE.** Use the chosen remote's host. When it is neither `github.com` nor a known
   Azure host, ask exactly: *"Is this repository on GitHub Enterprise?"* (recommended: no).

   Skip the question only when the existing config has `repo.provider: github` and `repo.host`
   and the stored host equals the chosen remote's host (case-insensitive); otherwise ask or
   confirm. No means no supported provider was found: say so, write nothing, and stop — this keeps
   the exact GitLab message for a non-GitHub Enterprise host. Yes means ask for the bare host (no
   port), normalize it, and rerun `detect --host <host> --remote <name>`; `--host` implies
   `provider: github`.

4. **Doctor.** Run `python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_repo.py" doctor --format
   table --host <host> --remote <remote>` and show the table. A failing `cli-present` or
   `cli-version` row is a warning that does not block. A `repo-config` failure outside `repo`
   stops. A `label-write` warning disables label creation. The `issue-permission` row reports
   read access.

5. **Malformed repo repair.** When `codeops/codeops.json` has a malformed `repo`, use
   `label list --host <host> --remote <remote> --ignore-repo-config`; the flag ignores the
   `repo` section for context resolution. Any non-`repo` config error stops with the schema
   errors and writes nothing.

6. **Labels.** Run `label list` with the chosen `--host` and `--remote` (and
   `--ignore-repo-config` in the repair case). On a failure (rate limit, timeout, permission),
   warn and use the defaults and the user's answers; never block the config write — except an
   `unsupported-host` (Azure) result, which stops without writing.

   Ask for each kind (`bug`, `gap`, `tech-debt`, `task`) and the provenance label: an existing
   label or the default (`bug`, `enhancement`, `tech-debt`, `task`, `codeops`), with one
   recommendation each. If two of the five answers are equal, re-ask until they are **pairwise
   distinct**.

   Ask the priority question only when the repository has priority-looking labels
   (case-insensitive `critical|major|minor|p0|p1|p2|high|medium|low`, or a name containing
   `priority`). Map each severity by exact match first, then a fixed precedence (`critical` >
   `P0` > `high`; `major` > `P1` > `medium`; `minor` > `P2` > `low`). Write `priorityLabels`
   only when all three resolve (**all-or-none**) and show the recommended mapping.

7. **Other questions.** Ask whether the dashboard issue may be pinned (default no) and whether
   integration is enabled (default yes).

   On a private repository only, read the auto-create consent with
   `consent get --host <host> --owner <owner> --name <name>` (the owner and name come from the
   chosen issue repository), show the stored value, and ask whether to change it, recommending
   **no**. Do not write consent yet. When visibility is unknown, warn and skip the consent
   question; when integration is disabled, skip it too.

8. **Build the payload.** Write `$CODEOPS_TMPDIR/repo.json` with exactly `enabled`, `provider`,
   `host` (only for a non-`github.com` host), `remote`, `labels` (all five), `priorityLabels`
   (only when complete), and `pinDashboard`. Build one `label create` payload per approved
   missing label, with its `description`. No payload contains a URL, token, visibility, or
   issue number.

9. **Preview.** Run `write-repo --dry-run --payload "$CODEOPS_TMPDIR/repo.json"` (with
   `--create` when `codeops/` is absent; a dry run creates nothing). Show the merged `repo`
   object, the action (`created`/`updated`/`unchanged`), the labels that will be created with
   their colours and descriptions, the shared-vs-per-user line (the committed `repo` answers are
   shared; auto-create is per-user), and the pending consent value. Ask for one confirmation.

10. **Write the config.** On confirmation, run
    `write-repo --payload "$CODEOPS_TMPDIR/repo.json"` (with `--create` only after the user
    agreed). The file is meant to be committed.

11. **Create labels.** Only when integration is enabled, the config write succeeded, and the
    `label-write` check passed: create the approved missing labels through
    `label create --name <label> --color <hex> --payload <file>` with the fixed colours and
    descriptions. A failure is a warning; the config stands, and capture skips the missing label.

12. **Write consent.** Only if the user changed it and the config write succeeded, run
    `consent set --host <host> --owner <owner> --name <name> --value true|false`. A failure is a
    warning; the config stands. A declined or failed config write leaves consent unchanged.

13. **Report.** Show what was written, the labels created or skipped, the consent state, and the
    next step (issue capture arrives with a later change).

## Default labels and creation data

| Kind | Default label | Colour | Description |
|------|---------------|--------|-------------|
| bug | `bug` | `d73a4a` | Something is not working |
| gap | `enhancement` | `a2eeef` | New capability or behavior |
| tech-debt | `tech-debt` | `fbca04` | Works now but is costly to change |
| task | `task` | `0075ca` | Chore or follow-up |
| provenance | `codeops` | `5319e7` | Tracked by CodeOps |

## Re-run

Show the current `repo` settings with `python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_config.py"
read --root .` and the stored consent value. Ask only the questions whose answers change.
Unchanged answers produce `action: "unchanged"` and no diff. Label creation runs only for
approved labels that are still missing.

## Output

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

## Error handling

| Error case | Handling |
|------------|----------|
| No provider / GitLab | Say no supported provider was found; write nothing; stop |
| Azure | Stop after detect: say Azure support arrives in 4.1.0; write nothing (also when `label list` returns `unsupported-host`) |
| Missing CLI / not signed in | A failing doctor row that does not block; continue with the discovered settings and the local config write; skip label creation |
| Label list failure | Warn; use the defaults and the user's answers; continue |
| Label create failure | Warn; the config stands; capture skips the missing label |
| Invalid config outside `repo` | Show the schema errors; write nothing |
| Duplicate label answers | Re-ask until pairwise distinct |
| Declined label creation | Do not create it; the mapping stays; capture skips the absent label |
| Integration disabled | Write the mappings only; create nothing; no consent question |
| Consent file malformed | Warn; treat as no consent; tell the user to move it aside; `consent set` refuses until then |
| Consent write failure | Warn; the config stands; consent unchanged |
| Stored remote missing in this clone | Warn; use the adapter's fallback and the detected issue repository for consent |
| Visibility unknown | Warn; skip the consent question |
| User declines the write | Nothing written; no labels; consent unchanged |

---

> **Workspace hygiene (non-negotiable):** put every temporary artifact this run creates in
> the validated `$CODEOPS_TMPDIR` in the owning worktree's `codeops/tmp/<runtime-id>/`.
> Without ready runtime scratch, warn, continue output-only work and report file-backed steps
> unavailable; do not select an OS-temp fallback. Delete them
> all before reporting completion. Never delete user files, versioned artifacts, worktrees, or
> another session's temporary files. Full rules:
> [_shared/workspace-hygiene.md](../../_shared/workspace-hygiene.md).
