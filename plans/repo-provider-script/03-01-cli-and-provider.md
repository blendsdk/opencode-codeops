# CLI and Provider: Repo Provider Script

> **Document**: 03-01-cli-and-provider.md
> **Parent**: [Index](00-index.md)

## Overview

This document owns the script's command-line entry, the neutral JSON envelope, the exit codes,
provider/repository detection, `detect`, `doctor`, the `repo` config read, the payload file, the
per-command result shapes, the API allowlist, and the CLI safety rules. Pipeline and content-safety
details are in 03-03; issue operations are in 03-02.

## Architecture

One `scripts/codeops_repo.py` (RD-07 FR-1), Python 3.8+ standard library, invokes `gh` and `git`
through argument lists. It never calls a shell, never stores issues locally, and never re-implements
the provider. The `repo` section (RD-08) is read when present; RD-08 owns its schema and writer.

### Current Architecture
No provider adapter exists. `skills/github-issues/SKILL.md` calls `gh` directly. The nearest
patterns are `scripts/codeops_plan.py` (argparse/JSON/atomic writes) and
`scripts/codeops_worktree_snapshot.py` (`run_git` argv lists).

## Implementation Details

### Invocation and root (FR-1)

```text
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_repo.py" <command> [options] [--root <dir>]
```

`--root` defaults to `.`, is accepted before or after the subcommand (like `codeops_plan.py`), and
is resolved to the repository top level. The script runs on Python 3.8+ with the standard library
only; no package is added. A command run outside a git repository is `invalid-input`/exit 1.

### Envelope and exit codes (FR-2, FR-3)

Every successful command and every provider/validation error prints exactly one JSON object on
stdout:

```json
{"ok": true, "provider": "github", "result": {}, "error": null, "warnings": []}
```

A usage error (exit `2`) is the one exception (PF-025): argparse writes the `usage:` text to stderr
and no JSON object, so callers must use the exit code rather than parse stdout.

- `ok` is `false` whenever `error` is non-null; `provider` is `github`, `azure`, or `null`.
- The closed error codes are `no-provider`, `unsupported-host`, `cli-missing`, `not-authenticated`,
  `permission-denied`, `not-found`, `rate-limited`, `timeout-unknown`, `invalid-input`, `cli-error`.
- Exit codes: `0` ok; `1` error; `2` usage error; `3` skipped because a provider-requiring command
  has no usable provider (no CLI, not signed in, unsupported or unknown host, or the `--capture` path
  is disabled by `repo.enabled`); `4` a mutation timed out with an unknown outcome.
