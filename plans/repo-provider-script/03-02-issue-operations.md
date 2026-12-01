# Issue Operations: Repo Provider Script

> **Document**: 03-02-issue-operations.md
> **Parent**: [Index](00-index.md)

## Overview

This document owns the issue read and write commands, the REST trust path, the fingerprint and
idempotent create, the label/provenance resolution, the duplicate target, `issue ref`, and the
private security advisory draft. The envelope, exit codes, detection, payload bounds, and allowlist
are in 03-01; the scrub detector and the log handling are in 03-03.

## Architecture

Issue reads use the REST issues endpoint rather than `gh issue list --json`, because the trust field
`author_association` is only exposed by REST. Writes use `gh issue …` subcommands where they exist and
`gh api` through the 03-01 allowlist where they do not. Every text input arrives in a payload file.

## Implementation Details

### Issue read path (FR-8, FR-13, FR-14, FR-16; AR #13, #14)

- `issue list` / `issue get` call `GET /repos/{owner}/{repo}/issues` with `state`, `labels`,
  `assignee`, `author`, `milestone`, `since`, and `per_page=100`, walking pages explicitly.
  Pull-request results (`pull_request` key) are filtered out.
- `author_association` is mapped to `external: true` unless it is `OWNER`, `MEMBER`, or
  `COLLABORATOR`; comments are always `external: true` (FR-14, AC-13).
- `issue list` returns at most 200 issues; the title and the first 500 characters of each body are
  returned, with `truncated: true` when clipped. `--full`/`--page` request more.
