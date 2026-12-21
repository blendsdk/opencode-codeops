# Adapter Deliver Extensions: deliver — Take a Tracker Issue Through CodeOps

> **Document**: 03-01-adapter-deliver-extensions.md
> **Parent**: [Index](00-index.md)

## Overview

Extend the single adapter `scripts/codeops_repo.py` with the reads and one mutation RD-13 requires:
authenticated account login, issue-repository default branch, the current branch and push remote
for workspace setup, strict branch existence/tip read, `pr create`, and own-account comment
dedupe. Existing commands and the five-key envelope (`ok`, `provider`, `result`, `error`,
`warnings`) stay unchanged. All provider access remains argv-only; all outbound title/body text
passes the existing scrubber; all new API paths are allowlisted; no new dependency is added.
AR-22, AR-25.

## Architecture

### Current Architecture

`Runner` (`scripts/codeops_repo.py:654-791`) runs `gh`/`git` argv lists with timeouts, retries, and
closed error mapping. `Context` holds detected provider/repositories/config/signed-in state plus
`branch` and `push_remote`; `require_provider` and `require_capture` gate commands. `command_detect`
is best-effort and never fails for missing metadata. `_ensure_comment` dedupes against every
commenter. `pr create` does not exist; `API_TEMPLATES` lacks `/user` and plain branch reads.
`_load_payload` caps raw JSON at 60,000 characters.

### Proposed Changes

1. Add allowlist entries:
   - `GET /user` — exact regex `^/user$`.
   - `GET /repos/{owner}/{repo}/branches/{branch}` — regex
     `^/repos/[^/]+/[^/]+/branches/[^/]+$`; the branch is validated by `_validate_ref` and then
     URL-encoded with `urllib.parse.quote(branch, safe="")`, so `codeops/issue-12` becomes one
     path segment. AR-22.
2. Reuse the existing `Context.branch` and `Context.push_remote` values (already resolved by
   `resolve_context` for the current branch). Add a branch-target helper
   `_resolve_push_target(context, branch)` so `--branch NAME` resolves that branch's push
   remote/repository in Git/existing-resolver order: `branch.<NAME>.pushRemote` →
   `remote.pushDefault` → `branch.<NAME>.remote` → `origin`/`issueRemote` fallback, without
   mutating `Context.branch` or existing `resolve_context` current-branch semantics. Cache
   `account_login: Optional[str]` and `issue_default_branch: Optional[str]` on `Context` for the
   run. AR-22. Do not add a second wrapper around `require_capture`; `pr create` calls the
   existing `require_capture(context)` gate (the same `repo.enabled` check). D10-005.
3. Extend `detect` additively:
   - Add optional `--branch NAME` (default current branch) so deliver can resolve the target
     branch's push remote/repository before checkout.
   - Result gains `account: {login: string} | null`, `issueDefaultBranch: string | null`,
     `pushRemote: string | null`, and `branch: string | null` (the selected/current branch; `null`
     when detached). `pushRemote`/`pushRepository` resolve in Git order:
     `branch.<NAME>.pushRemote` → `remote.pushDefault` → `branch.<NAME>.remote` →
     `origin`/`issueRemote` fallback. Existing fields keep their names and meaning.
   - While GitHub is signed in, read the issue-repository metadata once for visibility and
     `default_branch`, and read `GET /user` once for the login. Failures append warnings and leave
     the corresponding field `null`; default `detect` still exits 0.
   - Add `detect --strict`: require a supported GitHub provider, the CLI, sign-in, an authenticated
     login, and the issue default branch. Missing provider/Azure/CLI/sign-in fail with the existing
     `no-provider` / `unsupported-host` / `cli-missing` / `not-authenticated` skip codes and exit
     status; read failures propagate their existing closed error code; malformed or missing fields
     are `invalid-input` with stable field-qualified message prefixes `account:` (login) or
     `default-branch:` (issue metadata) so callers can map them deterministically. Default
     `detect` remains best-effort exit 0. AR-22.
