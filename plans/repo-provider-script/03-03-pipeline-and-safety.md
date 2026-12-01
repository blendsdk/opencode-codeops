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
- `stale` → `none` with a warning (a stale check is terminal/superseded; it never becomes queued,
  so treating it as pending would hold the watch to its full timeout) (PF-021)
- Aggregate, highest precedence first: any failure → `failure`; cancelled → `cancelled`; running →
  `running`; queued → `queued`; any required `none` → `none` (pending through the caller's grace,
  never green); all success → `success`; no runs → `none` (PF-021).

### Required checks (FR-15; AR #20)

1. Resolve the branch for the commit: the base branch of an open pull request for the commit (read
   from the issue repository and pin the returned `base.repo` to the detection issue repository,
   rejecting a third repository); else the branch whose head is the commit; else the push remote's
   default branch. If several remain, use the push default and warn. The allowlist adds
   `GET /repos/{owner}/{repo}/commits/{ref}/pulls` and
   `GET /repos/{owner}/{repo}/commits/{ref}/branches-where-head` for the first two resolutions
   (PF-004).
2. Read the branch-rule contexts and classic protection where readable. If neither is readable
   (403/404), return `required: "unknown"`, warn, and treat every triggered run as required. If the
   rules exist but require no checks, every triggered run is required and `required` is `"all"`.
3. Match each required context to a commit check-run, a commit status, or an Actions job. A required
   context that never triggered is `none` with a warning — it stays pending through the caller's
   grace period, never green. A red non-required job does not fail the aggregate; a red required
   context does.
4. The allowlist adds `commits/{ref}/check-runs`, `commits/{ref}/status`, `commits/{ref}/pulls`, and
   `commits/{ref}/branches-where-head`; `actions/workflows` is listed for the dependent zero-run
   check. The two-minute zero-run grace and the "no CI configured" vs "not triggered" distinction
   belong to RD-11's caller (AR #34).

### Watch timeout (AR #18)

When `--timeout` passes with runs still `queued`/`running`, `watch` exits `0` with `ok: true`,
`result.state = "timed-out"`, the partial required statuses, and a warning. A `read` timeout from
`gh` itself remains `cli-error`/exit 1; exit 4 is reserved for mutations.

### Content caps (FR-16; AR #31)

| Surface | Cap | Truncation |
|---------|-----|------------|
| `issue list` | 200 issues; 500 body characters; `--page` is 100/page; `--full` is 1,000 issues / 2,000 characters | `truncated: true` |
| `issue get` comments | 100 comments; `--full` 1,000 | `truncated: true` |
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

The type vocabulary is closed and user-facing (PF-015):

| Match | `type` | Action |
|-------|--------|--------|
| `ghp_`/`gho_`/`ghu_`/`ghs_`/`github_pat_` | `github-token` | redacted |
| `AKIA`/`ASIA` | `aws-key` | redacted |
| `xox[abprs]-`, `xoxc-`/`xoxd-`/`xoxe-` | `slack-token` | redacted |
| `sk-` | `openai-key` | redacted |
| Private-key block | `private-key` | redacted |
| JWT | `jwt` | redacted |
| `key=value` / `key: value` carrier | `credential` | redacted |
| High-entropy string (32+ chars) | `high-entropy` | redacted |
| Email address | `email` | redacted |
| Absolute/home path | `path` | rewritten (`src/…` or `~/…`) |

The high-entropy length floor is 32 characters; the Shannon-entropy floor is a named constant
(`ENTROPY_BITS_PER_CHAR`) tested at the boundary. A match is replaced with `[REDACTED:<type>]`; a
path is rewritten instead of bracketed. The result lists each match's `type`, `action`
(`redacted`/`rewritten`), and `location` (never its value) and sets `scrubbed: true` when text
changed. `location` is a JSON Pointer plus 0-based code-point offsets, `"<pointer>:<start>-<end>"`
(the empty pointer for a bare string). The redacted payload is returned so callers can store a
scrubbed draft. **The fingerprint is computed over the final scrubbed/normalized title and
repo-relative path**, and `issue create`, `issue find`, `issue update`, and the local search match all
apply the same transform (PF-015). Credentials embedded in remote URLs, and in `gh` stderr passed
through, are stripped from every output.

`scrub --payload <file>` accepts any bounded JSON object or string (≤ 60,000 characters, depth ≤ 8),
scrubs every string value, and returns `{"payload": <redacted>, "matches": [{type, action,
location}], "scrubbed": bool}`; it never sends anything.

### CI logs (FR-10, FR-19; AR #27)

`pipeline logs` is a hard gate, not a pass-through:

