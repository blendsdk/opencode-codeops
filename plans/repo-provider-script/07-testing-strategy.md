# Testing Strategy: Repo Provider Script

> **Document**: 07-testing-strategy.md
> **Parent**: [Index](00-index.md)

## Testing Overview

### Coverage Goals

| Code type | Target |
| --------- | ------ |
| `scripts/codeops_repo.py` (all commands and branches) | Every RD-07 FR and every auto-design row exercised through the CLI |
| Content safety | Every scrub type, credential, log gate, cap, and RD-07-used allowlist path has an ST case |
| Portability | Python 3.8 syntax/API guard; a recorded `gh` 2.103.0 release smoke |

- Tests spawn `python3` against a temp repository with fake `gh` and `git` executables first on
  `PATH`; the fakes record argument lists and return canned JSON/exit codes/stderr. No test contacts
  GitHub.
- Content tests read `README.md` for the provider note; no checked-in fixtures are added.
- The full gate is `npm run verify`; the task gate is the `scripts.tooling` group with the phase
  spec file. The RD-06 file-size spec is red in this worktree (`scripts/codeops_file_size.py` is
  absent); before each gate record its exact failing-test set and require every gate failure to be in
  that set. The plan's own tests must be green; the exclusion expires when RD-06 lands.
  **Recorded 2026-12-01 19:10**: all 37 cases in `scripts/codeops_file_size.spec.test.mjs`;
  `npm run verify` = 1251 tests, 1214 pass, 37 fail, every failure inside that file.

## Test Slices & Groups

| Slice | Tier | Test Files | Sources | Depends On | Gate |
| ----- | ---- | ---------- | ------- | ---------- | ---- |
| scripts.tooling | task | `scripts/codeops_repo.spec.test.mjs`, `scripts/codeops_repo.impl.test.mjs` (glob `scripts/**/*.test.mjs`) | `scripts/**`, `install.sh` | — | task |
| full | release | `npm run verify` | all | — | phase / plan |

Acceptance: `na` in the map (the full gate is the release check), plus the manual live smoke on the
private sandbox as a release checklist item, not a plan gate.

**Gate command:** `npm run verify`. **Task command:** `node bin/codeops-test.mjs run --gate task
--baseline <phase-baseline-tree> --include scripts/codeops_repo.spec.test.mjs`.

## 🚨 Specification Test Cases (MANDATORY — NON-NEGOTIABLE)

> Derived exclusively from RD-07, the plan's `00-ambiguity-register.md`, and the `03` documents.
> **Immutable oracle:** if the implementation does not match a case, the implementation is wrong.
> Traceability comments quote the behavior in plain language, never an RD/AR/ST id.

All cases run `python3 scripts/codeops_repo.py … --root <repo>` in a fresh temp git repository with a
fake `gh`/`git` first on `PATH`; "today" and paths are deterministic.

### CLI, provider, detect, doctor

| # | Input / Scenario | Expected Output / Behavior | Source |
|---|------------------|----------------------------|--------|
| ST-1 | `origin = git@github.com:me/fork.git`, `upstream = https://github.com/org/proj.git`; `detect`; `issue ref 12` | issue repo `org/proj`, push `me/fork`; ref `org/proj#12`; with only `origin`, ref `#12` | RD-07 AC-1 |
| ST-2 | `origin = https://dev.azure.com/acme/Shop/_git/web`; provider-requiring commands; `detect`/`doctor`; a GitLab remote | provider-requiring commands exit 3 with `unsupported-host` + the 4.1.0 warning; `detect`/`doctor` exit 0 with `provider: "azure"` and the warning; on GitLab, provider-requiring commands exit 3 `no-provider` and `detect`/`doctor` exit 0 with `provider: null` | RD-07 AC-2/FR-5, AR #9; PF-001 |
| ST-3 | no `gh` on `PATH`; `detect`; `issue create`; a fake `gh` reporting "not logged in" | `detect` exit 0, `signedIn: false`, `cli-missing`, `visibility: null`, `cli: null`; create exit 3; not-authenticated | RD-07 AC-3; PF-016 |
| ST-4 | Every non-usage command's stdout; a usage error | one JSON object with exactly `ok`, `provider`, `result`, `error`, `warnings`; a usage error exits 2 with argparse's stderr and no JSON object | RD-07 AC-4; PF-025 |
| ST-5 | `repo.host = ghe.acme.test`, `repo.provider = github`; a GHE remote; a `provider`/host mismatch; a missing `remote` | every call uses `HOST/OWNER/REPO` and `--hostname`; mismatch/missing remote → `invalid-input` | RD-07 FR-4; AR #10 |
| ST-6 | `repo.enabled: false`; a missing `repo` section; `issue create --capture`; `issue get`; `pipeline status`; `detect`/`doctor` | capture exits 3 in both disabled cases; explicit get/detect/doctor run; pipeline exits 3; no `--capture` issue create runs | AR #9; PF-014 |
| ST-7 | `doctor` with a valid config, a missing `gh`, a missing `repo` section, a missing `codeops/codeops.json`, and an invalid config | exit 0; ordered `checks`; `cli-missing` warn; `repo` extension warn; `config-missing` warn; schema fail row only for a non-`repo` key | RD-07 FR-7, AC-3; AR #11; PF-013 |
| ST-8 | `doctor --format table` | stdout is the JSON envelope; `result.checks` in the published order/names; `result.table` has `Check \| Status \| Detail` | RD-07 AC-4/AC-15; AR #8; PF-017 |
| ST-9 | `detect` with public/private/internal issue repos and a private fork of a public upstream | `visibility` is the issue repository's; push repo is the branch push remote | RD-07 FR-6; AR #16 |
| ST-10 | `--root` before and after the subcommand; outside a repo; a payload with an unknown field | both roots work; outside → `invalid-input`; unknown field → `invalid-input` | RD-07 FR-1; 03-01 |

