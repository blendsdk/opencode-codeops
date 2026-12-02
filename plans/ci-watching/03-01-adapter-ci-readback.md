# Adapter CI Read-Back: CI Watching After CodeOps Pushes

> **Document**: 03-01-adapter-ci-readback.md
> **Parent**: [Index](00-index.md)

## Overview

The adapter gains the read-back that RD-11 FR-2…FR-4, FR-7, FR-11, and FR-12 require: the watch
targets the push repository, the required rules come from the right repository, the watcher waits
for late runs, the zero-run probe exists, and the log path is safe and bounded. The change stays
inside the one provider adapter; no new command family or service is added. AR-13, AR-23.

## Architecture

### Current Architecture

`_pipeline_status(context, commit, warnings)` resolves one branch, reads workflow runs and check
runs from `context.issue_repository`, and returns the runs, the required mode, and the state.
`command_pipeline_list/status/watch/logs` pass the issue repository implicitly. `Runner.api` uses
the repository embedded in the API path.

### Proposed Changes

| Surface | Change |
|---------|--------|
| `_pipeline_repository(context)` | Return `push_repository or issue_repository`; every pipeline run/log read uses it |
| `_resolve_branches(context, commit, warnings)` | Return `(rules_repository, rules_branch, base_branch)`; a single valid PR base uses the issue repository and its base branch; otherwise the push repository, the branch head or push default, and the push default as base |
| `_pipeline_status(...)` | Accept `repository`, `rules_repository`, `branch`, `base_branch`; return `repository`, `rulesRepository`, `branch`, `baseBranch`, `missing` |
| `_required_set(...)` | Accept the rules repository; read rules/protection there |
| `_fetch_runs/check_runs/statuses/jobs` | Accept the repository; no implicit issue repository |
| `_collapse_superseded(runs, warnings)` | Keep the newest usable run per name; warn on dropped cancelled/stale runs |
| `_aggregate_state(runs)` | `failure` → `running` → `queued` → `cancelled` → `none` → all-success |
| `command_pipeline_list/status/watch/logs` | Use the push repository; return `repository` |
| `command_pipeline_workflows` | New read-only workflow probe |
| `command_pipeline_watch` | `--grace`, 30 s poll, 30-minute clamp, missing-context wait, `timed-out` |
| `command_pipeline_logs` | Page jobs, include cancelled, `--lines`, tail-preserving full log, warning before write |
| `_validate_sha` | 40–64 hex for pipeline `--commit` |
| `FAILED_CONCLUSIONS` | Include `cancelled` for log selection (run mapping is unchanged) |
| `TOKEN_RULES` | Add `authorization-header` and padded bearer detection |

## Implementation Details

### Repository policy (AR-13, AR-23)

```text
runs, check-runs, statuses, jobs, logs, workflows  → push repository
required rules and branch protection                → PR base repository when exactly one
                                                      valid PR targets the issue repository;
                                                      otherwise the push repository
base branch for attribution                         → PR base when present; otherwise
                                                      the push repository's default branch
branch whose rules govern the commit                → PR base when present; otherwise the
                                                      branch head when exactly one; otherwise
                                                      the push repository's default branch
close-check checks                                  → issue repository (explicit)
```

`_resolve_branches` reads the PR association from the issue repository because that is where a fork
PR lives. A third-repository PR is ignored with the existing warning. A direct push has no PR, so
the push repository's branch rules govern it and the base comparison uses the push default branch.

### Status and watch result (AR-14, AR-24)

`_pipeline_status` adds:

```json
{
  "repository": "me/fork",
  "rulesRepository": "org/proj",
  "branch": "develop",
  "baseBranch": "develop",
  "required": "rules",
  "state": "none",
  "missing": ["build"],
  "runs": [],
  "truncated": false
}
```

`missing` is the list of required contexts that did not resolve to a run. A synthetic run with
`status: "none"` remains in `runs` for display, but the protocol treats `missing` as "not
triggered", never as a failed run. AR-24.

### Watch (AR-5, AR-14, AR-25, AR-32, AR-42)

- `--timeout` defaults to 30; a value over 30 is `invalid-input`.
- `--grace` defaults to 0; RD-11 uses 2.
- The poll interval is 30 seconds; the test clock keeps the injectable seam.
- The deadline is `timeout` minutes from the watch start. The grace is inside that deadline.
- Wait while the state is `queued`/`running`, or while the state is `none` and either:
  - no run exists and the grace has not elapsed; or
  - a required context is missing, any triggered run is queued/running, and the deadline has not
    passed; or
  - a required context is missing, all triggered runs are terminal, and the grace has not elapsed.