1. Read the job log; when the endpoint returns a zip/redirect, validate every entry path against
   traversal and extract the entries in lexical order.
2. Run the scrub detector over the full text **before** writing. If the detector finds a credential,
   redact it in place (line counts preserved), record the types in `secretTypes`, and warn to rotate;
   if the text cannot be made safe, return `cli-error` (the closed code for a failed command) with
   the types in the warning and write no file. `permission-denied` remains reserved for an actual
   permission denial (PF-022).
3. Otherwise write one full-log file with mode `0600` under the session temp root
   (`$CODEOPS_TMPDIR`, fallback OS temp), capped at 5 MB. For a zip, concatenate the scrubbed entries
   in lexical order with a `=== <entry> ===` header per entry; the file stays one deterministic
   artifact. Strip `Cc`/`Cf`/ANSI escapes from the returned excerpt.
4. Return the last 200 lines per failed job (redacted), `fullLogPath`, and `secretTypes` when any
   redaction happened; the caller deletes the file at cleanup unless it explicitly keeps it. Never
   write logs to the repository.

### API allowlist (FR-21; AR #20, #27)

`gh api` is limited to these method + path templates (ids numeric, owner/repo from detection):

- `GET/POST /repos/{owner}/{repo}/issues`, `/issues/{n}`, `/issues/{n}/comments`,
  `/issues/{n}/labels`; `GET /issues/{n}/sub_issues` (issue pinning uses `gh issue pin`)
- `GET /repos/{owner}/{repo}/labels`, `POST /labels`
- `GET /repos/{owner}/{repo}/rules/branches/{branch}`,
  `/branches/{branch}/protection`
- `GET /repos/{owner}/{repo}/actions/runs`, `/runs/{id}`, `/runs/{id}/jobs`,
  `/jobs/{id}/logs`, `/workflows`
- `GET /repos/{owner}/{repo}/commits/{ref}/check-runs`, `/commits/{ref}/status`,
  `/commits/{ref}/pulls`, `/commits/{ref}/branches-where-head`
- `GET /repos/{owner}/{repo}` (metadata)
- `GET /repos/{owner}/{repo}/security-advisories` (draft reconciliation) and
  `POST /repos/{owner}/{repo}/security-advisories`
- `GET /repos/{owner}/{repo}/contents/SECURITY.md`, `.github/SECURITY.md`, `docs/SECURITY.md`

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
- The timeout, backoff sleeper, watch poll interval, and watch deadline are injectable through one
  hidden `--test-clock` seam; the env var `CODEOPS_REPO_TEST_TIMEOUT` is honored only when the flag
  is present and is clamped to 0.1–5 s. Production defaults stay 60/10/30 and `--timeout` stays in
  minutes (PF-010, PF-011). The spec suite uses the seam so AC-7/AC-8 and ST-26 do not consume the
  90 s `scripts.tooling` budget.

### Exit-4 reconciliation (FR-3, FR-9; AR #32)

- `issue create`: the label-agnostic fingerprint lookup (03-02, PF-003).
- `issue close`/`reopen`/`pin`/`link`: read the current state; an already-satisfied state is
  `changed: false`.
- `issue comment`: a deterministic hidden marker or exact-body match prevents a duplicate post on
  retry. `issue update`: the target body and label set are compared, so a repeated update is a
  no-op.
- `advisory draft`: list `state=draft`, scan the description marker, and return `existing: true`
  when present (03-02, PF-005).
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
| A stale required check | `none` + warning; pending through the caller grace | 0 |
| Watch timeout with runs still pending | `ok: true`, `state: "timed-out"`, partial statuses | 0 |
| `gh` read timeout | `cli-error` | 1 |
| Mutation timeout (unknown outcome) | `timeout-unknown`; reconcile before retry | 4 |
| 429/rate-limit 403 | retry 2× (10/30 s), then `rate-limited` | 1 |
| Permission/SAML 403 | `permission-denied`; no retry | 1 |
| Secret in a CI log | redact + `secretTypes` + rotate warning; unsafe → `cli-error`, no file | 1 |
| Allowlist path/method or non-numeric id | `invalid-input` | 1 |
| Oversized payload/log | `truncated` and the hard ceiling | 0/1 |

## Testing Requirements

- Spec: the ST cases in 07 (status mapping, required checks, PR/head endpoints, watch timeout, caps,
  scrub, credentials, logs, allowlist, rate limit, exit 4, shell safety, Python 3.8 guard).
- Impl: the fake `gh`/`git` argv, the check-run/status/workflow shapes, the clock/sleeper/watch seam,
  the log archive traversal and concatenation, the entropy boundary, the marker reconciliation.
