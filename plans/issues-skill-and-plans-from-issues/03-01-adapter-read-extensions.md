# Adapter Read Extensions: The `issues` Skill and Plans From Issues

> **Document**: 03-01-adapter-read-extensions.md
> **Parent**: [Index](00-index.md)

## Overview

`scripts/codeops_repo.py` gains the read/mutation surface that RD-07 explicitly deferred to RD-10:
the overview fields and filters, the parent/sub-issue and dependency relations, `issue unlink`, and
a `close-check` proof. It also stops overwriting the actual reason of an already-closed issue.
Every command keeps the neutral envelope, the closed error-code set, the API allowlist, argv-only
calls, and the scrub choke point. No new script, service, dependency, or provider path is added.

## Architecture

### Current Architecture

The adapter maps a small issue shape (`number`, `state`, `stateReason`, `title`, `body`, `author`,
`authorAssociation`, `external`, `labels`, `url`, created/updated timestamps), lists issues with
only `--label`/`--state`/`--page`/`--full`, links only by adding a sub-issue, and runs pipeline
status with no merge/containment fact. `detect` returns no default branch. The API allowlist is a
closed set of GET/POST/PATCH templates; there is no DELETE or compare.

### Proposed Changes

1. **Overview mapping and filters.** Extend `map_issue` with `assignees`, `milestone`, `type`,
   `subIssues` (summary), `parent`, `blockedBy`, and `blocking` when the provider exposes them.
   Extend `issue list` with `--assignee`, `--author`, `--milestone`, and `--search`; the first
   three pass REST parameters, `--search` filters locally over normalized title **and body** using
   `normalize_title` (AR-4, AR-6). `issue search` itself stays title-only, so the RD-09 near-title
   dedupe behavior is unchanged.
2. **Relations.** `issue get` returns the full body, comments, `subIssues`, `parent`, and native
   `blockedBy`/`blocking` when available. Missing native relations are `null` with a warning, not
   an empty list; the skill applies the native → sub-issue → body-marker precedence (AR-28).
3. **Unlink.** Add `issue unlink --parent <n> --child <m>`: prefer `gh issue edit
   --remove-sub-issue`; fall back to the DELETE sub-issue endpoint with the child's database id.
   Resolve the child id from the issue or the parent's sub-issue page; the command is idempotent
   (`changed: false` when not linked) (AR-25).
4. **Close-check.** Add `close-check --issue <n> [--pr <n>] [--commit <sha>...] [--branch <b>]`.
   It reads the issue repository's default branch from `GET /repos/{issue_repo}`, resolves the
   linked PR (explicit `--pr`, then commit association, then branch head; the head owner comes from
   the push repository), returns the PR's merged state/base/merge commit, and proves commit
   containment with `GET /compare/{commit}...{defaultBranch}`: `contained` is true only when
   `status` is `ahead` or `identical` and `behind_by == 0`. An unreadable compare is
   `contained:false` with a warning, never green. It
   evaluates the required checks on the merge commit (squash/rebase) or the pushed commit (direct
   push), using the issue repository's default-branch rules, not the push default branch.
   `required: "unknown"` and `state: "none"` are not green (AR-29).
5. **Already-closed truth.** When `issue close` finds the issue already closed, it returns the
   **actual** `stateReason` and does not overwrite it or post a duplicate close comment. `changed`
   tracks the issue state (`false` when already closed); a newly posted comment is reported
   separately, so a comment never turns an already-closed issue into `changed: true` (AR-24).

## Implementation Details

### New Types / Interfaces

```text
Issue (additive fields)
  assignees: string[]
  milestone: { number: int, title: string } | null
  type: string | null
  subIssues: { total: int, completed: int } | null
  parent: { number: int, title?: string } | null
  blockedBy: { number: int, title?: string }[] | null    # null = provider did not expose it
  blocking: { number: int, title?: string }[] | null

close-check result
  issue: int
  repository: "owner/repo"
  defaultBranch: string
  pr: { number, repository, state, merged, mergedAt, mergeCommit, baseRef } | null
  containment: { commit: string, contained: bool }[]
  checks: { commit, required: "rules"|"all"|"unknown", state, green: bool, truncated: bool } | null
  green: bool
  reasons: string[]
```

### New Functions / Methods

