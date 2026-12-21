# Adapter Deliver Extensions: deliver — Take a Tracker Issue Through CodeOps

> **Document**: 03-01-adapter-deliver-extensions.md
> **Parent**: [Index](00-index.md)

## Overview

Extend the single adapter `scripts/codeops_repo.py` with the reads and one mutation RD-13 requires:
authenticated account login, issue-repository default branch, strict branch existence/tip read,
`pr create`, and own-account comment dedupe. Existing commands and the five-key envelope
(`ok`, `provider`, `result`, `error`, `warnings`) stay unchanged. All provider access remains
argv-only; all outbound title/body text passes the existing scrubber; all new API paths are
allowlisted; no new dependency is added. AR-22, AR-25.

## Architecture

### Current Architecture

`Runner` (`scripts/codeops_repo.py:654-791`) runs `gh`/`git` argv lists with timeouts, retries, and
closed error mapping. `Context` holds detected provider/repositories/config/signed-in state;
`require_provider` and `require_capture` gate commands. `command_detect` is best-effort and never
fails for missing metadata. `_ensure_comment` dedupes against every commenter. `pr create` does not
exist; `API_TEMPLATES` lacks `/user` and plain branch reads.

### Proposed Changes

1. Add allowlist entries:
   - `GET /user` — exact regex `^/user$`.
   - `GET /repos/{owner}/{repo}/branches/{branch}` — regex
     `^/repos/[^/]+/[^/]+/branches/[^/]+$`; the branch is validated by `_validate_ref` and then
     URL-encoded with `urllib.parse.quote(branch, safe="")`, so `codeops/issue-12` becomes one
     path segment. AR-22.
2. Add `Context.account_login: Optional[str]` and `Context.issue_default_branch: Optional[str]`
   (or resolve through helpers) cached per run. AR-22.
3. Add shared `require_repo_enabled(context)` with the existing `require_capture` behavior
   (`repo.enabled is not True` → `RepoError("no-provider", SETUP_REPO_WARNING, EXIT_SKIPPED,
   [SETUP_REPO_WARNING])`); make `require_capture` call it so both gates stay one rule. AR-22.
4. Extend `detect` additively: result gains `account: {login: string} | null` and
   `issueDefaultBranch: string | null`. Failures append warnings; default `detect` still exits 0.
   Add `detect --strict`: when provider is GitHub, signed in, and `/user` or the issue repository
   default-branch read fails/unavailable, raise the underlying closed error (or `invalid-input`
   for a malformed/missing field) so the command exits nonzero with the standard error envelope.
   AR-22.
5. Add `branch get NAME [--repository issue|push]`:
   - Validate `NAME` with `_validate_ref(name, "branch")`.
   - Choose repository: `issue` (default) → `context.issue_repository`; `push` →
     `context.push_repository or context.issue_repository`.
   - `GET /repos/{repo}/branches/{quote(name, safe="")}`; allowlist checked by `Runner.api`.
   - Success dict with `commit.sha` string → `{"repository": repo, "branch": name, "exists": true,
     "sha": sha}`; validate SHA with `_validate_sha`.
   - 404 → `{"repository": repo, "branch": name, "exists": false, "sha": ""}` without an error.
   - Other provider errors propagate their closed code (`permission-denied`, `rate-limited`,
     `not-authenticated`, `cli-error`, `timeout` as applicable). Malformed response →
     `cli-error`. AR-22.
6. Add `pr create --payload FILE` (FR-15, AR-147, AR-22):
   - Gate: `require_provider(context)` then `require_repo_enabled(context)`; provider not GitHub or
     Azure → existing skip/unsupported behavior; consent off → exit 3 with setup-repo warning.
   - Load payload with `_load_payload`; `_require_fields(payload, ("title", "body", "base"),
     ("title", "body", "base", "draft"))`.
   - Validate before scrubbing: `title` bounded `MAX_TITLE`; `body` bounded `MAX_BODY`; `base`
     bounded string + `_validate_ref(base, "base branch")`; `draft` if present must be `bool`.
     Any unknown field/type/bound/ref failure → `invalid-input`.
   - Scrub `title` and `body` with `scrub_text`; use scrubbed values for the PR.
   - Head branch: `_git_branch(Runner)`; `None` → `invalid-input` ("HEAD is detached"); validate
     branch name with `_validate_ref(branch, "head branch")` before any `owner:` prefix.
   - Local HEAD: `git rev-parse HEAD`, strip, validate `_validate_sha`; unreadable/short/invalid →
     `invalid-input`. Compare lowercase hex.
   - Base existence: one `branch get` read on the **issue** repository (through the same helper);
     `exists: false` → `invalid-input`; other errors propagate. Head branch name equal to `base` →
     `invalid-input`.
   - Pushed head: one `branch get` read on the **push** repository; `exists: false` or unreadable
     → `invalid-input`; returned `sha` lowercase must equal local HEAD → otherwise `invalid-input`.
   - Open-PR lookup: `GET /repos/{issueRepo}/pulls` with params `head=<owner>:<branch>` and
     `state=open` (owner from push repository; same owner when repositories match). Non-list
     response → `cli-error`. Zero → create; one whose `base.ref == base` → return
     `{"created": false, "number": <int>, "url": <html_url>}`; one whose base differs →
     `invalid-input`; more than one open PR for the head → `invalid-input`.
   - New PR: run `gh pr create` via `Runner._run`/a small helper with argv
     `["pr","create","--repo",<issue repo target>,"--title",title,"--body-file",tmp,"--base",base]`
     plus `["--head", f"{pushOwner}:{branch}"]` only when push repository differs from issue
     repository, and `["--draft"]` only when `draft is True`. Do not let `_gh_command` add a second
     `-R` when `--repo` is already present; the `--repo` value is `context.pin` when available
     (`host/owner/repo`), else `context.issue_repository`. Body file is written under
     `$CODEOPS_TMPDIR` (existing `_body_file`) and removed in `finally`. Mutation timeout maps to
     `timeout-unknown` through `Runner._run(mutation=True)`.
   - Parse the last URL on stdout matching `/pull/(\d+)`; return
     `{"created": true, "number": <int>, "url": <url>}`. Missing/unparsable URL → `cli-error`.
