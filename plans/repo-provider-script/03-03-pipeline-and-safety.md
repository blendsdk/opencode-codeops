# Pipeline and Safety: Repo Provider Script

> **Document**: 03-03-pipeline-and-safety.md
> **Parent**: [Index](00-index.md)

## Overview

This document owns the pipeline commands, the required-check evaluation, the content caps, the
scrub detector, credential stripping, the CI-log handling, the API allowlist, the timeout/backoff
policy, rate-limit classification, exit-4 reconciliation, and shell safety. The envelope, exit
codes, detection, and payload bounds are in 03-01; issue operations are in 03-02.

## Architecture

Pipelines read Actions runs/jobs/logs, branch rules, classic protection, and commit check-runs/
statuses through `gh`/`gh api`. All outbound text — issue and comment payloads, the search title, a
label description, the advisory summary/description, the close comment — passes the scrub detector
before it leaves the process. CI logs are untrusted input: they are inspected before they are
persisted or returned.

## Implementation Details

### Pipeline commands (FR-10, FR-15, FR-18; AR #18, #19, #20)

| Command | Behavior |
|---------|----------|
| `pipeline list --commit <sha>` / `--branch <b>` | runs triggered by the commit or branch, newest first |
| `pipeline status --commit <sha>` | aggregate over the required set; `required: rules\|all\|unknown` |
| `pipeline watch --commit <sha> --timeout <min>` | polls until complete or timeout (default 30) |
| `pipeline logs <run> --failed` | failed jobs' logs; full log to the session temp root; last 200 lines per job |

Run status is normalized to `queued`, `running`, `success`, `failure`, `cancelled`, `none`:

- `timed_out`, `action_required`, `startup_failure` → `failure`
- `skipped`, `neutral` → `success` with a warning (a skipped required context is not silently green)
- `stale` → `queued`
- Aggregate: any failure → `failure`; cancelled → `cancelled`; running/queued → `running`/`queued`;
  all success → `success`; no runs → `none`.

### Required checks (FR-15; AR #20)

1. Resolve the branch for the commit: the base branch of an open pull request for the commit; else
   the branch whose head is the commit; else the push remote's default branch. If several remain,
   use the push default and warn.
2. Read the branch-rule contexts and classic protection where readable. If neither is readable
   (403/404), return `required: "unknown"`, warn, and treat every triggered run as required. If the
   rules exist but require no checks, every triggered run is required.
3. Match each required context to a commit check-run, a commit status, or an Actions job. A required
   context that never triggered is `none` with a warning — it stays pending through the caller's
   grace period, never green. A red non-required job does not fail the aggregate; a red required
   context does.
4. The allowlist adds `commits/{ref}/check-runs` and `commits/{ref}/status`; `actions/workflows` is
   listed for the dependent zero-run check. The two-minute zero-run grace and the "no CI configured"
   vs "not triggered" distinction belong to RD-11's caller (AR #34).

### Watch timeout (AR #18)

When `--timeout` passes with runs still `queued`/`running`, `watch` exits `0` with `ok: true`,
`result.state = "timed-out"`, the partial required statuses, and a warning. A `read` timeout from
`gh` itself remains `cli-error`/exit 1; exit 4 is reserved for mutations.

### Content caps (FR-16; AR #31)

| Surface | Cap | Truncation |
|---------|-----|------------|
| `issue list` | 200 issues; 500 body characters | `truncated: true`; `--page`/`--full` |
| `issue get` comments | 100 comments | `truncated: true`; `--full` |
| `issue search` | 200 items; 500 body characters | `truncated: true` |
| `pipeline logs` | 200 lines per failed job; 20 failed jobs; 2,000 total lines / 1 MB total | `truncated: true` |
| `pipeline logs --full` | hard ceiling 10,000 lines / 5 MB; full-log file capped at 5 MB | `truncated: true` |
| `pipeline list` | 200 runs | `truncated: true` |

The total log byte cap is enforced **before** the temp file is written, not only by line count.

### Scrub detector (FR-19, FR-20; AR #15, #31)

Outbound text is scanned for:

- Token prefixes: `ghp_`, `gho_`, `ghu_`, `ghs_`, `github_pat_`, `AKIA`, `ASIA`, `xox[abprs]-`,
  `xoxc-`/`xoxd-`/`xoxe-`, `sk-`; private-key block variants; JWTs.
- `key=value`/`key: value` carriers whose key contains `password`, `passwd`, `pwd`, `pass`, `secret`,
  `token`, `apikey`, `api_key`, `access_key`, or `private_key` (case/hyphen/underscore normalized).
- High-entropy strings of 32+ characters, with exemptions for 32/40/64-hex digests, UUIDs, base64
  fixtures, URLs, `#n` references, and the fingerprint line. The entropy threshold is a named
  constant, tested at the boundary.
- Email addresses and absolute/home paths; a path is rewritten repository-relative or to `~`, and
  the match is recorded as `rewritten` rather than `redacted`.

A match is replaced with `[REDACTED:<type>]`; the result lists each match's type and location (never
its value) and sets `scrubbed: true` when text changed. The redacted payload is returned so callers
can store a scrubbed draft. **The fingerprint is computed over the final scrubbed/normalized title
and repo-relative path**, so a retry after redaction still matches. Credentials embedded in remote
URLs, and in `gh` stderr passed through, are stripped from every output.

