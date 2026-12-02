# Issue Capture Dashboard and Batch: The `issues` Skill and Plans From Issues

> **Document**: 03-02-issue-capture-dashboard-and-batch.md
> **Parent**: [Index](00-index.md)

## Overview

RD-09's capture protocol already owns the batch, the dashboard, security handling, and the candidate
state machine. RD-10 adds the tracking-issue identity, the `link` and completed-close actions,
pre-selected plan-end closes, the parent-last order, the close ledger states, and the rule that
security-marked issues never enter the new overview/cluster/plan read paths.

## Architecture

### Current Architecture

`_shared/issue-capture.md` defines a numbered batch with `create`, `comment`, `close`, `pin`, no
tick state, `close` only as the duplicate action, and `link` explicitly excluded. The dashboard
renders a tracking section as `_none_` until RD-10 defines its identity. Security issues are
row-less and excluded from the dashboard. `05-findings.md` gains only the candidate sections.

### Proposed Changes

1. **Tracking identity.** A parent tracking issue has the first body line
   `<!-- codeops:tracking v1 -->`, the configured provenance label, `kind: task`, and the title
   `Tracking: <plan name>`. The dashboard finds open tracking issues by marker + provenance label,
   lists them in a dedicated tracking section with their refs and open/total member counts, and
   excludes them from the kind tables. Update the dashboard paragraph so the security marker
   remains the only security-exclusion mechanism while the tracking marker excludes the tracking
   row from the kind tables; the two markers do not overlap. The plan records
   `> **Tracking issue**: gh:<n>`; `Implements` lists members only (AR-25).
2. **Batch actions.** Add `link` (parent/child), `close completed` (with the commits comment), and
   a `Pre-selected` column. `approve all` never includes a pre-selected close; each close needs its
   own number confirmation. `link`, parent-create, and fallback body-update lines remain normal
   action-labelled lines. A declined link is a link failure: unlink this run's links, write the
   member task list, and report residual links if an unlink fails (AR-25, AR-30).
3. **Parent-last.** In a plan-end or pending-close batch, members are closed before the parent; the
   parent is offered only when every member is closed with the completion reason. If members are
   terminal but not completed, the parent stays open and the batch names the blockers (AR-25).
4. **Close ledger.** `05-findings.md` gains `## Issue closes` with
   `| Issue | PR | Commits | Branch | State |`. States: `awaiting merge`, `closed #n`, `declined`,
   `stale`, `blocked (<reason>)`. The table is written before the plan-end batch. In a commit mode
   with an end-of-plan commit, that commit carries `awaiting merge`; in `--auto-commit` there is no
   end-of-plan commit, so the outcome follow-up commit is the first commit that carries the ledger;
   in `--no-commit` the ledger stays uncommitted until the user commits. The reader covers live and
   archived plans in both layouts and includes `stale` rows so the recovery transition is reachable
   (AR-24, AR-29).
5. **Security issues.** An issue whose first body line is `<!-- codeops:security v1 -->` is excluded
   from overview, clusters, and plan intake; the skill shows only `N security issues held privately`
   (AR-31).
6. **Explicit-create dedupe.** The shared protocol records the explicit-create exception: an exact
   fingerprint match suppresses the create for a user-requested `issues create` even without the
   configured provenance label; a missing label is a warning, not a silent trust claim (AR-23).

## Implementation Details

### Tracking issue payload

Normal create body (sub-issue mode; no task list):

```json
{
  "kind": "task",
  "title": "Tracking: cache-ttl",
  "body": "<!-- codeops:tracking v1 -->\n\nTracking issue for the cache-ttl cluster.",
  "path": "-",
  "labels": ["codeops", "task"]
}
```

Fallback body after a failed or declined link (task-list mode):

```json
{
  "kind": "task",
  "title": "Tracking: cache-ttl",
  "body": "<!-- codeops:tracking v1 -->\n\nTracking issue for the cache-ttl cluster.\n\n- [ ] #12\n- [ ] #15",
  "path": "-",
  "labels": ["codeops", "task"]
}
```

The normal body never carries the task list, so one parent never mixes sub-issue links and a task
list. The task list is written only after this run's links are rolled back (RD-10 FR-12).