- A missing context with all triggered runs terminal after the grace returns `none` plus `missing`.
- A deadline with pending runs returns `timed-out` with the existing warning.
- A missing context with a still-running run at the deadline returns `timed-out`.
- A provider error (rate limit, auth, network) is not converted to a state; the caller records
  `watching` plus a warning and re-checks later. AR-42.

### Superseded and cancelled runs (AR-25)

`_collapse_superseded` groups by `name`, sorts by `(createdAt, id)` descending, and keeps the
newest run whose status is not `cancelled`/`none`; if every run is cancelled/stale, it keeps the
newest. Each dropped run adds one warning. The aggregate order is `failure`, `running`, `queued`,
`cancelled`, `none`, all-success, so a running required run is not masked by a cancelled sibling.

`FAILED_CONCLUSIONS` gains `cancelled` so a cancelled job inside a failed run is available to the
platform-cancellation attribution. The run mapping checks `cancelled` before the failed set, so run
states do not change.

### Workflow probe (AR-31)

`pipeline workflows --root .` reads `/repos/<push>/actions/workflows` page by page and returns:

```json
{
  "repository": "me/fork",
  "total": 2,
  "workflows": [
    {"name": "CI", "path": ".github/workflows/ci.yml", "state": "active"},
    {"name": "Release", "path": ".github/workflows/release.yml", "state": "disabled_manually"}
  ],
  "truncated": false
}
```

`total` is `max(total_count, collected)`. Every state is counted; a disabled-only repository is
`not triggered`, not `no CI`. The endpoint lists workflows on the default branch, so a workflow
added only on the pushed branch may be invisible; the protocol carries that limitation. An
unreadable endpoint is an error envelope; the protocol says `not triggered` with a warning.

### Logs (AR-34, AR-37, AR-40, AR-41, AR-43)

- Page the jobs listing up to 10 pages of 100 before selecting failed jobs; the existing 20-job
  result cap stays.
- Select failed jobs from `FAILED_CONCLUSIONS` (now including `cancelled`).
- `--lines <n>` (1–1000) overrides the per-job excerpt cap; the default stays 200 for other
  callers, and RD-11 asks for 80.
- Decode the whole log before slicing the excerpt. For a log over 5 MB, keep the tail in the full
  log and take the excerpt from the true tail; set `truncated: true`.
- Add an `authorization-header` token rule matching `Authorization: Bearer|Basic|Token <value>` and
  padded bearer/base64 values before the entropy exemption. The warning is appended before the
  full-log write, so a write failure cannot lose it.
- Write the full scrubbed log under `$CODEOPS_TMPDIR` with mode 0600; return `fullLogPath`. The
  caller deletes it after attribution. AR-43.

### Commit validation (AR-30)

```python
def _validate_sha(value: str) -> str:
    if not re.fullmatch(r"[0-9a-fA-F]{40,64}", value or ""):
        raise RepoError("invalid-input", "commit must be a full hexadecimal commit id")
    return value
```

`pipeline list --commit`, `status --commit`, and `watch --commit` use it. `--branch` keeps
`_validate_ref`. `close-check` keeps its 7–64 `_validate_commit` because it may receive a short
commit from a plan ledger.

## Error Handling

| Error Case | Handling Strategy | AR Ref |
|------------|-------------------|--------|
| Branch name or short ref passed to `--commit` | `invalid-input`, no provider call | AR-30 |
| Timeout over 30 minutes | `invalid-input` | AR-42 |
| No workflows / unreadable workflows | `total: 0` or an error envelope; the protocol distinguishes `no CI` from `not triggered` with a warning | AR-31 |
| Missing required context | `missing` list + `none`; the protocol says `not triggered` | AR-24 |
| Cancelled run with a usable sibling | The sibling is kept; a warning names the dropped run | AR-25 |
| Failed-job page truncated | `truncated: true`; the protocol treats attribution as uncertain | AR-34 |
| Full-log write failure | Warning already emitted; `cli-error`; no path returned | AR-41 |
| Credential in a log | Redacted in excerpt and full log; rotate warning; no secret value | AR-41 |

## Testing Requirements

- Spec cases for push targeting, rules/base targeting, workflows, grace, missing contexts,
  cancelled ordering, 40-hex validation, `--lines 80`, failed-job paging, credential detection,
  full-log path, and timeout clamp.
- Close-check regression: the issue repository is still used for its merge/check proof.
- No live provider call; the fake `gh`/`git` harness answers every request.