| Function | Contract |
|---|---|
| `command_issue_list` | Adds the filters; returns the existing `{items, truncated}` envelope; `--search` is local and reports the cap. |
| `map_issue` | Adds the fields above; keeps every existing key and its meaning. |
| `command_issue_get` | Adds `subIssues`, `parent`, `blockedBy`, `blocking`; keeps full body + comments. |
| `command_issue_unlink` | Removes one sub-issue link; idempotent; returns `{issue, changed}`. |
| `command_close_check` | Returns the close-check result; never mutates. |
| `command_issue_close` | Already-closed returns the actual reason and `changed:false` for the issue state; a new comment is a separate result. |

### API allowlist additions

- `GET /repos/{owner}/{repo}/issues/{n}/parent`
- `GET /repos/{owner}/{repo}/issues/{n}/dependencies/blocked_by`
- `GET /repos/{owner}/{repo}/issues/{n}/dependencies/blocking`
- `DELETE /repos/{owner}/{repo}/issues/{parent}/sub_issue`
- `GET /repos/{owner}/{repo}/compare/{base}...{head}`
- `GET /repos/{owner}/{repo}/pulls/{n}`
- `GET /repos/{owner}/{repo}/pulls` (head/state query)

Every path uses repository names from detection, validates numeric ids, and rejects a foreign
`owner/repo` ref before any call (AR-30).

### Integration Points

- The `issues` skill consumes `issue list`, `issue get`, `issue unlink`, and `close-check` (03-03).
- The plan parser and make-plan consume `issue get` for `--issues` (03-04).
- The check half calls the internal `_pipeline_status` aggregation, not the `pipeline status`
  command: the command is gated by `require_capture`, while `close-check` must work for an explicit
  `issues` request without the `repo` section. The helper is extended to accept the issue
  repository's default branch; there is no second check path.

## Code Examples

```text
close-check --issue 12 --pr 42 --commit 4f1c2a9
→ {"ok": true, "provider": "github",
   "result": {"issue": 12, "repository": "org/proj", "defaultBranch": "main",
              "pr": {"number": 42, "repository": "org/proj", "merged": true,
                     "mergeCommit": "9a2...", "baseRef": "main"},
              "containment": [{"commit": "4f1c2a9", "contained": false}],
              "checks": {"commit": "9a2...", "required": "rules", "state": "success",
                         "green": true, "truncated": false},
              "green": true, "reasons": []},
   "error": null, "warnings": []}
```

## Error Handling

| Error Case | Handling | AR Ref |
|---|---|---|
| Unknown/foreign `owner/repo` ref | Rejected by the parser/make-plan before any adapter call (`invalid-input`); the adapter only accepts numeric ids | AR-30 |
| No provider / exit 3 | Existing envelope; the skill reports and stops | AR-6 |
| No `repo` section | `close-check` and pending closes still run; only configured labels/dashboard are reduced | AR-6 |
| Native relation endpoint 403/404 | `null` relation + warning; fall back to sub-issues/body markers | AR-28 |
| `--remove-sub-issue` unsupported | REST DELETE fallback; if both fail, `cli-error` and the caller reports residual links | AR-25 |
| PR not found / no association | `close-check` returns `pr: null` and `green: false` with a reason; never closes | AR-29 |
| Compare unreadable / truncated / commit not in the issue repository | `contained:false` + warning; `green:false`; never closes | AR-29 |
| Issue default branch unknown | `green:false` with a reason; never closes | AR-29 |
| `required: "unknown"` / `state: "none"` | `green: false`; the reason is returned | AR-29 |
| Already-closed issue | Actual reason, `changed: false` for the issue state, no duplicate comment | AR-24 |
| Rate limit / timeout | Existing retry/timeout envelope; no partial mutation claim | AR-6 |

## Testing Requirements

- `scripts/codeops_repo_overview.spec.test.mjs` — fields, filters, local search, external/cap
  disclosure (ST-1…ST-5).
- `scripts/codeops_repo_close.spec.test.mjs` — relations, unlink, close-check, already-closed
  (ST-6…ST-14), including the compare direction, the no-`repo` path, and the issue-default-branch
  override.
- `scripts/codeops_repo_overview.impl.test.mjs` / `codeops_repo_close.impl.test.mjs` — fixture
  edges, malformed payloads, allowlist rejection, fallback paths.
- Update `scripts/codeops_repo_fixtures.mjs` with the new issue/PR/compare/sub-issue shapes.
- No new package or harness.