- `detect` and `doctor` are diagnostics: they always exit `0` with a report, including for Azure, an
  unknown host, a missing CLI, or a signed-out user (AR #9, PF-001). The diagnostics live in `result`
  and `warnings`; only commands that need the provider exit `3`.
- A `gh` exit `4` (its authentication error) is **not** the script's exit 4; it maps to
  `not-authenticated`/exit 3. Only a script-level mutation timeout sets exit 4.

### Activation: `enabled` and `--capture` (AR #9)

RD-08's `repo.enabled` gates automatic capture/CI, not the script. The shared mutating commands
(`issue create`, `issue comment`) accept `--capture`; when `--capture` is present and `repo.enabled`
is `false` or the `repo` section is absent, the command exits `3` with
`error.code = "no-provider"` and a warning naming `setup-repo` (PF-014). Explicit issue commands
(`issue get/list/search/find/update/link/close/reopen/pin/ref`, `label`, `advisory`, `scrub`,
`detect`, `doctor`) always run. The pipeline commands are always gated because they serve the
automatic CI watch; they do not take `--capture`. A missing `repo` section is not an error for
diagnostics: `detect`/`doctor` report the default (no integration) and explicit commands still run.

### Provider and repository detection (FR-4, FR-5)

1. The **issue repository** is the `upstream` remote when it exists, otherwise `origin`.
2. The **push repository** is the current branch's push remote: `branch.<b>.pushRemote`,
   `remote.pushDefault`, `branch.<b>.remote`, then `origin`.
3. Host rules: `github.com` (https or ssh) → `github`; `dev.azure.com/<org>/<project>/_git/<repo>`,
   `<org>.visualstudio.com`, or `ssh.dev.azure.com:v3/…` → `azure`; anything else → no provider.
4. The `repo` section may set `provider` (`github`|`azure`), `host` (GitHub Enterprise), and `remote`
   (the remote name for the **issue** repository only). `remote` must exist; a `provider`/`host`
   mismatch is `invalid-input`. The push repository is never taken from `remote`.
5. Every call is pinned: `-R HOST/OWNER/REPO` for `gh` commands and `--hostname HOST` for `gh api`
   and `gh auth status`. The script never inherits an ambient `GH_HOST`/`GH_REPO` for targeting.
6. Azure provider-requiring commands exit `3` with the warning "Azure DevOps support arrives in
   CodeOps 4.1.0"; `detect`/`doctor` exit `0` with the report and the same warning (FR-5, PF-001).
7. GitHub Enterprise: the runtime pinning works when a `host` is configured. The only writer,
   RD-08 `setup-repo`, must ask for the host before its no-provider stop; that is RD-08's change
   (AR #10, dependent risk). RD-07 does not assume a config already exists.

### `detect` (FR-6)

`result` (ordered keys):

```json
{"provider": "github", "host": "github.com", "issueRepository": "org/proj",
 "pushRepository": "me/fork", "visibility": "private",
 "cli": {"path": "/usr/bin/gh", "version": "2.103.0"}, "signedIn": true}
```

`visibility` is the **issue repository's** live visibility (`public`, `private`, `internal`); this is
the visibility RD-09 uses for the PUBLIC flag and auto-create consent. `detect` never fails because
of sign-in; a missing CLI is `cli-missing` in `warnings` with `signedIn: false`. A degraded `detect`
uses `null` for every unresolved field — `provider`, `host`, `issueRepository`, `pushRepository`,
`visibility`, and `cli` — never an empty object or an empty string (PF-016).

### `doctor` (FR-7; AR #8, #11)

`result` is `{"checks": [{"name": "...", "status": "pass|warn|fail", "detail": "..."}]}` in this
fixed order (PF-017):

| # | `name` | Data source | Status rule |
|---|--------|-------------|-------------|
| 1 | `cli-present` | `shutil.which("gh")` | `fail` when absent |
| 2 | `cli-version` | `gh --version` | `warn` when older than 2.103.0 |
| 3 | `signed-in` | `gh auth status --hostname HOST` | `warn` when signed out |
| 4 | `provider-supported` | remote + `repo.provider`/`host` | `warn` for Azure/unknown |
| 5 | `issue-repository` | detection | `fail` when unresolved |
| 6 | `push-repository` | detection | `fail` when unresolved |
| 7 | `visibility` | `GET /repos/{owner}/{repo}` (issue repo) | `warn` when unreadable |
| 8 | `issue-permission` | the same metadata `permissions` | `fail` when no read |
| 9 | `label:<name>` | `GET /labels` | one row per configured kind/provenance; `warn` when missing |
| 10 | `sub-issues` | `GET /issues/{n}` `sub_issues_summary` on the newest issue | `warn` when not probeable |
| 11 | `pin` | `gh issue pin --help` | `warn` when the CLI command is unavailable |
| 12 | `branch-rules` | `GET /rules/branches/{push-default}` | `warn` when unreadable |
| 13 | `repo-config` | `codeops/codeops.json` + schema | `warn` when absent; `fail` on an invalid non-`repo` key |

`doctor` exits `0` with the report; a `fail` row does not change `ok`. `--format table` does **not**
replace stdout: it adds a pre-rendered `result.table` string with columns `Check | Status | Detail`
in the same order. The RD-08 setup skill renders that table; the JSON envelope and AC-4 stay intact
(AR #8).

The schema check uses a small stdlib validator for the closed CodeOps subset (type, required,
additionalProperties, enum/const, minimum, minLength, pattern-free). It validates **every top-level
key except `repo`** against the committed `schemas/codeops-config.schema.json`, then reports a `repo`
section as an RD-08 extension warning, not a failure (PF-013). A missing `codeops/codeops.json` is a
`config-missing` warning, not a failure. This keeps doctor usable before RD-08 adds the `repo`
property to the schema; typos inside `repo` are not checked until RD-08 lands.

### `repo` config read (AR #10, #21)

The script reads `repo.enabled`, `repo.provider`, `repo.host`, `repo.remote`, and `repo.labels`
(`bug`, `gap`, `tech-debt`, `provenance`, …). It never writes the section. `doctor` reports a missing
`repo` section as a warning, not a failure. RD-08 owns the schema and the setup flow.

### Payload file and payload schemas (FR-8; Security)

Issue and comment **content** — the issue title, the issue/comment body, and a label description —
is payload-only. Filter label names (`issue list --label`), search text (`issue search --title`),
closed-set values (`--state`, `--reason`, `--color`), and label names/colors (`label create
--name`/`--color`) are validated control inputs and may appear on argv. No issue or comment body or
comment text is accepted on the script's argv (PF-002). The agent writes the payload into the
session temp directory; the script deletes nothing it did not create.

| Command | Required payload fields | Optional fields | Bounds |
|---------|-------------------------|-----------------|--------|
| `issue create` | `title`, `body`, `kind` | `path`, `labels` | `title` ≤ 256; `body` ≤ 60,000; `kind` is `bug\|gap\|tech-debt\|task`; `path` is repo-relative POSIX or `-`; `labels` ≤ 50, each ≤ 50 chars |
| `issue update` | at least one of `body`, `labels` | `title` (must equal the current title) | same bounds; the title is create-only |
| `issue comment` | `body` | — | `body` ≤ 60,000 |
| `issue close` | — | `body` (the closing comment) | `body` ≤ 60,000 |
| `issue find` | `kind`, `title` | `path` | `title` ≤ 256; `path` is repo-relative POSIX or `-` |
| `scrub` | any JSON object or string | — | ≤ 60,000 total characters, depth ≤ 8; every string value is scrubbed |
| `advisory draft` | `summary`, `description`, `severity`, `vulnerabilities` | — | see 03-02 |
| `label create` | — | `--name` (argv), `--color` (argv), `--payload` (`description`, scrubbed) | name ≤ 50; color is 6 hex; description ≤ 200 |

```json
{"title": "Parser drops trailing comments", "body": "…", "kind": "bug",
 "path": "src/parser/expression.ts", "labels": ["codeops", "bug"]}
```

Unknown top-level fields are `invalid-input` for the closed issue/comment/advisory payloads;
`scrub` deliberately accepts arbitrary bounded JSON so a caller can scrub a draft of any shape. The
payload is scrubbed where it is outbound (03-03); the file itself is not modified. `issue find`
applies the same scrub and normalization to the title before computing the fingerprint (03-03).

### Per-command result shapes (AR #12; PF-006)

`detect`:
`{provider:"github"|"azure"|null, host:string|null, issueRepository:string|null,
pushRepository:string|null, visibility:"public"|"private"|"internal"|null,
cli:{path:string, version:string}|null, signedIn:bool}`. A degraded diagnostic uses `null`, never an
empty object (PF-016).

`doctor`:
`{checks:[{name:string, status:"pass"|"warn"|"fail", detail?:string}], table?:string}`. `table` is
present only with `--format table`; its columns are `Check | Status | Detail` in the same order as
`checks` (PF-017).

| Command | `result` |
|---------|----------|
| `issue get` | `{issue:Issue, comments:[Comment], truncated:bool}` |
| `issue list` | `{items:[Issue], truncated:bool}` |
| `issue search` | `{items:[Issue], truncated:bool}` |
| `issue find` | `{match:{number:int, state:string, stateReason:string|null}|null}` |
| `issue create` | `{created:bool, match:{number,state,stateReason}|null, number?:int, url?:string, labelsDropped?:[string], labelsApplied?:bool}` |
| `issue update` / `comment` / `link` / `close` / `reopen` / `pin` | `{issue:{number:int,state:string,stateReason:string|null}, changed:bool}` |
| `issue ref` | `{ref:"#12"|"org/proj#12"}` |
| `label list` | `{items:[Label], truncated:false}` |
| `label create` | `{label:Label, created:bool, existing:bool}` |
| `pipeline list` | `{runs:[Run], truncated:bool}` |
| `pipeline status` / `watch` | `{runs:[Run], required:"rules"|"all"|"unknown", state:RunStatus, truncated:bool}`; `watch` adds `"timed-out"` to `state` |
| `pipeline logs` | `{jobs:[Job], fullLogPath:string|null, secretTypes?:[string], truncated:bool}` |
| `scrub` | `{payload:<redacted>, matches:[{type:string, action:"redacted"|"rewritten", location:string}], scrubbed:bool}` |
| `advisory draft` | `{ghsaId:string|null, url:string, state:"draft", existing:bool}` |

Item shapes (types and nullability are part of the contract):

| Type | Fields |
|------|--------|
| `Issue` | `number:int`, `state:"open"|"closed"`, `stateReason:string|null`, `title:string`, `body:string` (full in `issue get`; display slice ≤500 in `issue list`/`search`), `author:string`, `authorAssociation:string`, `external:bool`, `labels:[string]`, `url:string`, `createdAt:string`, `updatedAt:string` |
| `Comment` | `id:int`, `author:string`, `authorAssociation:string`, `body:string`, `external:true`, `createdAt:string`, `url:string` |
| `Run` | `id:int`, `name:string`, `status:RunStatus`, `conclusion:string|null`, `url:string`, `headSha:string`, `createdAt:string`, `required:bool` |
| `Job` | `id:int`, `name:string`, `status:"queued"|"running"|"completed"`, `conclusion:string|null`, `lines:[string]` |
| `Label` | `name:string`, `color:string`, `description:string` |
| `RunStatus` | `"queued"|"running"|"success"|"failure"|"cancelled"|"none"` |

Scalar results are wrapped (`{ref}`) and lists are wrapped with `truncated` so AC-4's five envelope
keys remain the only top level. `issue create` always reports `labelsApplied` and `labelsDropped`
when a label read-back happened; the fields are omitted only when no labels were requested.

### API allowlist (FR-21; AR #20, #27)

`gh api` is used only through an internal method+path template table: issues, issue comments,
sub-issues, pins, labels, branch rules, classic protection, Actions runs/jobs/logs/workflows,
repository metadata, commit check-runs/statuses, PR/head-branch lookups, security advisories, and
the fixed `SECURITY.md` contents paths. Numeric ids and refs are validated; owner and repository come
only from detection; no command exposes a generic API call. The exact template table is in 03-03.

### CLI safety (FR-20, FR-23)

Every `gh`/`git` call is an argument list, never a shell; no command is built from issue, comment,
log, or remote text. Remote URLs in output and passed-through `gh` stderr have embedded credentials
(`https://user:token@…`) replaced before printing. `GH_TOKEN`/`GH_HOST`/`GH_REPO` are not used for
targeting.

## Error Handling

| Error Case | Handling | Exit |
|------------|----------|------|
| Not a git repository / invalid payload / provider-host mismatch | `invalid-input` | 1 |
| Provider-requiring command with no provider (no CLI, not signed in, unsupported/unknown host) | `no-provider`/`cli-missing`/`not-authenticated`/`unsupported-host` | 3 |
| `detect`/`doctor` with no provider, Azure, or unknown host | report + `cli-missing`/`unsupported-host` warning | 0 |
| `--capture` with `repo.enabled: false` or no `repo` section | `no-provider` + `setup-repo` warning | 3 |
| Azure remote | provider-requiring commands exit 3 with the 4.1.0 warning; `detect`/`doctor` exit 0 with `provider: "azure"` | 3 / 0 |
| Permission (including SAML 403) | `permission-denied` | 1 |
| Not found | `not-found` | 1 |
| Rate limit (429 or rate-limit 403) | retry 2×, then `rate-limited` | 1 |
| Read timeout (60 s) | `cli-error` | 1 |
| Mutation timeout (60 s, unknown outcome) | `timeout-unknown` | 4 |
| Malformed provider output | `cli-error` with the sanitized first stderr line | 1 |
| Usage error | argparse `usage:` | 2 |

## Compatibility

Python 3.8+: `from __future__ import annotations`; no `removeprefix`, `is_relative_to`, `zoneinfo`,
or match statements. The README requires Bash; Windows native is out of scope. The smoke-verified
`gh` is 2.103.0; older versions run with a `doctor` warning. The registry-free script writes no
repository files.

## Testing Requirements

- Spec: the ST cases in 07 (provider/detect/doctor, envelope, exit, `--capture`, GHE, payload,
  schema validator, rate limits, scrubbing, credentials).
- Impl: the fake `gh`/`git` argv, the host pinning, the schema validator's closed subset, the
  `result` shapes, the scrub types/entropy, the timeout/backoff clock seam.
