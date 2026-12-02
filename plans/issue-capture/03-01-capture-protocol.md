# Capture Protocol: issue-capture

> **Document**: 03-01-capture-protocol.md
> **Parent**: [Index](00-index.md)

## Overview

`_shared/issue-capture.md` owns RD-09 FR-2 … FR-21. Skills link to it and never restate it. The
protocol defines what qualifies as a candidate, the hand-off template, the fingerprint, dedupe, the
approval batch, auto-create, the dashboard, security handling, summaries, and the candidate state
machine. It performs no tracker operation itself: every read and mutation goes through the RD-07
adapter.

## Architecture

### Current architecture
No shared protocol exists. The findings ledger (`05-findings.md`) holds review findings; the
preflight report holds audit findings; the adapter commands are complete but no caller composes them
into capture, dedupe, a batch, or a dashboard.

### Proposed changes
One Markdown protocol, linked from the three capture skills. The protocol is the only owner of the
rules; the skills own the points where a candidate is observed and the batch is shown. No code,
schema, config field, or command is added.

## Implementation details

### Candidate model (FR-8)

```markdown
## Issue candidates

| ID | Kind | Severity | Fingerprint | Path | State |
|----|------|----------|-------------|------|-------|
| IC-001 | bug | major | v1:0a5e5414baabb192 | src/cache/store.ts | pending |
| IC-002 | security | critical | v1:9c1e… | src/auth/login.ts | held privately |

## Issue candidate drafts

### IC-001 — Cache store ignores TTL after restart
…scrubbed hand-off body…
```

- IDs are `IC-001…` in one sequence per plan or preflight report; the numeric part is the batch
  number.
- States: `pending`, `approved`, `created #n`, `commented #n`, `declined`, `deferred`, `skipped`,
  `failed`. A security candidate's row carries no title or body (see Security).
- In a plan the sections live in `05-findings.md`; in preflight in the report; outside both the
  candidate is session-only and appears in the summary.
- Drafts are scrubbed with `codeops_repo.py scrub` before they are written and again before sending.
  The drafts section is prose and is exempt from the ledger's no-prose rule.

### Qualification (FR-2, FR-3)

A candidate is a defect **outside** the current change with evidence: a pre-existing bug, an
unrelated CI failure, a review/preflight finding ruled deferred, or a file-size split left as debt.
A speculative note ("this might be slow") is not a candidate. In-scope problems are fixed, never
filed. Optional ideas stay silent under strict scope.

A `TODO` or `FIXME` added by the change for out-of-scope work becomes a candidate. After the issue
exists, the comment is rewritten mechanically in a follow-up commit under the active commit mode,
preserving `TODO`/`FIXME` and using the exact `issue ref` string (`TODO(#12):` for the same
repository, `TODO(owner/repo#12):` on a fork).

### Hand-off template (FR-6)

In order: **Summary**; **Kind and severity**; **Where found** (workflow, plan and phase or session,
commit SHA); **Observed vs expected**; **Evidence** (repository-relative `file:line`, a trimmed
output excerpt, reproduction steps); **Impact**; **Suggested direction**; **Acceptance criteria**;
**Related issues**. The script appends the hidden fingerprint line. The title is a plain summary of
at most 80 characters with no kind prefix. Labels are the kind's label and the provenance label.

### Fingerprint (FR-8, FR-11, FR-13, AR #7)

```text
normalize_title(title) = casefold(title), every non-letter/non-digit character → space, trim spaces
fingerprint(kind, title, path) = "v1:" + first 16 hex of sha256(kind + "\n" + normalize_title(title) + "\n" + (path or "-"))
```

Known vectors (pinned by a content test):

| Kind | Title | Path | Fingerprint |
|------|-------|------|-------------|
| bug | Fails: Ä | src/x.ts | `v1:0a5e5414baabb192` |
| bug | Fails: ß | src/x.ts | `v1:3c98063dc5783a5b` |
| task | CodeOps backlog | - | `v1:72c7ee733638b8b9` |