4. Add `branch get NAME [--repository issue|push]`:
   - Validate `NAME` with `_validate_ref(name, "branch")`.
   - Choose repository: `issue` (default) → `context.issue_repository`; `push` →
     the push repository resolved for `NAME` in Git order (`branch.<NAME>.pushRemote` →
     `remote.pushDefault` → `branch.<NAME>.remote` → `origin`/`issueRemote`; same as
     `context.push_repository` when `NAME` is the current branch).
   - `GET /repos/{repo}/branches/{quote(name, safe="")}`; allowlist checked by `Runner.api`.
   - Success dict with `commit.sha` string → `{"repository": repo, "branch": name, "exists": true,
     "sha": sha}`; validate SHA with `_validate_sha`.
   - 404 (`RepoError` code `not-found`) → `{"repository": repo, "branch": name, "exists": false,
     "sha": ""}` without an error.
   - Other provider errors propagate their closed code (`permission-denied`, `rate-limited`,
     `not-authenticated`, `cli-error`, `timeout` is not a code — read timeouts map to `cli-error`);
     malformed response → `cli-error`. AR-22.
5. Add `pr create --payload FILE` (FR-15, AR-147, AR-22):
   - Gate: `require_provider(context)` then existing `require_capture(context)`; provider not
     GitHub or Azure → existing skip/unsupported behavior; consent off → exit 3 with setup-repo
     warning.
   - Load the payload with a bounded JSON reader that allows JSON framing/escaping overhead around
     decoded fields (for example a raw cap derived from `MAX_TITLE + MAX_BODY` plus margin), not the
     60,000-character raw `_load_payload` cap; enforce exact decoded bounds below. Reject non-object
     or invalid JSON with `invalid-input`. `_require_fields(payload, ("title", "body", "base"),
     ("title", "body", "base", "draft"))`.
   - Validate before scrubbing: `title` bounded `MAX_TITLE`; `body` bounded `MAX_BODY` (a
     60,000-character body must be accepted when framing fits); `base` bounded string of at most 200
     characters + `_validate_ref(base, "base branch")`; `draft` if present must be `bool`. Any
     unknown field/type/bound/ref failure → `invalid-input`.
   - Scrub `title` and `body` with `scrub_text`; use scrubbed values for the PR; reject if a
     scrubbed value exceeds its bound.
   - Head branch: `_git_branch(Runner)`; `None` → `invalid-input` ("HEAD is detached"); validate
     branch name with `_validate_ref(branch, "head branch")` before any `owner:` prefix.
   - Local HEAD: `git rev-parse HEAD`, strip, validate `_validate_sha`; unreadable/short/invalid →
     `invalid-input`. Compare lowercase hex.
   - Base existence: one `branch get` read on the **issue** repository (through the same helper);
     `exists: false` → `invalid-input`; other errors propagate their closed code. Head branch name
     equal to `base` → `invalid-input`.
   - Pushed head: one `branch get` read on the **push** repository; `exists: false` or SHA mismatch
     with local HEAD → `invalid-input`; malformed response → `cli-error`; provider errors propagate
     their closed code. Returned `sha` lowercase must equal local HEAD. ST-10 distinguishes these.
   - Cross-repository head: when the push repository differs from the issue repository, render
     the head as `<pushOwner>:<branch>` for any owner (user or organization) after validating the
     branch name; the rendered value is passed only to `gh pr create` argv and is never passed to
     the ref validation regex (FR-15/AC-11). The installed gh 2.103.0 documents organization
     owners as unsupported for `--head`; the adapter adds no local owner-type rejection or extra
     metadata read — gh's failure propagates through the existing `_map_failure` closed mapping
     (generic failure `cli-error`; mapped auth/permission/rate-limit/validation codes retain their
     own names). AR-147.
   - Open-PR lookup: `GET /repos/{issueRepo}/pulls` with params `head=<owner>:<branch>` and
     `state=open` (owner from push repository; same owner when repositories match). Non-list
     response → `cli-error`. Zero → create; one whose `base.ref == base` → return
     `{"created": false, "number": <int>, "url": <html_url>}`; one whose base differs →
     `invalid-input`; more than one open PR for the head → `invalid-input`.
   - New PR: run `gh pr create` via `Runner._run`/a small helper with argv
     `["pr","create","--repo",<issue repo target>,"--title",title,"--body-file",tmp,"--base",base]`
     plus `["--head", f"{pushOwner}:{branch}"]` only when push repository differs from issue
     repository, and `["--draft"]` only when `draft is True`. `_gh_command` must not add a second
     `-R` when `--repo` is already present; the `--repo` value is `context.pin` when available
     (`host/owner/repo`), else `context.issue_repository`. For `pr create`, the body file must be
     created inside the validated `$CODEOPS_TMPDIR` session scratch (no OS-temp fallback); if the
     scratch root is unavailable or unsafe, fail closed with existing code `invalid-input` before
     writing or mutation. Existing adapter callers keep their existing `_body_file` behavior.
     Remove the body file in `finally`. Mutation timeout maps to `timeout-unknown` through
     `Runner._run(mutation=True)`.
   - Parse the last URL on stdout matching `/pull/(\d+)`; return
     `{"created": true, "number": <int>, "url": <url>}`. Missing/unparsable URL → `cli-error`.