7. Scope comment dedupe to the running account (AR-25):
   - Add a helper that resolves the authenticated login from `GET /user` (cached on `Context`);
     failure propagates the closed error (fail closed).
   - `_ensure_comment` compares marker/exact body only against comments whose `author` matches the
     running login case-insensitively. Any author matching a different login is ignored for dedupe.
   - Applies to every `issue comment` caller; posted body and operation marker stay unchanged.
   - Update fake fixtures/tests whose duplicate-suppression cases currently use another author
     (`commentFixture` defaults to `"bob"`); add an explicit forged-comment test where a comment
     by another account carries the expected marker/body and the command still posts.

## Implementation Details

### New Types/Interfaces

Python helpers (module-private unless named):

```python
def require_repo_enabled(context: Context) -> None: ...
def _account_login(context: Context) -> str: ...
def _branch_read(context: Context, name: str, repository: str) -> Dict[str, Any]: ...
def command_detect(context: Context, strict: bool = False) -> Dict[str, Any]: ...
def command_branch_get(context: Context, name: str, repository: str) -> Dict[str, Any]: ...
def command_pr_create(context: Context, payload_path: str) -> Dict[str, Any]: ...
```

CLI additions:

```text
python3 codeops_repo.py detect [--strict] [--host H] [--remote R] [--root DIR]
python3 codeops_repo.py branch get NAME [--repository issue|push] [--root DIR]
python3 codeops_repo.py pr create --payload FILE [--root DIR]
```

Update `build_parser`, `run_command`, and `VALUE_OPTIONS` (`--repository`) accordingly. Add the two
new commands to the module docstring usage block.

### Integration Points

- `Runner.api` performs the allowlist check; `Runner.api` already adds `--hostname` for enterprise
  hosts.
- `scrub_text` scrubs title/body with the existing rule set; scrubbed values are bounded before
  the 60,000-character body file is written.
- `context.warnings` carries detect non-strict failures; `_emit` keeps five envelope keys.
- `detect` uses one issue-repository metadata read for visibility and default branch; `/user` is
  one additional read only when signed in.

## Code Examples

```text
# Strict detect (deliver intake)
python3 scripts/codeops_repo.py detect --strict --root .
# → result.account.login, result.issueDefaultBranch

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
| `detect --strict` when signed out/provider missing | Existing `no-provider`/`not-authenticated` skip codes; default detect remains exit 0 | AR-22 |
| `/user` or default branch unreadable in strict mode | Propagate mapped closed code (or `invalid-input` for malformed) | AR-22 |
| Branch read 404 | Return `exists: false, sha: ""` | AR-22 |
| Branch ref fails validation | `invalid-input`; no provider call | AR-22 |
| `pr create` consent off | `no-provider` exit 3 with `SETUP_REPO_WARNING` | AR-22 |
| Payload unknown field/type/bound/ref | `invalid-input` before scrubbing/reading git | AR-22 |
| Detached HEAD / head == base / unpushed or stale head / missing base / multiple open PRs | `invalid-input` with specific message | AR-22 |
| Open PR with different base | `invalid-input` | AR-22 |
| `gh pr create` timeout | `timeout-unknown` (exit 4) | AR-22 |
| Comment dedupe login unavailable | Propagate closed auth/CLI error; no duplicate guess | AR-25 |
| Malformed branch/PR response | `cli-error` | AR-22 |

## Testing Requirements

Spec cases ST-1 … ST-16 in [07-testing-strategy.md](07-testing-strategy.md) are automated in
`scripts/codeops_repo_deliver.spec.test.mjs` using the fake `gh`/`git` harness (fixtures extended
minimally: default `/user` login, issue metadata `default_branch`, fake `pr create` URL response,
`git rev-parse HEAD`). Implementation tests in `scripts/codeops_repo_deliver.impl.test.mjs` cover
attempt counts (exactly one base read and one push-head read), temp body-file cleanup, allowlist
rejections, malformed JSON shapes, credential scrubbing in title/body, and forged comment dedupe.
Existing adapter tests remain green after fixture/login updates.
