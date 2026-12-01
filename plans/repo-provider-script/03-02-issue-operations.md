# Issue Operations: Repo Provider Script

> **Document**: 03-02-issue-operations.md
> **Parent**: [Index](00-index.md)

## Overview

This document owns the issue read and write commands, the REST trust path, the fingerprint and
idempotent create, the label/provenance resolution, the duplicate target, `issue ref`, and the
private security advisory draft. The envelope, exit codes, detection, payload bounds, and allowlist
are in 03-01; the scrub detector and the log handling are in 03-03.

## Architecture

Issue reads use the REST issues endpoint rather than `gh issue list --json`, because `gh issue list`
and `gh issue view` do not expose `author_association`; `gh search issues --json` does, but the search
API lags and cannot page the full issue list, so REST remains the source (PF-023). Writes use
`gh issue …` subcommands where they exist and `gh api` through the 03-01 allowlist where they do not.
Every issue/comment text input arrives in a payload file (03-01, PF-002).

## Implementation Details

### Issue read path (FR-8, FR-13, FR-14, FR-16; AR #13, #14)

- `issue list` calls `GET /repos/{owner}/{repo}/issues` with `state`, `labels`, `page`, and
  `per_page=100`, walking pages explicitly; `issue get` calls `GET /repos/{owner}/{repo}/issues/{n}`
  (PF-024). Pull-request results (`pull_request` key) are filtered out.
- `author_association` is mapped to `external: true` unless it is `OWNER`, `MEMBER`, or
  `COLLABORATOR`; comments are always `external: true` (FR-14, AC-13).
- `issue list` returns at most 200 issues; the title and the first 500 characters of each body are
  returned, with `truncated: true` when clipped. `--page` fetches the next 100-issue page; `--full`
  raises the display ceiling to 1,000 issues and 2,000 body characters (PF-018).