`scrub --payload <file>` returns `{"payload": <redacted>, "matches": [{type, location}], "scrubbed":
bool}`; it never sends anything.

### CI logs (FR-10, FR-19; AR #27)

`pipeline logs` is a hard gate, not a pass-through:

1. Read the full log (or the zip archive; validate every entry path against traversal).
2. Run the scrub detector over the full text **before** writing. If the detector finds a credential,
   redact it in place (line counts preserved), record the types, and warn to rotate; if the text
   cannot be made safe, return `permission-denied`-class refusal with the types and write no file.
3. Otherwise write the full log with mode `0600` under the session temp root
   (`$CODEOPS_TMPDIR`, fallback OS temp), capped at 5 MB. Strip `Cc`/`Cf`/ANSI escapes from the
   returned excerpt.
4. Return the last 200 lines per failed job (redacted) and `fullLogPath`; the caller deletes the file
   at cleanup unless it explicitly keeps it. Never write logs to the repository.

### API allowlist (FR-21; AR #20, #27)

`gh api` is limited to these method + path templates (ids numeric, owner/repo from detection):

- `GET/POST /repos/{owner}/{repo}/issues`, `/issues/{n}`, `/issues/{n}/comments`,
  `/issues/{n}/sub_issues`, `/issues/{n}/pin`, `/issues/{n}/labels`
- `GET /repos/{owner}/{repo}/labels`, `POST /labels`
- `GET /repos/{owner}/{repo}/rules/branches/{branch}`,
  `/branches/{branch}/protection`
- `GET /repos/{owner}/{repo}/actions/runs`, `/runs/{id}`, `/runs/{id}/jobs`,
  `/jobs/{id}/logs`, `/workflows`
- `GET /repos/{owner}/{repo}/commits/{ref}/check-runs`,
  `/commits/{ref}/status`
- `GET /repos/{owner}/{repo}` (metadata)
- `POST /repos/{owner}/{repo}/security-advisories`

No generic passthrough; no path or method from user text; no credential or token in any request
body.

### Timeouts, retries, and rate limits (FR-18; AR #30)

- Each `gh` call has a 60 s timeout. A read timeout is `cli-error`; a mutation timeout is
  `timeout-unknown`/exit 4.
- A rate-limit response is retried at most twice with 10 s then 30 s backoff, honoring
  `Retry-After`/`X-RateLimit-Reset` when present; then `rate-limited`.
- Classify by status and rate-limit headers/text: `429` and a `403` carrying rate-limit evidence are
  rate-limited; a `403` with permission/SAML evidence is `permission-denied`. Never retry a permission
  denial; never report a rate limit as permission.
- The timeout and the backoff sleeper are injectable through a module-level seam; production defaults
  stay 60/10/30. The spec suite uses a test-only override (`CODEOPS_REPO_TEST_TIMEOUT`) so AC-7/AC-8
  do not consume the 90 s `scripts.tooling` budget.

### Exit-4 reconciliation (FR-3, FR-9; AR #32)

- `issue create`: fingerprint lookup.
- `issue close`/`pin`/`link`: read the current state; an already-satisfied state is `changed: false`.
- `issue comment`/`issue update`: a deterministic hidden marker or exact-body match prevents a
  duplicate post on retry.
- `advisory draft`: the draft marker; find the existing draft before retrying.
- Every other exit-4 result is reported to the user; the caller re-reads before retrying.

### Shell safety (FR-23)

Every `gh`/`git` call is an argument list; no `shell=True`, `os.system`, or `os.popen`; no command
is built from issue, comment, log, or remote text. The test suite asserts this statically and with a
payload title containing shell metacharacters.

## Error Handling

| Error Case | Handling | Exit |
|------------|----------|------|
| Branch rules/protection 403/404 | `required: "unknown"`, warning, all triggered runs watched | 0 |
| A required context never triggered | `none` + warning; pending through the caller grace | 0 |
| Watch timeout with runs still pending | `ok: true`, `state: "timed-out"`, partial statuses | 0 |
| `gh` read timeout | `cli-error` | 1 |
| Mutation timeout (unknown outcome) | `timeout-unknown`; reconcile before retry | 4 |
| 429/rate-limit 403 | retry 2× (10/30 s), then `rate-limited` | 1 |
| Permission/SAML 403 | `permission-denied`; no retry | 1 |
| Secret in a CI log | redact/refuse; types + rotate warning; no unsafe file | 1 |
| Allowlist path/method or non-numeric id | `invalid-input` | 1 |
| Oversized payload/log | `truncated` and the hard ceiling | 0/1 |

## Testing Requirements

- Spec: the ST cases in 07 (status mapping, required checks, watch timeout, caps, scrub, credentials,
  logs, allowlist, rate limit, exit 4, shell safety, Python 3.8 guard).
- Impl: the fake `gh`/`git` argv, the check-run/status/workflow shapes, the clock/sleeper seam, the
  log archive traversal, the entropy boundary, the marker reconciliation.