6. Share the bounded framing-aware JSON reader with body-bearing issue commands (`issue comment`,
   `issue update` body, `issue create` body) in addition to `pr create`, so a rendered
   60,000-character helper questions/status body is accepted when its decoded `body` is within
   `MAX_BODY` even with JSON framing/escaping overhead. Enforce decoded bounds and existing
   `invalid-input` errors; extend existing payload tests and add near-limit framing cases in
   ST-5/ST-13. No new error code or dependency.
7. Scope comment dedupe to the running account (AR-25):
   - Add `_account_login(context)` resolving the authenticated login from `GET /user` (cached on
     `Context`); failure propagates the closed error (fail closed). Empty/missing login is
     `invalid-input`.
   - `_ensure_comment` compares marker/exact body only against comments whose `author` matches the
     running login case-insensitively. Any author matching a different login is ignored for dedupe.
   - Applies to every `issue comment` caller, including `issue close`; posted body and operation
     marker stay unchanged. This is the shared security choke point required by RD-13 FR-7/FR-9/
     FR-11 and AR-25; existing caller behavior and tests change deliberately.
   - Update fake fixtures/tests whose duplicate-suppression cases currently use another author
     (`commentFixture` defaults to `"bob"`), the local fake-`gh` harness in
     `scripts/codeops_repo.impl.test.mjs` (add `/user`), and
     `scripts/codeops_repo_close.spec.test.mjs`; add an explicit forged-comment test where a
     comment by another account carries the expected marker/body and the command still posts.

## Implementation Details

### New Types/Interfaces

Python helpers (module-private unless named):

```python
def _account_login(context: Context) -> str: ...
def _resolve_push_target(context: Context, branch: Optional[str]) -> Tuple[str, str]: ...
def _branch_read(context: Context, name: str, repository: str) -> Dict[str, Any]: ...
def command_detect(context: Context, strict: bool = False, branch: Optional[str] = None) -> Dict[str, Any]: ...
def command_branch_get(context: Context, name: str, repository: str) -> Dict[str, Any]: ...
def command_pr_create(context: Context, payload_path: str) -> Dict[str, Any]: ...
```

CLI additions:

```text
python3 codeops_repo.py detect [--strict] [--branch NAME] [--host H] [--remote R] [--root DIR]
python3 codeops_repo.py branch get NAME [--repository issue|push] [--root DIR]
python3 codeops_repo.py pr create --payload FILE [--root DIR]
```

Update `build_parser`, `run_command`, and `VALUE_OPTIONS` (`--repository`) accordingly. Pass
`branch=args.branch` only in the detect dispatch (do not add a Settings branch override or mutate
`Context.branch`); keep existing detect dispatch behavior when `--branch` is absent. Add the new
commands (`branch get`, `pr create`) and `--branch`/`--strict` flags to the module docstring usage
block.

### Integration Points

- `Runner.api` performs the allowlist check; `Runner.api` already adds `--hostname` for enterprise
  hosts.
- `scrub_text` scrubs title/body with the existing rule set; scrubbed values are bounded before the
  body file is written.
- `context.warnings` carries detect non-strict failures; `_emit` keeps five envelope keys.
- `detect` uses one issue-repository metadata read for visibility and default branch; `/user` is
  one additional read only when signed in.
- `detect` returns `pushRemote`/`pushRepository` and `branch` for the selected branch (current by
  default, or `--branch NAME`) via `_resolve_push_target` so workspace setup can fetch the issue
  branch from the right remote and record the original branch; `command_detect(context, strict,
  branch)` keeps `Context.branch` as the checked-out branch. `branch get --repository push` calls
  the same helper with `NAME`.
- `pr create` calls existing `require_capture`; no extra repository-metadata read is added for
  cross-repository heads (FR-15 uses the rendered `owner:branch` head directly).

## Code Examples