- `issue find` and the dashboard-marker lookup scan **full bodies** (not the 500-character display
  slice) because the fingerprint is the last body line and RD-09's marker may be at the end
  (AR #14).
- `issue get` returns the issue plus its comments; comments are fetched through the comments endpoint
  with the same `external: true` rule and a per-issue cap (default 100; `--full` for more).
- `issue search --title <text>` lists open and closed issues through the regular listing (not the
  search API) and matches the title locally; it returns `{items, truncated}` with the same fields as
  `issue list` (AR #24).
- `issue find --payload <file>` reads `kind`, `title`, and `path` from the payload, never argv
  (AR #26). `issue ref <n>` returns `#n` when the issue and push repositories are the same and
  `owner/repo#n` otherwise.

### Fingerprint (FR-12, FR-13; AR #21, #25)

`v1:` + the first 16 hex characters of SHA-256 over `kind + "\n" + normalized title + "\n" + path`,
where the title is lower-cased with runs of non-alphanumeric characters collapsed to one space and
trimmed, and the path is the repository-relative POSIX primary path or `-`. The body carries the
last line `<!-- codeops:fp=v1:<16 hex> -->`.

- The fingerprint is computed over the **final scrubbed/normalized** title and the repo-relative
  path (03-03), so a second run computes the same value.
- `issue create` first lists issues carrying the provenance label in all states, newest first, up to
  1,000, and matches fingerprints locally. If a match exists, nothing is created and the result is
  `{"created": false, "match": {number, state, stateReason}}`; otherwise one create call carries
  `--body-file` and the result is `{"created": true, "number", "url"}`.
- A duplicate closed with a `Duplicate of #N` marker is followed to `#N` one hop; cycles stop with a
  warning.
- `issue update` treats the title as create-only. Body edits preserve the fingerprint line; a full
  body replacement re-appends the existing line. If the title must change, the caller creates a new
  issue and closes the old one as duplicate (AR #25).

### Labels and provenance (FR-9; AR #21)

`issue create` reads `repo.labels` when present: the `kind` maps to its configured label and the
`provenance` label is added. A label whose mapping is missing or marked declined is not applied.
After create, the script reads the issue back:

- If the provenance or kind label was dropped (the token lacks push/triage, common on a fork's
  upstream), the result carries `labelsDropped: [label…]`, a warning, and `labelsApplied: false`.
  Fingerprint lookup widens to the full-body marker scan so the unlabeled issue is still found, and
  auto-create/dashboard callers skip the label-based path (RD-09/RD-10 own the consent decision).
- A label read-back mismatch without a dropped label is `cli-error` with the issue number.

`label list` paginates fully (the `gh` default of 30 is not a cap); `label create` is used by RD-08
and returns the existing label as a warning when present.

### Mutations and exit 4 (FR-8, FR-9; AR #32)

- `issue create` is safe to retry after exit 4: the fingerprint lookup finds the issue if GitHub
  accepted the create.
- `issue close`, `reopen`, and `pin` reconcile by reading the current state; an already-satisfied
  state is a success with `changed: false`.
- `issue comment` and `issue update` append a deterministic hidden marker
  (`<!-- codeops:op=<v1:16 hex> -->`) derived from the payload and target; before a retry the script
  scans the issue/comments for the marker or an exact body match, and does not post twice.
- `advisory draft` uses the same kind of marker so a timed-out create can be reconciled (AR #23).

### Issue commands (FR-8)

| Command | Mutation | Notes |
|---------|----------|-------|
| `issue get <n>` | no | issue + comments; trust flags |
| `issue list [--label] [--state] [--page]` | no | 200/500 display caps; PRs filtered |
| `issue search --title <text>` | no | open+closed listing; local title match |
| `issue find --payload <file>` | no | fingerprint lookup; full-body fallback |
| `issue create --payload <file>` | yes | fingerprint; labels; idempotent |
| `issue update <n> --payload <file>` | yes | body/labels; title create-only; fingerprint preserved |
| `issue comment <n> --payload <file>` | yes | scrubbed; marker; exit-4 reconciliation |
| `issue link --parent <n> --child <m>` | yes | sub-issue link |
| `issue close <n> --reason completed\|not-planned\|duplicate [--duplicate-of <n>] [--payload]` | yes | `Duplicate of #N` marker |
| `issue reopen <n>` / `issue pin <n>` / `issue ref <n>` | reopen/pin yes; ref no | state/ref |
| `label list` / `label create --name --color --description` | create yes | setup only |
| `advisory draft --payload <file>` | yes | private draft; POST only |

### Duplicate target (FR-8, FR-13; AR #17)

`issue close --reason duplicate` requires `--duplicate-of <n>` (a positive integer in the same issue
repository). It passes the native `gh issue close --duplicate-of` and also writes a deterministic
`Duplicate of #N` comment so FR-13's follow has a stable marker even where the REST response does not
expose the target. A missing target is `invalid-input`; a target equal to the issue is rejected.

### Security advisory (FR-22; AR #23)

`advisory draft --payload <file>` accepts a closed payload: `summary` (≤ 1,024),
`description` (≤ 65,535), `severity` (`low`|`moderate`|`high`|`critical`), and `vulnerabilities`
(each `{ecosystem, package_name, vulnerable_version_range, patched_version?}`). No `state`,
`published_at`, or GHSA id is accepted. It calls only
`POST /repos/{owner}/{repo}/security-advisories` (a private draft); it never PATCHes or publishes.
The summary and description are scrubbed; the vulnerability fields are not path-scrubbed (they are
structured data). A `403` (including SAML enforcement) is `permission-denied` with the issue
repository's `SECURITY.md` path when present; `404`/unsupported is `not-found` with the same path. The
target repository is the **issue repository** (AR #16); the script never silently drafts on a fork,
and it never drafts a public advisory. A deterministic draft marker supports exit-4 reconciliation.

## Error Handling

| Error Case | Handling | Exit |
|------------|----------|------|
| Issue/comment not found | `not-found` | 1 |
| Missing push/triage (labels dropped on a fork) | `labelsDropped`, warning, full-body fallback | 0 |
| Label read-back mismatch (not dropped) | `cli-error` with the issue number | 1 |
| Missing/invalid `--duplicate-of`, target equals the issue | `invalid-input` | 1 |
| `issue update` with a changed title | `invalid-input` — the title is create-only | 1 |
| Advisory 403 (including SAML) | `permission-denied` + `SECURITY.md` path | 1 |
| Advisory 404/unsupported | `not-found` + `SECURITY.md` path | 1 |
| Advisory payload has publication fields or missing vulnerabilities | `invalid-input` | 1 |
| Create/comment/update timed out (unknown outcome) | `timeout-unknown`; re-read/marker reconciliation before retry | 4 |

## Testing Requirements

- Spec: the ST cases in 07 (REST trust, caps, fingerprint, idempotent create, labels, duplicate,
  update, find payload, search, advisory).
- Impl: the fake `gh`/`git` argv, the label-drop path, the duplicate chain/cycle, the advisory
  payload validator, the marker reconciliation.