### Issues, fingerprints, labels, advisory

| # | Input / Scenario | Expected Output / Behavior | Source |
|---|------------------|----------------------------|--------|
| ST-11 | `issue list` with issues and pull requests; `author_association` `OWNER`/`CONTRIBUTOR`/`MEMBER` | PRs filtered; `external` false for owner/member, true for contributor; comments always external | RD-07 FR-13/FR-14, AC-13; AR #13 |
| ST-12 | 450 issues; one 5,000-character body; `issue list`; `--full` | 200 items, `truncated: true`, bodies ≤ 500; `--page` pages; `--full` returns 1,000/2,000 | RD-07 FR-16, AC-11; AR #31; PF-018 |
| ST-13 | Fingerprint of `bug`, `"Parser  drops trailing-comments!"`, `src/p.ts` vs `bug`, `"parser drops trailing comments"`, `src/p.ts`; a changed kind/path/word | equal for the normalized pair; different for each change; body ends with `<!-- codeops:fp=v1:` + 16 hex + ` -->` | RD-07 FR-12, AC-5 |
| ST-14 | `issue create` with a fingerprint on a closed issue; no match; a timed-out create then a retry; the same on a fork whose provenance label was dropped | `created: false` + match, no create call; one create with `--body-file`; retry returns `created: false` via the label-agnostic union | RD-07 FR-9, AC-6; AR #21; PF-003 |
| ST-15 | A 750-character body whose last line is the fingerprint; `issue find --payload` | the full-body scan finds it; the `issue list` display is 500 and `truncated`; `issue get` returns the full body | RD-07 FR-13/FR-16; AR #14; PF-019 |
| ST-16 | Fork upstream read-only; create returns the issue without the provenance label; a later `issue find` and a create retry | `labelsDropped` per label, warning, `labelsApplied: false`; the full-body marker fallback and the label-agnostic union find it | RD-07 FR-9/FR-13; AR #21; PF-003 |
| ST-17 | `issue close 7 --reason duplicate` with `--duplicate-of 3`; without a target; a duplicate-of #7; a retry after the close landed but the comment did not; a marker stored in a comment | pass `--duplicate-of`; write `Duplicate of #3`; missing/self → `invalid-input`; the retry posts the missing comment; FR-13 follows a body or comment marker one hop and stops a self/repeat with a warning | RD-07 FR-8/FR-13; AR #17 |
| ST-18 | `issue update` with a title, body, labels; a full body replacement; a title-only change | title create-only; body/labels update; exactly one fingerprint line; title change → `invalid-input` | RD-07 FR-8; AR #25; PF-018 |
| ST-19 | `issue comment` timed out (exit 4) then retried; an issue with 150 comments and the marker last; close already closed; reopen already open; pin already pinned | no duplicate comment (marker/exact-body, including beyond the first comment page); close/reopen/pin `changed: false`; the pin path uses `gh issue pin` and treats "already pinned" as a no-op; no second mutation | RD-07 FR-3/FR-9; AR #32; PF-012 |
| ST-20 | `issue search --title "parser"` over open and closed issues; a title containing an email/path | items include both states; local matching on the scrubbed/normalized title; cap/truncated; no search API call | RD-07 FR-8; AR #24; PF-015 |
| ST-21 | `issue find --title` on argv; `issue find --payload` | argv rejected; payload form works; no title on argv | RD-07 FR-8; AR #26 |
| ST-22 | `label list` with 45 labels; `advisory draft` with a valid payload (`medium`, `package`/`patched_versions`), a publication field, a 403 on the POST and on the draft listing, a 404, a same-payload retry, and a corrected-severity retry | all 45 labels; draft POST only with the API field names; publication field → `invalid-input`; 403 → `permission-denied` + `SECURITY.md`; 404 → `not-found`; the same-payload retry returns `existing: true` with `ghsaId`; the corrected-severity retry creates a new draft | RD-07 FR-11/FR-22; AR #22, #23; PF-005 |
| ST-41 | `issue link --parent 10 --child 12`; an already-linked child; a non-numeric child | `gh issue edit 10 --add-sub-issue 12`; `changed: true`; already linked → `changed: false`; non-numeric → `invalid-input` | RD-07 FR-8; 03-02; PF-012 |
| ST-42 | `label create --name codeops --color ff0000 --payload <file with description "deploy token=…">`; an existing label | the payload description is scrubbed; created; existing → warning + `created: false` | RD-07 FR-11; AR #21; PF-012 |
| ST-43 | `issue reopen` on a closed issue and an already-open issue; a timed-out reopen retry | `changed: true` / `changed: false`; the retry reconciles from the state | RD-07 FR-8; AR #32; PF-012 |
| ST-44 | `issue close --reason completed`, `not-planned`, and `duplicate` | `gh` receives `completed`, `not planned`, and `duplicate`; duplicate requires `--duplicate-of`; the close comment is scrubbed | RD-07 FR-8; 03-02; PF-012 |