- `issue find` scans **full bodies** (not the 500-character display slice) because the fingerprint
  is the last body line (AR #14). `issue get` returns the full body, so a caller's marker lookup
  (RD-09 owns the dashboard marker) can scan it; RD-07 has no dashboard command (PF-019).
- `issue get` returns the issue plus its comments; comments are fetched through the comments endpoint
  with the same `external: true` rule and a per-issue cap (default 100; `--full` up to 1,000)
  (PF-018).
- `issue search --title <text>` lists open and closed issues through the regular listing (not the
  search API) and matches the title locally; the search text is a validated control input on argv,
  and it is scrubbed/normalized before matching so it compares against the stored (scrubbed) titles
  (PF-002, PF-015). It returns `{items, truncated}` with the same fields as `issue list` (AR #24).
- `issue find --payload <file>` reads `kind`, `title`, and `path` from the payload, never argv
  (AR #26); the title and path are scrub-transformed before the fingerprint is computed, even though
  the payload is not sent (PF-015). `issue ref <n>` returns `#n` when the issue and push repositories
  are the same and `owner/repo#n` otherwise.

### Fingerprint (FR-12, FR-13; AR #21, #25)

`v1:` + the first 16 hex characters of SHA-256 over `kind + "\n" + normalized title + "\n" + path`,
where the title is lower-cased with runs of non-alphanumeric characters collapsed to one space and
trimmed, and the path is the repository-relative POSIX primary path or `-`. The body carries the
last line `<!-- codeops:fp=v1:<16 hex> -->`.

- The fingerprint is computed over the **final scrubbed/normalized** title and the repo-relative
  path (03-03), so a second run computes the same value. `issue create`, `issue find`, and `issue
  update` all apply the same scrub + normalization transform, even when the payload is not sent
  (PF-015).
- `issue create` first performs the idempotency lookup: it lists issues carrying the provenance
  label in all states, newest first, up to 1,000, and **also** lists the newest unlabeled issues when
  the label is absent/declined or the user lacks push/triage on the issue repository; it scans full
  bodies for the fingerprint. The union is used before every retry, so a timed-out create whose
  label was dropped on a fork is still found (PF-003). If a match exists, nothing is created and the
  result is `{"created": false, "match": {number, state, stateReason}}`; otherwise one create call
  carries `--body-file` and the result is `{"created": true, "number", "url"}`.
- A duplicate closed with a `Duplicate of #N` marker is followed one hop. The marker may sit in the
  issue body or in a closing comment (the close command writes a comment); a self-reference or an
  already-visited target stops with a warning.
- `issue update` treats the title as create-only. Body edits preserve the fingerprint line; a full
  body replacement strips any existing fingerprint line and re-appends exactly one. If the title must
  change, the caller creates a new issue and closes the old one as duplicate (AR #25).

### Labels and provenance (FR-9; AR #21)

`issue create` reads `repo.labels` when present: the `kind` maps to its configured label and the
`provenance` label is added. The payload `labels` are added to the mapped labels; duplicates are
removed (PF-018). A label whose mapping is missing or marked declined is not applied. After create,
the script reads the issue back:

- If the provenance or kind label was dropped (the token lacks push/triage, common on a fork's
  upstream), the result carries `labelsDropped: [label…]`, a warning, and `labelsApplied: false`.
  The idempotency lookup already uses the label-agnostic union (PF-003), so the unlabeled issue is
  still found; auto-create/dashboard callers skip the label-based path (RD-09/RD-10 own the consent
  decision).
- A label read-back mismatch without a dropped label is `cli-error` with the issue number.

`issue update` treats the payload `labels` as the desired final set: it reads the current labels and
computes `--add-label`/`--remove-label`; payload labels are explicit and need not be in
`repo.labels` (PF-018). `label list` paginates fully (the `gh` default of 30 is not a cap);
`label create` is used by RD-08, scrubs the payload `description`, and returns the existing label as
a warning when present (PF-012).

### Mutations and exit 4 (FR-8, FR-9; AR #32)

- `issue create` is safe to retry after exit 4: the label-agnostic fingerprint lookup (PF-003)
  finds the issue if GitHub accepted the create.
- `issue close`, `reopen`, `pin`, and `link` reconcile by reading the current state; an
  already-satisfied state is a success with `changed: false`. `issue link` uses
  `gh issue edit <parent> --add-sub-issue <child>` and reads `GET /issues/{parent}/sub_issues` for
  reconciliation (PF-012, PF-018).
- `issue comment` appends a deterministic hidden marker (`<!-- codeops:op=<v1:16 hex> -->`) derived
  from the payload and target; before a retry the script scans the issue comments for the marker or
  an exact body match, and does not post twice. `issue update` is idempotent by comparing the target
  body and label set instead (a marker would pollute the editable body); a repeated update makes no
  change.
- `advisory draft` appends a deterministic marker to the description; the marker covers the summary,
  description, severity, and vulnerability list, so a corrected retry is not mistaken for the
  earlier draft. Before a retry it lists `GET /security-advisories?state=draft` and scans the
  descriptions for the marker, so a timed-out create is reconciled and reported as
  `existing: true` (AR #23, PF-005).
- `issue pin` uses `gh issue pin <n>`; the REST API has no issue-pin endpoint. An "already pinned"
  response is a successful no-op with `changed: false`.

### Issue commands (FR-8)

| Command | Mutation | Notes |
|---------|----------|-------|
| `issue get <n>` | no | full body + comments; trust flags; comments capped at 100 (`--full` 1,000) |
| `issue list [--label] [--state] [--page] [--full]` | no | 200/500 display caps (`--full` 1,000/2,000); PRs filtered |
| `issue search --title <text>` | no | open+closed listing; local title match on the scrubbed text |
| `issue find --payload <file>` | no | fingerprint lookup; full-body scan; label-agnostic union |
| `issue create --payload <file>` | yes | fingerprint; payload + mapped labels; idempotent |
| `issue update <n> --payload <file>` | yes | body/labels; title create-only; fingerprint preserved |
| `issue comment <n> --payload <file>` | yes | scrubbed; marker; exit-4 reconciliation |
| `issue link --parent <n> --child <m>` | yes | `gh issue edit <parent> --add-sub-issue <m>`; already linked → `changed:false` |
| `issue close <n> --reason completed\|not-planned\|duplicate [--duplicate-of <n>] [--payload]` | yes | `not-planned` maps to `gh`'s `not planned`; `Duplicate of #N` marker |
| `issue reopen <n>` / `issue pin <n>` / `issue ref <n>` | reopen/pin yes; ref no | state/ref; reopen/pin reconcile |
| `label list` / `label create --name --color --payload <file>` | create yes | setup only; payload description scrubbed; existing label → warning |
| `advisory draft --payload <file>` | yes | private draft; POST only; API field mapping; `ghsaId` result; marker in description |

### Duplicate target (FR-8, FR-13; AR #17)

`issue close --reason duplicate` requires `--duplicate-of <n>` (a positive integer in the same issue
repository). It passes the native `gh issue close --duplicate-of` and also writes a deterministic
`Duplicate of #N` comment so FR-13's follow has a stable marker even where the REST response does not
expose the target. A missing target is `invalid-input`; a target equal to the issue is rejected.

### Security advisory (FR-22; AR #23)

`advisory draft --payload <file>` accepts a closed payload: `summary` (≤ 1,024),
`description` (≤ 65,535), `severity` (`low`|`medium`|`high`|`critical`), and `vulnerabilities`
(each `{package: {name, ecosystem}, vulnerable_version_range, patched_versions?}`), matching the
GitHub repository-advisory API's field names and enum (PF-005). No `state`, `published_at`, or GHSA
id is accepted. It calls only `POST /repos/{owner}/{repo}/security-advisories` (a private draft); it
never PATCHes or publishes. The summary and description are scrubbed; the vulnerability fields are
not path-scrubbed (they are structured data). A `403` (including SAML enforcement) is
`permission-denied` with the issue repository's `SECURITY.md` path when present; `404`/unsupported is
`not-found` with the same path. The path check tries `SECURITY.md`, `.github/SECURITY.md`, and
`docs/SECURITY.md` through the fixed contents templates; an unreadable path is reported without
failing the command. A `422` is `invalid-input`. The target repository is the **issue repository**
(AR #16); the script never silently drafts on a fork, and it never drafts a public advisory. A
deterministic marker appended to the description supports exit-4 reconciliation: the script lists
`GET /security-advisories?state=draft` and returns `existing: true` when the marker is present.

## Error Handling

| Error Case | Handling | Exit |
|------------|----------|------|
| Issue/comment not found | `not-found` | 1 |
| Missing push/triage (labels dropped on a fork) | `labelsDropped`, warning, label-agnostic union lookup | 0 |
| Label read-back mismatch (not dropped) | `cli-error` with the issue number | 1 |
| Missing/invalid `--duplicate-of`, target equals the issue | `invalid-input` | 1 |
| `--reason` is outside `completed\|not-planned\|duplicate` | `invalid-input` | 1 |
| `issue link` with an already-linked child | `changed: false` | 0 |
| `issue update` with a changed title | `invalid-input` — the title is create-only | 1 |
| Advisory 403 (including SAML) | `permission-denied` + `SECURITY.md` path | 1 |
| Advisory 404/unsupported | `not-found` + `SECURITY.md` path | 1 |
| Advisory 422 (invalid fields) | `invalid-input` | 1 |
| Advisory payload has publication fields or missing vulnerabilities | `invalid-input` | 1 |
| Create/comment/update/advisory/link/reopen timed out (unknown outcome) | `timeout-unknown`; re-read/marker reconciliation before retry | 4 |

## Testing Requirements

- Spec: the ST cases in 07 (REST trust, caps, fingerprint, idempotent create, labels, duplicate,
  update, find payload, search, advisory, link, label create, reopen, close reasons).
- Impl: the fake `gh`/`git` argv, the label-drop path and the create-lookup union, the duplicate
  chain/cycle, the advisory payload validator/API mapping, the marker reconciliation, and the
  link/reopen state reads.