The ledger's **Path** is the primary evidence path (the first `file:line`); it is passed to both
`issue find` and `issue create`, or `-` when there is none. The same value on both calls is what
makes resume, decline memory, and dedupe agree.

### Dedupe (FR-11 … FR-13)

1. `issue find` the fingerprint. It returns the newest match only.
2. When a match exists, `issue get` it. A match is **trusted** only when it carries the configured
   provenance label and `external` is false. An untrusted or unlabeled match is shown as
   “possible” and never suppresses, auto-comments, or drives a close.
3. State mapping:

| Match state | Action |
|-------------|--------|
| open | recurrence `comment` line: “Seen again in <plan/phase or session> on <date>: <one-line evidence>” |
| closed, reason `completed` | new `create` line titled as a possible regression, with the old issue in **Related issues** |
| closed, reason `not planned` | not proposed; summary says “previously declined (#n)” |
| closed, reason `duplicate` | follow one hop to the original and apply its state |
| closed, reason null | treated as completed; the line says “reason unknown” |
| untrusted / unlabeled | “possible” match shown next to the candidate; the user decides |

When the newest match is itself a regression issue (same fingerprint chain), comment on it instead
of creating another regression. A cross-plan concurrent duplicate is only detected when the plan
ledger records the older issue; that limit is documented (register row 17).

Near titles: once per batch, `issue search` a shortened distinctive needle; filter the results to
open issues locally; `items.length == 200` means the listing is clipped, not that a body was
clipped. A near match is shown next to the candidate; it downgrades an auto-create line to manual.

### Batch (FR-14 … FR-19)

Shown after the quality step and before techdocs at a phase end; once at plan end after the final
verify and before the end-of-plan commit in `--auto-commit`; at a mini-plan's plan end; immediately
after a standalone split or an `issues create`; at a preflight audit end.

```markdown
## Issue candidates — batch

### IC-001 … IC-010

| # | Action | Title | Kind | Severity | Path | Match | PUBLIC | SECURITY | Scrubbed |
|---|--------|-------|------|----------|------|-------|--------|----------|----------|
| 1 | create | Cache ignores TTL after restart | bug | major | src/cache.ts | — | no | — | — |
| 2 | comment #87 | … | bug | minor | src/x.ts | near #90 | no | — | token |

Approve all / approve by number (1, 3) / edit one / decline by number / defer by number.
```

- One continuous number sequence; more than 8 lines are grouped by area (first path segment, or the
  plan phase when path is `-`), and numbering never restarts. Non-applicable cells show `—`.
- Security lines are a separate section with a `SECURITY` marker; `approve all` excludes them; each
  needs its own confirmation.
- `declined` is recorded by fingerprint and not proposed again within the plan; `deferred` returns
  in the next batch. At plan end a deferral prints “deferred, not filed: N” and stays pending for
  the next session's first batch.
- A batch with zero lines prints no prompt and a one-line summary; a mixed auto/approval batch shows
  only the approval lines plus an “already created” report.
- `link` is not a 4.0.0 action; RD-09 links through **Related issues**. RD-10 owns sub-issue links.
- The batch is capped at 20 lines; a rate-limit stop leaves the rest pending and is not a failure.

### Auto-create (FR-17)

Auto-create requires the per-user opt-in (RD-08 FR-11) **and** a live private visibility check made
once per batch. When on, `create` and recurrence `comment` lines run without the prompt and are
reported afterwards; security, scrubbed, close, pin, and link lines still need approval. A near
match downgrades a line to manual. Unknown visibility fails closed as public, shows `PUBLIC`,
and disables auto-create. Any other visibility or a failed check means no auto-create.

### Dashboard (FR-20, FR-21)

Identity (deterministic, no stored number):

```json
{ "kind": "task", "title": "CodeOps backlog", "path": "-" }
```

- `issue find` locates it with fingerprint `v1:72c7ee733638b8b9`; the marker is the first body line
  and is re-emitted on every regeneration because `issue update` keeps only the fingerprint line.
- Created as a `create` line in the first batch that changes the tracker; an auto-created batch
  counts as approved and reports the dashboard line.
- Body: open issues carrying the provenance label, excluding the dashboard itself; one table per
  kind (`bug`, `gap`, `tech-debt`, `task`) sorted by severity; the severity comes from the
  **Kind and severity** line within the `issue list --full` 2,000-character slice; each table is cut
  at 25 rows with `_…and N more_`; the tracking section renders `_none_` until RD-10 defines its
  identity; the whole body stays under the script's 60,000-character limit.
- Regenerated after every approved batch and every CodeOps close (RD-10 owns its close lines).
- Pinned only at creation when `repo.pinDashboard` is true and a slot is free; a failed pin is a
  warning. A closed dashboard is recreated only on an approved batch line. Concurrent last-write is
  accepted (the next batch regenerates).

### Security (FR-10)

- A security candidate is offered immediately, never deferred, and has no ledger body; a crash
  before the decision loses the finding (documented). Its row is detail-free: `IC-n`, kind
  `security`, fingerprint, path, state.
- The draft lives in `$CODEOPS_TMPDIR/issue-capture/` (0700 directory, 0600 file), is scrubbed, and
  is deleted after the decision. No user data directory is used.
- The batch shows it in the security section; `approve all` excludes it. On a public or internal
  repository, never file an issue: offer a private draft advisory (dependency findings only) or
  `SECURITY.md`. On a private repository, file only with its own confirmation and a minimal body
  that leaves out exploit detail.
- The advisory is a separate one-line confirmation, not a batch action; its severity maps
  critical→critical, major→high, minor→low. A code-level finding has no package record, so it points
  at `SECURITY.md`.
- No security title or evidence appears in any persisted summary; only the count and the offer.

### Summaries (FR-19)

Fixed lines in the phase-end batch report, the exec-plan plan-end summary, and the session summary:

```text
Issues: created #12, #15; commented #9; skipped 2; previously declined #7; held privately 1; failed 0; deferred 0
```

A security candidate contributes only to “held privately”; its title is never printed. A failed
line keeps its error and returns to `pending` on the next batch.

### State machine (FR-9, FR-18)

| State | Written when | Next |
|-------|--------------|------|
| pending | captured | batch or defer |
| approved | immediately before a create/comment | result |
| created #n / commented #n | after the call returns | terminal |
| created #match | `issue create` returns `created: false` | terminal |
| skipped | provider exit 3 for this run | pending next run |
| failed | permanent validation error | pending after the payload is fixed |
| deferred | user defers | next batch; at plan end, the next session |
| declined | user declines | terminal for the plan |

Exit 4 (`timeout-unknown`) keeps `approved` and retries through the idempotent create; exit 1 or a
rate limit returns the row to `pending`. A partial batch never drops the remaining lines.

### Errors

| Error case | Handling |
|------------|----------|
| No provider / exit 3 | nothing sent; each skipped candidate listed by title (security by count only) |
| Rate limit | stop; the rest stay pending; summary says so |
| Invalid payload | mark failed, keep pending, show the errors |
| Duplicate fingerprint | follow the dedupe state mapping |
| Dashboard body too large | cut each group with a count |
| Security draft write fails | warn; keep the finding in the session; offer it again later in the run |
| Trusted match hidden by a newer spoofed one | possible match shown; the separate adapter task owns the ordering fix |

## Testing requirements

- Content: the protocol sections, the exact template/state/fingerprint/summary text, the security
  and dashboard rules, and the links from every skill.
- Adapter composition: the dashboard identity and update, create labels, `issue get` trust fields,
  `issue ref` on a fork, and the full-body fingerprint lookup.