### Pipelines, required checks, caps

| # | Input / Scenario | Expected Output / Behavior | Source |
|---|------------------|----------------------------|--------|
| ST-23 | Fake runs with `timed_out`, `action_required`, `skipped`, `neutral`, `stale`, `queued` | statuses map to failure/failure/success+warning/success+warning/`none`+warning/queued | RD-07 FR-10; AR #19; PF-021 |
| ST-24 | Branch rules returning 403; empty rules; a required context that never triggers; one absent required plus one success | `required: "unknown"` + warning + all triggered runs; empty rules all required (`required: "all"`); absent required `none` + warning; the aggregate stays `none`, never green | RD-07 FR-15, AC-12; AR #20; PF-021 |
| ST-25 | A PR for the commit; the base branch rules; the head branch rules; a PR from a third repository | required set is the base branch's; `base.repo` is pinned to the issue repository; a third repo is rejected | RD-07 FR-15; AR #20; PF-004 |
| ST-26 | `pipeline watch --timeout 1` with a run still running; `--timeout` default; the hidden test clock | exit 0, `ok: true`, `state: "timed-out"`, partial statuses; the case completes sub-second via the clock seam; production stays minutes | RD-07 FR-10; AR #18; PF-011 |
| ST-27 | 50 failed jobs with 5,000 lines each; a 10 MB single line; `pipeline logs --failed`; a zip archive | 20 jobs, 200 lines/job, 2,000 lines/1 MB total, `truncated`; the full-log file capped at 5 MB, mode 0600, zip entries concatenated with headers; `fullLogPath` | RD-07 FR-16, AC-11; AR #31; PF-022 |
| ST-28 | `issue get` on an issue with 150 comments; `--full` | 100 comments + truncated; `--full` returns 1,000 | RD-07 FR-16; AR #31; PF-018 |
| ST-29 | `pipeline list` with 300 runs | 200 runs + truncated | RD-07 FR-16; AR #31 |
| ST-30 | A `gh` read that sleeps past the configured timeout; a mutation that sleeps past it; the hidden test clock | read `cli-error`/exit 1; mutation `timeout-unknown`/exit 4; production defaults stay 60/10/30 | RD-07 AC-7; AR #28; PF-010 |

### Content safety, rate limits, portability, docs