```text
# Strict detect (deliver intake)
python3 scripts/codeops_repo.py detect --strict --root .
# → result.account.login, result.issueDefaultBranch, result.pushRemote, result.branch

# Branch read on the issue repository
python3 scripts/codeops_repo.py branch get codeops/issue-12 --repository issue --root .
# → {"repository":"org/proj","branch":"codeops/issue-12","exists":true,"sha":"..."}

# PR create payload
{"title":"Deliver issue #12","body":"Summary...\n\nRefs #12","base":"develop","draft":false}
```

## Error Handling

| Error Case | Handling Strategy | AR Ref |
|---|---|---|
| Non-interactive cancellation/message | Not an adapter path; skill helper owns it | AR-16 |
| `detect --strict` provider/Azure/CLI/sign-in missing | Existing `no-provider`/`unsupported-host`/`cli-missing`/`not-authenticated` skip codes and exit status | AR-22 |
| `detect --strict` `/user` or default branch unreadable | Propagate mapped closed code; malformed/missing field → `invalid-input` with `account:` or `default-branch:` message prefix | AR-22 |
| Default `detect` read failure | Exit 0; warning; nullable field `null`; existing fields unchanged | AR-22 |
| Branch read 404 | Return `exists: false, sha: ""` | AR-22 |
| Branch ref fails validation | `invalid-input`; no provider call | AR-22 |
| Branch read provider error | Propagate closed code (`permission-denied`, `rate-limited`, `not-authenticated`, `cli-error` for read timeout/malformed, etc.) | AR-22 |
| `pr create` consent off | `no-provider` exit 3 with `SETUP_REPO_WARNING` via existing `require_capture` | AR-22 |
| Payload unknown field/type/bound/ref | `invalid-input` before scrubbing/reading git | AR-22 |
| Valid 60,000-character body (pr create or body-bearing issue command) | Accepted when JSON framing/escaping fits the shared bounded reader; decoded body ≤ `MAX_BODY` | AR-22 |
| Detached HEAD / head == base / unpushed or stale head / missing base / multiple open PRs | `invalid-input` with specific message; provider errors propagate their closed code | AR-22 |
| Cross-repository fork head (any owner) | Render `<pushOwner>:<branch>` and pass to `gh pr create`; no local owner rejection or extra metadata read; gh failure propagates through existing `_map_failure` (generic `cli-error`, mapped codes preserved) | FR-15, AR-22 |
| `$CODEOPS_TMPDIR` unavailable/unsafe for `pr create` body file | existing code `invalid-input` before writing or mutation; no OS-temp fallback | Workspace hygiene |
| Open PR with different base | `invalid-input` | AR-22 |
| `gh pr create` timeout | `timeout-unknown` (exit 4) | AR-22 |
| Comment dedupe login unavailable | Propagate closed auth/CLI error; no duplicate guess; missing login `invalid-input` | AR-25 |
| Malformed branch/PR response | `cli-error` | AR-22 |

## Testing Requirements

Spec cases ST-1 … ST-16 in [07-testing-strategy.md](07-testing-strategy.md) are automated in
`scripts/codeops_repo_detect.spec.test.mjs` (ST-1, ST-2, ST-14, ST-15, malformed `/user` part of
ST-16), `scripts/codeops_repo_branch.spec.test.mjs` (ST-3, ST-4, malformed branch part of ST-16),
`scripts/codeops_repo_pr.spec.test.mjs` (ST-5…12, malformed pulls/URL part of ST-16), and
`scripts/codeops_repo_comment.spec.test.mjs` (ST-13) using the fake `gh`/`git` harness. The shared
bounded JSON reader's near-limit framing cases cover `pr create` and body-bearing issue commands
(`issue comment`, `issue update`, `issue create`). Fixtures are extended minimally: default `/user`
login, issue metadata `default_branch`, fake `pr create` URL response, `git rev-parse HEAD`, and
login/comment author fixtures. Implementation tests in
`scripts/codeops_repo_deliver.impl.test.mjs` cover attempt counts (exactly one base read and one
push-head read), payload boundary/framing, temp body-file cleanup and missing-scratch fail-closed,
allowlist rejections, malformed JSON shapes, credential scrubbing in title/body, generic
cross-repository head rendering, and forged comment dedupe. Existing adapter suites remain green after the listed fixture
and expectation updates, including `scripts/codeops_repo_issues.spec.test.mjs`,
`scripts/codeops_repo_close.spec.test.mjs`, and `scripts/codeops_repo.impl.test.mjs`.
