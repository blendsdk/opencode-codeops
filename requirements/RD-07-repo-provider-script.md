# RD-07: Repo Provider Script (`codeops_repo.py`)

> **Document**: RD-07-repo-provider-script.md
> **Status**: Review
> **Created**: 2026-12-01
> **Project**: opencode-codeops
> **Depends On**: —
> **CodeOps Artifact Schema**: 1

---

## Feature Overview

CodeOps skills need to read and change the repository's issue tracker and watch its CI. Doing that
with ad hoc `gh` commands in every skill would scatter quoting rules, error handling, secret
scrubbing, and GitHub-specific shapes across Markdown instructions, and it would make the planned
Azure DevOps support (4.1.0) a rewrite.

`scripts/codeops_repo.py` is the one place that talks to the hosting provider. It detects the
provider from the git remote, delegates every operation to the provider's own CLI (`gh` in 4.0.0;
`az` in 4.1.0), and returns one neutral JSON shape. It is a thin, deterministic adapter: it never
re-implements the provider, never stores issues locally, and treats a missing CLI or sign-in as a
warning so CodeOps work never stops because of the tracker. It is also the single choke point for
content safety: every outbound text is scrubbed here, and every API call is checked against an
allowlist.

---

## Functional Requirements

### Must Have

- [ ] **FR-1 — Invocation.** The script runs as `python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_repo.py"
      <command> …` on Python 3.8+ with the standard library only, and works from any directory
      inside the repository (`--root` overrides). (AR #34)
- [ ] **FR-2 — Output envelope.** Every command prints exactly one JSON object to stdout:
      `{"ok": bool, "provider": "github"|"azure"|null, "result": <object|array|null>,
      "error": {"code": <code>, "message": <text>}|null, "warnings": [<text>, …]}`. Error codes are
      the closed set `no-provider`, `unsupported-host`, `cli-missing`, `not-authenticated`,
      `permission-denied`, `not-found`, `rate-limited`, `timeout-unknown`, `invalid-input`,
      `cli-error`. (AR #90)
- [ ] **FR-3 — Exit codes.** `0` ok; `1` error; `2` usage error; `3` skipped because no usable
      provider (no CLI, not signed in, unsupported or unknown host, or integration disabled);
      `4` a mutation timed out with an unknown outcome. (AR #30, AR #31, AR #90)
- [ ] **FR-4 — Provider detection.** The *issue repository* is the `upstream` remote when it
      exists, otherwise `origin`; the *push repository* is the current branch's push remote
      (`branch.<b>.pushRemote`, `remote.pushDefault`, `branch.<b>.remote`, then `origin`). Host
      rules: `github.com` (https or ssh) → `github`; `dev.azure.com/<org>/<project>/_git/<repo>`,
      `<org>.visualstudio.com`, or `ssh.dev.azure.com:v3/…` → `azure`; anything else → no provider.
      The `repo` config (RD-08) may set `host` (for GitHub Enterprise) and `remote`, which override
      detection. Every command passes the target repository to `gh` explicitly (`--repo`); issue
      commands use the issue repository, pipeline commands the push repository. (AR #31, AR #35,
      AR #96)
- [ ] **FR-5 — Azure in 4.0.0.** When the provider is `azure`, every command exits `3` with the
      warning "Azure DevOps support arrives in CodeOps 4.1.0". (AR #32)
- [ ] **FR-6 — `detect`.** Returns the provider, host, issue repository (`owner/name`), push
      repository, live visibility (`public`, `private`, `internal`), the CLI path and version, and
      whether the user is signed in. Never fails because of sign-in. (AR #31, AR #89)
- [ ] **FR-7 — `doctor`.** Returns a pass/warn/fail list for: CLI present and version ≥ the minimum
      (FR-17); signed in; remote resolved and provider supported; issue and push repositories;
      visibility; the user's permission on the issue repository; each configured kind and
      provenance label present or missing; sub-issue support; pin support; branch rules readable;
      `repo` config valid against the schema. Prints JSON, or a human-readable table with
      `--format table`. (AR #81, AR #91)
- [ ] **FR-8 — Issue commands.** `issue get <n>`, `issue list`, `issue search --title <text>`,
      `issue create`, `issue update <n>`, `issue comment <n>`, `issue link --parent <n> --child <m>`,
      `issue close <n> --reason completed|not-planned|duplicate`, `issue reopen <n>`,
      `issue pin <n>`, `issue ref <n>`. Titles, bodies, labels, and comments are read from a JSON
      payload file (`--payload <file>`), never from command-line text. (AR #34, AR #117)
- [ ] **FR-9 — Idempotent create.** `issue create` computes the fingerprint (FR-12), appends the
      hidden fingerprint line to the body, and first looks for an existing issue with that
      fingerprint (FR-13). If one exists it creates nothing and returns
      `{"created": false, "match": {number, state, stateReason}}`; otherwise it creates the issue
      and returns `{"created": true, "number", "url"}`. Re-running a create after an exit `4` is
      therefore safe. (AR #36, AR #52, AR #94)
- [ ] **FR-10 — Pipeline commands.** `pipeline list --commit <sha>|--branch <b>`,
      `pipeline status --commit <sha>` (aggregate over the required set, FR-15),
      `pipeline watch --commit <sha> --timeout <min>` (polls until every required run completes or
      the timeout passes; default 30), `pipeline logs <run> --failed` (the failed jobs' logs, written
      to a file in the session temp directory, with the last 200 lines per failed job returned).
      Run status is normalized to `queued`, `running`, `success`, `failure`, `cancelled`, `none`.
      (AR #34, AR #108, AR #109, AR #111)
- [ ] **FR-11 — Label commands.** `label list` and `label create --name --color --description`
      (used only by `setup-repo`, RD-08). (AR #80, AR #119)
- [ ] **FR-12 — Fingerprint.** `v1:` plus the first 16 hex characters of the SHA-256 of
      `kind + "\n" + normalized title + "\n" + path`, where the title is lower-cased with runs of
      non-alphanumeric characters collapsed to one space and trimmed, and the path is the
      repository-relative POSIX primary path or `-` when there is none. The body carries it as the
      last line `<!-- codeops:fp=v1:<16 hex> -->`. (AR #36, AR #55, AR #94)
- [ ] **FR-13 — Fingerprint lookup.** Lists issues carrying the provenance label in all states
      through the provider's regular issue listing (not search), newest first, up to 1,000, and
      matches fingerprints locally. For a match it returns the state and `stateReason`; a duplicate
      closed with a "Duplicate of #N" reference is followed to #N. (AR #94, AR #95)
- [ ] **FR-14 — Trust information.** `issue get` and `issue list` include each issue's and comment's
      author login and `author_association` (from the REST issue API) and mark text whose author
      association is not `OWNER`, `MEMBER`, or `COLLABORATOR` as `external: true`; comments are
      always `external: true`. (AR #116)
- [ ] **FR-15 — Required checks.** The required set for a branch comes from the branch-rules
      endpoint (readable with read access) plus classic branch protection when readable. When no
      rule requires checks, every run triggered by the commit is required. When the rules cannot be
      read (403/404), the result says `required: "unknown"`, every triggered run is watched, and a
      warning distinguishes this from "none configured". (AR #61, AR #78, AR #91)
- [ ] **FR-16 — Content caps.** `issue list` returns at most 200 issues per call with the title and
      the first 500 characters of each body; `pipeline logs` returns at most the last 200 lines per
      failed job. Every truncation sets `truncated: true`. More is fetched only with explicit
      `--page`/`--full`. (AR #111)
- [ ] **FR-17 — CLI version.** The minimum supported `gh` version is the version verified by the
      release smoke test (2.103.0 for 4.0.0). An older `gh` still runs, with a `doctor` warning.
      (AR #91, AR #122)
- [ ] **FR-18 — Timeouts and rate limits.** Each `gh` call has a 60-second timeout. A timed-out
      read returns `cli-error`; a timed-out mutation returns `timeout-unknown` (exit 4). A
      rate-limit response is retried at most twice with backoff (10 s, then 30 s), then returns
      `rate-limited`. (AR #94, AR #122)
- [ ] **FR-19 — Scrubbing.** Every outbound text (issue title and body, comment, close comment,
      dashboard body) is scrubbed before it is sent, and `scrub` is also a command so skills can
      scrub drafts before writing them to disk. Detected: known token prefixes (`ghp_`, `gho_`,
      `ghu_`, `ghs_`, `github_pat_`, `AKIA`, `xox[abprs]-`, `sk-`), private-key blocks,
      `key=value` / `key: value` pairs whose key contains `password`, `passwd`, `secret`, `token`,
      `apikey`, or `api_key`, JWTs, high-entropy strings of 32+ characters, email addresses, and
      absolute or home paths (rewritten repository-relative or to `~`). Commit SHAs (40 hex), `#n`
      references, and the fingerprint line are not flagged. A match is replaced by
      `[REDACTED:<type>]`; the result lists each match's type and location (never its value) and
      sets `scrubbed: true`. (AR #37, AR #115)
- [ ] **FR-20 — Credential stripping.** Credentials embedded in remote URLs
      (`https://user:token@host/…`) are removed from every output, including `gh` error text passed
      through. (AR #117)
- [ ] **FR-21 — API allowlist.** Where `gh` has no subcommand, the script calls the REST API
      through `gh api` only for an internal allowlist of method + path templates (issues, issue
      comments, sub-issues, pins, labels, branch rules and protection, Actions runs, jobs, and logs,
      repository metadata, security advisories). Numeric ids are validated, and owner and
      repository come only from detection. No command exposes a generic API call. (AR #34, AR #118)
- [ ] **FR-22 — Security advisories.** `advisory draft` creates a private draft repository security
      advisory from a payload file when the repository supports it, and otherwise returns
      `not-found` with the path to `SECURITY.md` if present. (AR #114)
- [ ] **FR-23 — Shell safety.** The script runs `gh` and `git` with argument lists only, never
      through a shell, and never builds a command from issue, comment, log, or remote text.
      (AR #117)

### Should Have

- None.

### Won't Have (Out of Scope)

- The Azure DevOps adapter — 4.1.0 (AR #32).
- Jira, GitLab, Bitbucket (AR #44).
- A local issue store or offline queue (AR #30).
- Re-running or triggering pipelines (AR #44).
- A generic API passthrough command (AR #118).

---

## Technical Requirements

### Command surface (L)

| Command | Purpose | Mutates |
|---|---|---|
| `detect` | Provider, repositories, visibility, CLI, sign-in | no |
| `doctor [--format table]` | Health report (FR-7) | no |
| `scrub --payload <file>` | Scrub a draft without sending it | no |
| `issue get <n>` / `issue list [--label] [--state] [--page]` / `issue search --title` | Read issues | no |
| `issue find --kind --title --path` | Fingerprint lookup (FR-13) | no |
| `issue create --payload` | Idempotent create (FR-9) | yes |
| `issue update <n> --payload` / `issue comment <n> --payload` | Edit body or labels / comment | yes |
| `issue link --parent <n> --child <m>` | Sub-issue link | yes |
| `issue close <n> --reason … [--payload]` / `issue reopen <n>` / `issue pin <n>` | State changes | yes |
| `issue ref <n>` | Commit reference: `#n`, or `owner/repo#n` when the issue and push repositories differ | no |
| `label list` / `label create` | Labels (setup only) | create: yes |
| `pipeline list` / `status` / `watch` / `logs` | CI (FR-10) | no |
| `advisory draft --payload` | Private security advisory | yes |

### Payload file (S)

```json
{
  "title": "Parser drops trailing comments",
  "body": "…hand-off template text…",
  "kind": "bug",
  "path": "src/parser/expression.ts",
  "labels": ["codeops", "bug"]
}
```

The agent writes the payload with its file tool into the session temp directory; the script
deletes nothing it did not create.

### Testing (M)

Tests run the script against fake `gh` and `git` executables placed first on `PATH`; the fakes
record their argument lists and return canned JSON. No test contacts GitHub. (AR #43)

---

## Integration Points

### With RD-08 (`setup-repo`)
- Reads the `repo` config section; `label create` and `doctor` serve setup.

### With RD-09, RD-10, RD-11
- Every tracker and CI operation in those RDs goes through this script; none calls `gh` directly.

---

## Scope Decisions

| Decision | Options Considered | Chosen | Rationale | AR Ref |
|----------|-------------------|--------|-----------|--------|
| Language and form | Bash / Python | Python 3.8+ stdlib, one script | JSON handling and testability | AR #34 |
| Provider source | Config / remote | Git remote, config override | Zero setup for the common case | AR #31 |
| Auth problems | Block / warn | Warn and skip (exit 3) | Work never stops for the tracker | AR #30, AR #31 |
| Output | gh JSON / neutral | Neutral envelope, closed error codes | Provider-neutral callers | AR #90 |
| Repositories | One / two | Issue repo + push repo | Forks | AR #35, AR #96 |
| Dedupe | Search / list + local | List + local match, idempotent create | Search lags behind creates | AR #94 |
| Matched state | Always comment / per state | Per-state mapping | Regressions and duplicates differ | AR #95 |
| Trust | Labels / author association | `author_association` | Labels can be faked | AR #116 |
| Required checks | Protection only / rules + protection | Rules + protection, explicit `unknown` | Non-admins cannot read protection | AR #91 |
| Caps | None / fixed | Fixed with truncation flags | Context and cost | AR #111 |
| Scrubbing | Skill / script | Script choke point, typed redaction | One enforced path | AR #115 |
| Text transport | Command line / file | Payload file, argv-only gh | Injection safety | AR #117 |
| API passthrough | Generic / allowlist | Internal allowlist | Bounded mutation surface | AR #118 |
| Security findings | Issue / advisory | Private draft advisory | No public disclosure | AR #114 |
| Version and timeouts | — | Smoke-verified minimum; 60 s; 2 retries | See AR #122 | AR #122 |

---

## Security Considerations

- **Data sensitivity**: issue bodies and CI logs can contain secrets or personal data; FR-19
  scrubs all outbound text and FR-20 strips credentials from remote URLs. Logs are written to the
  session temp directory, never to the repository.
- **Input validation**: payload files must be JSON objects with string fields of bounded length
  (title ≤ 256, body ≤ 60,000 characters); issue numbers and run ids must be positive integers;
  `--reason` and kind values are closed sets.
- **Authentication & authorization**: the user's own `gh` login; the script never stores tokens.
  Permission errors return `permission-denied` with the missing capability.
- **Injection risks**: argv-only subprocess calls, no shell, no command built from untrusted text
  (FR-23); API paths only from the allowlist with validated ids (FR-21).
- **Encryption needs**: transport is the CLI's HTTPS.
- **Rate limiting**: bounded retries with backoff (FR-18); fingerprint lookup uses one paginated
  listing per batch.
- **Infrastructure**: none; no service, daemon, or stored credential.

---

## Acceptance Criteria

1. [ ] With remotes `origin = git@github.com:me/fork.git` and `upstream =
       https://github.com/org/proj.git`, `detect` returns issue repository `org/proj` and push
       repository `me/fork`; `issue ref 12` returns `org/proj#12`; with only `origin`, it returns
       `#12`.
2. [ ] With `origin = https://dev.azure.com/acme/Shop/_git/web`, every command exits 3 with
       `error.code = "unsupported-host"` and the warning naming 4.1.0; with a GitLab remote, exit 3
       and `no-provider`.
3. [ ] With no `gh` on `PATH`, `detect` exits 0 with `signedIn: false` and a `cli-missing` warning,
       and `issue create` exits 3; with a fake `gh` reporting "not logged in", the same with
       `not-authenticated`.
4. [ ] Every command's stdout parses as one JSON object with exactly the keys `ok`, `provider`,
       `result`, `error`, `warnings`.
5. [ ] The fingerprint of kind `bug`, title `"Parser  drops trailing-comments!"`, path
       `src/p.ts` equals the fingerprint of `bug`, `"parser drops trailing comments"`, `src/p.ts`,
       and differs when kind, path, or a title word changes; the body ends with
       `<!-- codeops:fp=v1:` + 16 hex + ` -->`.
6. [ ] `issue create` with a fingerprint already present on a closed issue returns
       `created: false` with that issue's number and `stateReason`, and the fake `gh` records no
       create call; with no match, exactly one create call carrying `--body-file`.
7. [ ] A fake `gh` that sleeps past 60 s on a create returns exit 4 and `timeout-unknown`; on a
       list, `cli-error`.
8. [ ] A fake `gh` returning HTTP 429 twice then success produces one result after two retries; a
       third 429 returns `rate-limited`.
9. [ ] Scrubbing `token=abc123def456ghi789jkl012mno345pq and ghp_` + 36 alphanumerics +
       ` and /home/alice/repo/src/a.ts` yields `[REDACTED:credential]`, `[REDACTED:github-token]`,
       and `src/a.ts`, sets `scrubbed: true`, and lists types and locations without the values; a
       40-hex SHA, `#42`, and the fingerprint line are unchanged.
10. [ ] A remote `https://alice:s3cret@github.com/org/proj.git` never appears with `s3cret` in any
        output, including a passed-through `gh` error.
11. [ ] `issue list` on 450 fake issues returns 200 with `truncated: true` and bodies of at most 500
        characters; `pipeline logs --failed` on a 5,000-line log returns 200 lines per failed job and
        writes the full log under the temp directory.
12. [ ] Branch rules returning 403 yield `required: "unknown"`, a warning naming the reason, and every
        triggered run in the watched set; an empty rules list yields all triggered runs as required
        without that warning.
13. [ ] An issue authored by a `CONTRIBUTOR` and every comment are returned with `external: true`;
        an `OWNER`-authored issue with `external: false`.
14. [ ] No subprocess call in the script uses `shell=True`; a payload title containing `$(rm -rf ~)`
        reaches the fake `gh` as one literal argument value.
15. [ ] `doctor --format table` lists every FR-7 check with pass, warn, or fail.
16. [ ] Security requirements verified (scrubbing, credential stripping, allowlist, argv-only calls,
        input bounds).