| # | Input / Scenario | Expected Output / Behavior | Source |
|---|------------------|----------------------------|--------|
| ST-31 | A 429 twice then success; a third 429; a 403 rate-limit header; a 403 permission; a 403 SAML | two retries then success; third `rate-limited`; rate-limit 403 retried; permission/SAML `permission-denied`; no retry | RD-07 FR-18, AC-8; AR #30 |
| ST-32 | Scrub `token=…`, `ghp_`+36, `AKIA…`, `ASIA…`, `xoxb-…`, a private key, a JWT, `/home/alice/repo/src/a.ts` | each `[REDACTED:<type>]` with the published `github-token`/`aws-key`/`slack-token`/`private-key`/`jwt`/`credential` types; the path `src/a.ts` with `action: "rewritten"`; `scrubbed: true`; types/actions/locations, never values | RD-07 FR-19/FR-20, AC-9/AC-10; AR #15; PF-015 |
| ST-33 | A 40-hex SHA, `#42`, the fingerprint line, a 64-hex digest, a UUID, a URL, a base64 fixture; a 32-char random token at the entropy boundary | not redacted; the random token redacted; no false positive; the fingerprint uses the scrubbed/normalized title/path and a retry after redaction matches | RD-07 FR-19; AR #31; PF-015 |
| ST-34 | A remote URL with a token; a passed-through `gh` error containing the URL | no token in any output | RD-07 AC-10; 03-03 |
| ST-35 | A 5,000-line log containing a token; a clean log; a log that cannot be made safe | the token is redacted before the file is written; `secretTypes` lists it; a rotate warning; the clean log is 0600; an unsafe log returns `cli-error` and writes no file; the caller deletes the file at cleanup | RD-07 FR-19; `_shared/workspace-hygiene.md`; AR #27; PF-022 |
| ST-36 | A zip log entry named `../../etc/passwd`; an ANSI/Cc/Cf excerpt | the entry is rejected; the excerpt is stripped | RD-07 FR-10; AR #27 |
| ST-37 | Static scan of `scripts/codeops_repo.py`; a payload title `$(rm -rf ~)` | no `shell=True`/`os.system`/`os.popen`; every subprocess is an argv list; the title reaches `gh` as one literal argument | RD-07 AC-14/FR-23 |
| ST-38 | An unknown allowlist path/method; a non-numeric id; an owner/repo override attempt | `invalid-input`; owner/repo only from detection | RD-07 FR-21; AR #20 |
| ST-39 | `python3 -c "ast.parse(source, feature_version=(3,8))"`; a scan for `removeprefix`, `removesuffix`, `is_relative_to`, `zoneinfo`, `graphlib`, `functools.cache`, `math.lcm`, `ast.unparse`, `random.randbytes`, match statements | parses; no 3.9+ API; the spec fails on any hit | RD-07 FR-1; AR #29; PF-020 |
| ST-40 | `README.md` | mentions `codeops_repo.py` and that `gh` is required for repository integration, not only `github-issues` | plan-local AC (AR #33) |

## Test Categories

### Specification Tests
`scripts/codeops_repo.spec.test.mjs` — ST-1 … ST-44. The fake `gh`/`git` harness records argv and
returns canned JSON; each case asserts only the observable envelope, exit status, and filesystem
effects.

### Implementation Tests
`scripts/codeops_repo.impl.test.mjs` — the fake CLI argument tree, provider/repository permutations,
the schema validator's closed subset (including the `repo` strip), the entropy boundary, the
clock/sleeper/watch seam, the log archive traversal and concatenation, the unsafe-content refusal,
the advisory API mapping, the create-lookup union, the marker reconciliation, a 3.8 syntax/API guard,
and an atomic/temp-file cleanup check.

### Integration Tests
The test map selects `scripts/**/*.test.mjs`; `node bin/codeops-test.mjs check --strict` passes; the
`README` content case runs in `scripts.tooling` because it reads a tracked file (the `README` is not
in a content group; the case is a spec file under `scripts/`).

### End-to-End Tests

| Scenario | Steps | Expected Result |
| -------- | ----- | --------------- |
| Mocked full flow | `detect` → `doctor` → `issue create` → `issue find` (retry) → `issue comment` → `pipeline status` → `scrub` | one create, idempotent find, no duplicate comment, required set, redacted draft |
| Manual live smoke (release checklist, not the plan gate) | On the private `blendsdk/codeops-sandbox`: `detect`, `doctor`, `issue create`, `issue find`, `issue comment`, `pipeline status`, `scrub` | the recorded `gh` version (2.103.0); the commands succeed; the release notes carry the result |

## Test Data

- Fake `gh`/`git` executables are generated per test in a temp directory; no checked-in fixtures.
- Canned JSON covers issues/comments/runs/jobs/rules/check-runs/statuses/advisories, PRs,
  `branches-where-head`, repository metadata/permissions, labels, `SECURITY.md` contents, and draft
  advisories with the shapes the script parses; the fakes copy the real error-message shapes for the
  exit-code tests. A zip fixture carries multiple log entries for the traversal/concatenation case.
- The hidden `--test-clock` seam plus a clamped `CODEOPS_REPO_TEST_TIMEOUT` lets AC-7/AC-8 and ST-26
  finish inside the 90 s `scripts.tooling` budget; production defaults stay 60/10/30.

## Verification Checklist
- [ ] All ST cases defined with concrete input → output pairs
- [ ] Every ST case traces to an RD-07 FR/AC, the plan's `00-AR`, or a `03` section
- [ ] Specification tests written before implementation; behavioral cases fail red, then pass
- [ ] Implementation tests cover the fake CLI, schema validator, entropy, clock/watch seam, archive
      traversal/concatenation, refusal, advisory mapping, and create-lookup union
- [ ] The Python 3.8 guard and the README content case pass
- [ ] No test contacts GitHub; the manual live smoke is a release checklist item
- [ ] The RD-06 failing set is recorded before each gate and every gate failure is in it
- [ ] The full gate `npm run verify` is green at plan completion once RD-06 lands (the recorded
      RD-06 failing set is the parallel baseline until then)
