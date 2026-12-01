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

Every command prints exactly one JSON object on stdout:

```json
{"ok": true, "provider": "github", "result": {}, "error": null, "warnings": []}
```

- `ok` is `false` whenever `error` is non-null; `provider` is `github`, `azure`, or `null`.
- The closed error codes are `no-provider`, `unsupported-host`, `cli-missing`, `not-authenticated`,
  `permission-denied`, `not-found`, `rate-limited`, `timeout-unknown`, `invalid-input`, `cli-error`.
- Exit codes: `0` ok; `1` error; `2` usage error; `3` skipped because no usable provider (no CLI,
  not signed in, unsupported or unknown host, or the `--capture` path is disabled by `repo.enabled`);
  `4` a mutation timed out with an unknown outcome.
- `detect` and `doctor` exit `0` whenever they produce a report, even when `gh` is missing or the user
  is not signed in (AC-3); the diagnostics live in `result` and `warnings`.
- A `gh` exit `4` (its authentication error) is **not** the script's exit 4; it maps to
  `not-authenticated`/exit 3. Only a script-level mutation timeout sets exit 4.

### Activation: `enabled` and `--capture` (AR #9)

RD-08's `repo.enabled` gates automatic capture/CI, not the script. The shared mutating commands
(`issue create`, `issue comment`) and the pipeline commands accept `--capture`; when `--capture` is
present and `repo.enabled` is `false`, the command exits `3` with `error.code = "no-provider"` and a
warning naming `setup-repo`. Explicit issue commands (`issue get/list/search/find/update/link/close/
reopen/pin/ref`, `label`, `advisory`, `scrub`, `detect`, `doctor`) always run. The pipeline commands
are always gated because they serve the automatic CI watch. A missing `repo` section is not an error:
`detect`/`doctor` report the default (no integration) and explicit commands still run.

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
6. Azure exits `3` with the warning "Azure DevOps support arrives in CodeOps 4.1.0" (FR-5).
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
of sign-in; a missing CLI is `cli-missing` in `warnings` with `signedIn: false`.

### `doctor` (FR-7; AR #8, #11)

`result` is `{"checks": [{"name": "...", "status": "pass|warn|fail", "detail": "..."}]}` in a fixed
order: CLI present/version; signed in; remote resolved/provider supported; issue and push
repositories; visibility; permission on the issue repository; each configured kind and provenance
label present or missing; sub-issue support; pin support; branch rules readable; `repo` config valid
against the schema. `doctor` exits `0` with the report; a `fail` row does not change `ok`.

`--format table` does **not** replace stdout: it adds a pre-rendered `result.table` string. The RD-08
setup skill renders that table; the JSON envelope and AC-4 stay intact (AR #8).

The schema check uses a small stdlib validator for the closed CodeOps subset (type, required,
additionalProperties, enum/const, minimum, minLength, pattern-free). It validates the whole committed
`codeops/codeops.json`; a `repo` section is reported as an RD-08 extension warning, not a failure
(AR #4, #11).

### `repo` config read (AR #10, #21)

The script reads `repo.enabled`, `repo.provider`, `repo.host`, `repo.remote`, and `repo.labels`
(`bug`, `gap`, `tech-debt`, `provenance`, …). It never writes the section. `doctor` reports a missing
`repo` section as a warning, not a failure. RD-08 owns the schema and the setup flow.

### Payload file (FR-8; Security)

Every text-bearing command reads a JSON payload from `--payload <file>`; no title, body, label, or
comment is accepted on argv. The agent writes the payload into the session temp directory; the script
deletes nothing it did not create.

```json
{"title": "Parser drops trailing comments", "body": "…", "kind": "bug",
 "path": "src/parser/expression.ts", "labels": ["codeops", "bug"]}
```

Bounds: `title` ≤ 256 characters, `body` ≤ 60,000 characters, labels ≤ 50 entries, each ≤ 50
characters; unknown top-level fields are `invalid-input`. The payload is scrubbed where it is
outbound (03-03); the file itself is not modified.

### Per-command result shapes (AR #12)

| Command | `result` |
|---------|----------|
| `detect` | `{provider, host, issueRepository, pushRepository, visibility, cli:{path,version}, signedIn}` |
| `doctor` | `{checks:[{name,status,detail?}], table?}`; `table` only with `--format table` |
| `issue get` | `{issue:{…}, comments:[{…, external:true}]}` (03-02) |
| `issue list` | `{items:[…], truncated:bool}` (03-02) |
| `issue search` | `{items:[…], truncated:bool}` (03-02) |
| `issue find` | `{match:{number,state,stateReason}|null}` (03-02) |
| `issue create` | `{created:bool, match:{number,state,stateReason}|null, number?, url?}` (03-02) |
| `issue update` / `comment` / `link` / `close` / `reopen` / `pin` | `{issue:{number,state,stateReason}, changed:bool}` (03-02) |
| `issue ref` | `{ref:"#12"|"org/proj#12"}` (03-02) |
| `label list` | `{items:[…], truncated:false}` (03-02) |
| `pipeline list` / `status` / `watch` | `{runs:[…], required:"rules"|"all"|"unknown", state:…}` (03-03) |
| `pipeline logs` | `{jobs:[{name, lines:[…]}], fullLogPath, truncated:bool}` (03-03) |
| `scrub` | `{payload:<redacted>, matches:[{type,location}], scrubbed:bool}` (03-03) |
| `advisory draft` | `{number, url, state:"draft"}` (03-02) |

Scalar results are wrapped (`{ref}`) and lists are wrapped with `truncated` so AC-4's five envelope
keys remain the only top level.

### API allowlist (FR-21; AR #20, #27)

`gh api` is used only through an internal method+path template table: issues, issue comments,
sub-issues, pins, labels, branch rules, classic protection, Actions runs/jobs/logs/workflows,
repository metadata, commit check-runs/statuses, and security advisories. Numeric ids are validated;
owner and repository come only from detection; no command exposes a generic API call. The exact
template table is in 03-03.

### CLI safety (FR-20, FR-23)

Every `gh`/`git` call is an argument list, never a shell; no command is built from issue, comment,
log, or remote text. Remote URLs in output and passed-through `gh` stderr have embedded credentials
(`https://user:token@…`) replaced before printing. `GH_TOKEN`/`GH_HOST`/`GH_REPO` are not used for
targeting.

## Error Handling

| Error Case | Handling | Exit |
|------------|----------|------|
| Not a git repository / invalid payload / provider-host mismatch | `invalid-input` | 1 |
| No provider (no CLI, not signed in, unsupported/unknown host) | `no-provider`/`cli-missing`/`not-authenticated`/`unsupported-host` | 3 |
| `--capture` with `repo.enabled: false` | `no-provider` + `setup-repo` warning | 3 |
| Azure remote | `unsupported-host` + 4.1.0 warning | 3 |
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
  schema validator).
- Impl: the fake `gh`/`git` argv, the host pinning, the schema validator's closed subset, the
  `result` shapes.