The create is idempotent: the fingerprint identity is `(task, "Tracking: <plan name>", "-")`, and a
marker/title lookup reuses an existing parent before creating. A fallback body update re-emits the
marker first and the fingerprint last. If the marker is missing, the skill reports it rather than
guessing (AR-25). When the `repo` section is absent, the payload carries only the labels the user
explicitly requested (normally none); the marker and title remain the stable identity, and the
dashboard/provenance view is unavailable until the section exists.

### Batch table

```markdown
| # | Action | Title | Kind | Severity | Path | Match | PUBLIC | SECURITY | Scrubbed | Pre-selected |
|---|--------|-------|------|----------|------|-------|--------|----------|----------|--------------|
| 1 | link #12 → #10 | … | task | — | — | exact | no | — | — | — |
| 2 | close #12 (completed) | … | bug | major | src/cache.ts | exact | no | — | — | yes |
| 3 | close #10 (parent) | Tracking: cache-ttl | task | — | — | exact | no | — | — | yes |
```

`approve all` covers rows 1 and any normal create/comment/link; rows 2–3 require `approve 2, 3`.
The batch runs in table order with the parent last; a member failure stops the parent line and
reports the blocker.

### Ledger and transitions

```markdown
## Issue closes

| Issue | PR | Commits | Branch | State |
|-------|----|---------|--------|-------|
| gh:12 | gh:42 | 4f1c2a9, 8d03b77 | feat/cache | awaiting merge |
| gh:10 | gh:42 | — | feat/cache | awaiting merge |
```

| From | To | Trigger |
|---|---|---|
| `awaiting merge` | `closed #n` | close approved and the API returns success |
| `awaiting merge` | `declined` | user declines the close line (terminal for the plan) |
| `awaiting merge` | `stale` | PR closed unmerged, commits unreachable, issue deleted |
| `awaiting merge` | `blocked (<reason>)` | permission-denied, not-authenticated, rate-limited, timeout-unknown |
| `blocked` | `awaiting merge` | the next run retries successfully |
| `stale` | `awaiting merge` | new evidence: close-check returns a non-null PR/commit association; the pending-close scan rewrites the row; no association leaves it `stale` |

The pending-close scan reads `awaiting merge`, `blocked`, and `stale` rows, after the active states.
`declined` and `closed #n` are terminal and are not re-proposed.

An already-closed issue is recorded with its actual reason and is not commented on again.

### Dashboard tracking section

```markdown
### Tracking issues

| Issue | Plan | Members |
|-------|------|---------|
| #10 | cache-ttl | 2 open / 5 total |
```

The dashboard excludes the marker row from the kind tables and excludes security-marked issues from
every table; it uses the provenance label plus the marker, never a stored number (AR-25, AR-31).

### Integration Points

- `scripts/codeops_repo.py` provides create/update/link unlink/close/close-check (03-01).
- `skills/issues/` implements the batch and tracking flows (03-03).
- `skills/exec-plan/` writes the ledger and the plan-end batch (03-04).
- `scripts/issue-capture-content.spec.test.mjs` pins the protocol text; new impl tests pin the
  state transitions.

## Error Handling

| Error Case | Handling | AR Ref |
|---|---|---|
| Parent create times out (exit 4) | Idempotent fingerprint lookup before retry; record the parent number before links | AR-25 |
| Link fails or is declined | Unlink this run's links, write the task list, report residual links | AR-25 |
| Unlink fails | Keep the parent mixed? No: report residual links and do not claim one mode | AR-25 |
| Pre-selected close included in `approve all` | Excluded by the batch rule; require the number | AR-30 |
| Member closed not-planned/duplicate | Parent stays open; batch names the blocking member | AR-25 |
| Already-closed issue | Actual reason, `changed: false`, no duplicate comment | AR-24 |
| Security-marked issue | Excluded; count only | AR-31 |

## Testing Requirements

- Update `scripts/issue-capture-content.spec.test.mjs` for the tracking marker/exclusion, `link`,
  `close completed`, `Pre-selected`, parent-last, security exclusion, and ledger states
  (ST-15…ST-20, ST-37–ST-38).
- Add `scripts/issue-capture-state.impl.test.mjs` for the transition table, declined-link rollback,
  and marker preservation.
- Keep the existing capture/security/dashboard cases green.
