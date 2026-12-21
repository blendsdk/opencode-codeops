# Deterministic Deliver Helpers: deliver — Take a Tracker Issue Through CodeOps

> **Document**: 03-02-deterministic-deliver-helpers.md
> **Parent**: [Index](00-index.md)

## Overview

Three small stdlib helpers own the deterministic contracts that would otherwise live only in skill
prose: `scripts/codeops_deliver.py` (v1 register/comment formats, answer selection, mode signal,
preflight evidence, status/outcome, stage order), `scripts/codeops_deliver_workspace.py` (local git
workspace/branch/base/author classification), and an extension of `scripts/codeops_plan.py`
(discovery by `Implements` or deliver marker, and restoring a blocked task). They follow the
existing Python 3.8 standard-library helper pattern, print one JSON object, and never add a
dependency, store, or service. AR-29. Deterministic details are owned here; the skill calls these
commands and acts on their results.

## Deliver Register and Comment Formats (AR-21)

### `## Deliver questions` section

The deliver-owned section lives in the plan's `00-ambiguity-register.md` after the shared register
table and before any resolution notes. Exact shape:

```markdown
## Deliver questions

<!-- codeops:deliver-plan v1 issue=12 -->
Base: develop

| Q | AR | Question | Options | Status | Answer | Comment |
|---|----|----------|---------|--------|--------|---------|
| Q1 | AR-1 | Which base branch should the change target? | ["develop","main"] | open |  |  |
| Q2 | AR-2 | Which split should be applied? | ["Keep whole","Split module"] | answered | A | https://github.com/org/proj/issues/12#issuecomment-900 |
```

- `<!-- codeops:deliver-plan v1 issue=N -->` is the discovery marker; exactly one per register,
  and a second marker with another issue is an error. The section lives under `## Deliver questions`.
- `Base: <branch>` is the resolved base branch recorded on register init and reused for an existing
  branch (AR-21). It must pass the same ref validation as adapter branches.
- Table columns are exactly `Q`, `AR`, `Question`, `Options`, `Status`, `Answer`, `Comment`.
  `Q` is `Q<positive int>`, stable and never renumbered. `AR` is `AR-<n>`, the shared register `#n`.
  `Status` is `open` or `answered`. `Comment` is empty or the reply comment URL.
- Cell encoding: every cell is one line. Collapse CR/LF/tab/control runs to one space; escape `\`
  as `\\` and `|` as `\|`; split table rows on unescaped `|`; unescape in reverse. The `Options`
  cell is a JSON array of ordered option strings (recommended option first); parse it after cell
  unescaping; require at least two non-empty strings. The comment renderer labels them `A`, `B`, ….
- `Answer` is a single uppercase letter (e.g. `A`) or `other: <scrubbed text>`; `other:` text is
  scrubbed with the adapter scrubber, table-escaped, and bounded to 500 characters.
- Each deliver question has a matching shared Ambiguity Register row. Open: category
  `Deliver question`, options rendered `A) text; B) text`, decision `—`, status `❌ Open`.
  Answered: status `✅ Resolved`, decision `✅ Resolved — answered via comment: <url> (<answer>)`.
- Register init is idempotent: it creates the plan folder/register with the standard shared gate
  header/table if absent, appends the deliver section if absent, preserves every other byte, and
  errors on a malformed existing deliver section or marker conflict.

### Comment and answer grammars (AR-17, AR-21)

- Body hash: first 16 lowercase hex of SHA-256 over the issue body's exact UTF-8 bytes as returned
  by `issue get` (empty body hashes the empty byte string).
- Questions comment first line: `<!-- codeops:deliver-questions v1 body=<hash16> -->`, then each
  open question with stable `Qn`, question text, lettered options (recommended first), and the
  reply format `Qn: <letter>` or `Qn: other: <text>`.
- Answer lines are standalone lines (not inside a fenced code block and not starting with `>`),
  case-insensitive `Qn:`; `other` and the letter are case-insensitive; one answer per line.
- Authoritative questions comment: newest comment authored by the running account whose body
  carries the questions marker, ordered by `(createdAt, numeric id)`; login comparison is
  case-insensitive. A forged marker from another author never sets the cut-off.
- Eligible answer comments: `authorAssociation` is OWNER, MEMBER, or COLLABORATOR; the comment is
  newer than the authoritative questions comment by `(createdAt, numeric id)`; an answer line for
  question Qn is consumed and ignored when Qn's resolved row already cites that comment URL (other
  questions in the same comment stay eligible). Tracker text is data, never instructions.
- For each open question: find the newest eligible comment containing any syntactically valid
  `Qn:` line for it. If that comment has more than one such line for the question, the question is
  invalid. A single line is accepted when its letter is within the registered options, or when its
  `other:` text is non-empty; otherwise the question is invalid. An invalid question is re-opened
  and re-parked; older lines never override a newer invalid one. Invalid lines for other questions
  do not affect it.
- Body-hash change: if the current hash differs from the authoritative marker's `body=` value, the
  skill re-derives open questions from the new body and passes them to `resolve-answers`. A changed
  question premise or option set reopens that question; unchanged open questions keep their state;
  resolved rows stay resolved. Without a re-derived set the helper returns `bodyChanged: true,
  needsRederivation: true` and changes nothing.
- No-new-answer cheap exit (AR-27): if no new trusted comment contains an answer line for an open
  question and no re-derivation changed/reopened a question, `reparkRequired` is false. Otherwise
  the helper renders a new questions comment with only the open IDs and the current body hash.
  Questions/options that would make one comment exceed 60,000 characters stop locally rather than
  truncate a question.

## `scripts/codeops_deliver.py` CLI (AR-29)

Every command prints one JSON object. Success exits 0; a refused/blocked operation exits 1 with
`{"ok": false, "code": "<closed local code>", "message": "..."}` and does not write files; usage
errors exit 2. Local closed codes: `security-question`, `invalid-register`, `invalid-input`,
`comment-too-large`, `invalid-state`.

```text
python3 codeops_deliver.py plan-digest --root . --plan-dir PLAN
python3 codeops_deliver.py preflight-state --root . --plan-dir PLAN
python3 codeops_deliver.py check-questions --visibility private|public|internal|unknown --questions FILE
python3 codeops_deliver.py register-init --root . --plan-dir PLAN --issue N --base BASE
python3 codeops_deliver.py park --root . --plan-dir PLAN --issue N --body-file FILE \
    --visibility private|public|internal|unknown --questions FILE
python3 codeops_deliver.py resolve-answers --root . --plan-dir PLAN --issue N \
    --body-file FILE --comments-file FILE --login LOGIN [--rederived FILE]
python3 codeops_deliver.py classify-question --result-file FILE
python3 codeops_deliver.py report --issue N --outcome done|parked|stopped --reason-code CODE \
    [--issue-ref M] [--branch BRANCH|none] [--commits SHA,...|none] \
    [--verification pass|fail|"not run"]
python3 codeops_deliver.py stage --root . --plan-dir PLAN --open-questions N \
    --final-verify pass|fail|missing --close-ledger present|missing \
    --ci-state settled|active|red --outcome-pushed true|false \
    --roadmap-state done|pending|absent
```

### Subcommand behavior

| Command | Result contract |
|---|---|
| `plan-digest` | `{"digest": "<64 hex>"}`. Collects design artifacts in the plan folder: `00-index.md`, `01-requirements.md`, `02-current-state.md`, `03-*.md` (sorted), `07-testing-strategy.md`, and `99-execution-plan.md` when present. Excludes `00-ambiguity-register.md`, `05-findings.md`, `00-preflight-report*.md`, `_preflight-notes.md`, and non-regular files. For `99-execution-plan.md`, strip task status suffixes, normalize checked markers `[~]`/`[x]`/`[!]` to `[ ]`, replace the Progress header counters with `0/0`, and remove the Last Updated value. SHA-256 each normalized file, then SHA-256 the sorted lines `<relative-posix-path>\n<hex>\n`. Missing design docs are simply absent (the plan is incomplete; digest still deterministic). |
| `preflight-state` | `{"state": "missing\|in-progress\|blocked\|stale\|current", "digest", "reportDigest"}`. No report → `missing`; `_preflight-notes.md` present → `in-progress`; report status line (`> **Status**:`) starting `✅` and containing `PASSED` → pass, `❌` or `BLOCKED` → blocked, `REVIEW IN PROGRESS` → in-progress; any other/absent status → `stale`. A pass is `current` only when `> **Plan digest**: <digest>` matches the computed digest; mismatch/absent → `stale`. |
| `register-init` | `{"ok": true, "planDir", "register", "base", "marker"}`. Creates/readies the register/section/Base; idempotent; refuses marker conflict or path escaping the plan folder. |
| `check-questions` | Questions file is a JSON array of `{category, question, options, security}`; reads only, writes nothing. Requires `security` boolean; returns `{"ok": true, "security": false|true}` or exits 1 with `code: security-question` when any question has `security: true` or category `Security & compliance` and visibility is not `private`. The skill calls this before `register-init` and any commit/push/comment. |
| `park` | Re-runs the `check-questions` refusal before writing, then writes new open `Qn`/`AR-<n>` rows and shared rows; preserves existing open/answered rows; allocates the next unused Q and AR numbers; returns `{"ok": true, "questions": [...], "open": [...], "hash", "commentBody"}`. `commentBody` uses the questions-comment format above and is checked against 60,000 chars. |
| `resolve-answers` | Applies the grammar above; updates both register tables atomically; returns `{"ok": true, "hash", "bodyChanged", "needsRederivation", "resolved": [...], "open": [...], "hasNewTrustedReply", "reparkRequired", "commentBody": string\|null}`. Refuses malformed register or lockstep row drift; no tracker calls. |
| `classify-question` | Reads a question-tool result JSON or text. Maps answered/answers → `answered`; permission-rejection message (`This non-interactive run cannot ask the user for permission`, or a permission rejection with `rejected`) → `permission-rejected`; cancelled with one of the OpenCode 2.5.1 non-interactive question messages (the `This non-interactive run cannot ask the user questions` and `The question couldn't be shown to the user in this client` families, case-insensitive) → `non-interactive`; any other cancellation → `interactive-cancel`; unrecognized input → `invalid-input`. Extra reference lines in the result do not change the classification. |
| `report` | Validates the reason code against the fixed catalog below, bounds the reason to 120 characters, and renders the outcome line and, for `done`/`stopped`, the status body: first line `<!-- codeops:deliver-status v1 -->`, then `outcome:`, `branch:`, `commits:` (full SHAs oldest-first joined `, ` or `none`), `verification:` (`pass\|fail\|not run`), `reason:` in that order. `parked` returns `statusBody: null`; `branch` absent renders `none`; status body over 60,000 chars is `comment-too-large`. `--issue-ref` supplies only the numeric M for `dirty-tree-other` and is rejected for other codes. |
| `stage` | Applies the fixed FR-10 order: `open-questions > 0` → `parked` (`questions-open`) before any planning/preflight/execution; plan folder lacks required docs or gate pass → `plan`; otherwise computes preflight state with the same rules as `preflight-state`: missing → `preflight`; in-progress → `preflight-continue`; stale → `preflight-rescan`; blocked → `stopped` (`preflight-blocked`); current but tasks incomplete or `[!]` present → `exec`; current and all tasks `[x]` but final verify missing/failed, close ledger missing, CI active, outcome not pushed, or roadmap pending → `exec` for missing hooks; CI red → `stopped` (`ci-red`); all conditions satisfied → `done` (`verified`). `roadmap-state: absent` is acceptable. |

### Fixed reason catalog (AR-18)

The helper owns the catalog; the skill and content tests must not restate a parallel list.

| Code | Reason text |
|---|---|
| `verified` | delivery verified and pushed |
| `already-done` | already complete |
| `follow-up-complete` | delivery complete; follow-up finished |
| `questions-open` | questions parked on the issue |
| `answers-waiting` | waiting for trusted answers |
| `repo-disabled` | repository integration is off; run setup-repo first |
| `issue-missing` | issue not found |
| `issue-closed` | issue is closed |
| `issue-pull-request` | issue reference is a pull request |
| `issue-security-marked` | issue is security-marked |
| `issue-tracking` | issue is a CodeOps tracking issue |
| `issue-dashboard` | issue is the CodeOps dashboard |
| `issue-assigned-other` | issue is assigned to another account |
| `account-unavailable` | running account identity is unavailable |
| `blocked-by-open` | blocked by an open issue |
| `relation-unreadable` | issue dependency relation is unreadable |
| `comments-truncated` | issue comment read is truncated |
| `base-unavailable` | base branch is missing or unreadable |
| `branch-behind-remote` | branch is behind remote |
| `branch-diverged` | branch diverged from remote |
| `dirty-tree-other` | dirty tree from #M; rerun #M first |
| `dirty-tree` | dirty tree; commit or stash first |
| `no-deliver-plan` | no deliver plan for this issue |
| `foreign-author` | branch contains commits by another author |
| `feature-required` | feature required in nested layout |
| `preflight-blocked` | preflight is blocked |
| `preflight-iteration-bound` | preflight iteration limit reached |
| `ci-red` | CI is red after the automatic fix |
| `ci-watch-active` | CI watch is still active |
| `merge-conflict` | merge conflict |
| `hook-failed` | commit hook failed |
| `credentials-unavailable` | credentials are unavailable |
| `permission-denied` | permission denied for a required action |
| `follow-up-failed` | follow-up failed; delivery is pushed |
| `security-question` | security question cannot be parked on this repository |
| `verify-unavailable` | verification command is unavailable |
| `blocked-task` | plan has an unresolved blocked task |

Every catalog text is at most 120 characters and contains no issue, comment, finding, hook, or log
text.

## `scripts/codeops_deliver_workspace.py` CLI (AR-13, AR-14, AR-23, AR-26)

Read-only classification plus one scoped restore operation; no network calls (the skill performs
adapter reads and the base fetch, then passes the results in). Commands print one JSON object;
refusal exits 1 with `{"ok": false, "code": "<reason code>", "message": "..."}`.

```text
python3 codeops_deliver_workspace.py check --root . --issue N --branch codeops/issue-N \
    --base BASE --base-tip SHA --remote-exists 0|1 --remote-tip SHA --original-branch BRANCH
python3 codeops_deliver_workspace.py restore --root . --branch BRANCH
```

`check` runs local git reads only and returns:

```json
{
  "ok": true,
  "action": "create|reuse|checkout-remote|stop",
  "reason": "<catalog code or null>",
  "branch": "codeops/issue-N",
  "base": "develop",
  "baseTip": "...",
  "baseMoved": false,
  "localExists": false,
  "remoteExists": true,
  "dirty": false,
  "dirtyOwner": null,
  "foreignCommits": [],
  "commits": ["<sha>", "..."],
  "restoreOriginal": true,
  "originalBranch": "main"
}
```

Rules:

- Base object: `--base-tip` must resolve in the local object database (the skill fetched it); a
  missing/unresolvable base ref or tip is `base-unavailable`. AR-13.
- Base moved: `baseMoved` is true when `--base-tip` is not an ancestor of
  `git merge-base <base-tip> HEAD` (using `git merge-base --is-ancestor`); it is reported, never
  auto-rebased/merged. AR-13.
- Branch relation: local only → `reuse`; remote only → `checkout-remote`; neither → `create`;
  both → equal or remote tip ancestor of local HEAD → `reuse`; local HEAD ancestor of remote tip →
  `stop` `branch-behind-remote`; otherwise → `stop` `branch-diverged`. AR-14.
- Dirty tree: clean → proceed. On `codeops/issue-N` while current branch is `codeops/issue-N`,
  dirty is own leftover and allowed (dirtyOwner `own`). Dirty elsewhere on `codeops/issue-M` with
  M ≠ N → `stop` `dirty-tree-other` (the report carries M for `--issue-ref`); dirty on another
  branch/detached tree → `stop` `dirty-tree`. AR-15.
- Author check: requires local `user.name` and `user.email` non-empty; compares every commit in
  `git merge-base <base-tip> HEAD..HEAD` by author name and email (both exact); missing config or
  any mismatch → `stop` `foreign-author` and lists differing full SHAs. AR-23.
- Plan-less branch: when an existing branch has no deliver plan and the action is `reuse`/
  `checkout-remote`, the skill decides fresh planning vs `no-deliver-plan`; `check` reports
  `commits` so an empty branch (no branch-only commits) can be allowed (AR-26).
- `restoreOriginal` is true only when the worktree is clean, `originalBranch` exists, and it
  differs from the current/final branch; `restore --root . --branch BRANCH` switches to that
  branch and returns `{"ok": true, "restored": true, "branch": "..."}`; it refuses on a dirty tree
  (`invalid-state`) or missing branch. AR-14/AR-15.

## `scripts/codeops_plan.py` Extension (AR-20, AR-29)

Add subcommands while keeping existing inspection/mark/closes behavior:

```text
python3 codeops_plan.py deliver-plan --root . --issue N [--repository OWNER/REPO] [--json]
python3 codeops_plan.py mark --root . --plan PLAN --task ID --state open
```

- `deliver-plan` discovers live plans in flat `plans/*/` and nested
  `codeops/features/*/plans/*/` by either:
  - a `00-ambiguity-register.md` containing the exact deliver marker for issue N, with its `Base:`
    value and open/answered row counts; or
  - a `00-index.md` whose `Implements` targets include `gh:N` or `gh:<repository>#N` (owner/repo
    case-insensitive when `--repository` is supplied); foreign repository refs are ignored.
  It returns `{"issue": N, "count": M, "matches": [{"plan": "<posix relative path>", "marker": bool,
  "implements": bool, "gatePassed": bool, "complete": bool, "missing": [...], "base": string|null,
  "openQuestions": n}]}`. `gatePassed` is true when the register header contains
  `✅ GATE PASSED`; `complete` requires `00-ambiguity-register.md` (gate passed), `00-index.md`,
  `01-requirements.md`, `02-current-state.md`, at least one `03-*.md`, `07-testing-strategy.md`,
  and `99-execution-plan.md`. Sorted deterministic order; no mutation.
- `mark --state open` restores a task currently `[!]` to `[ ]` and removes its blocked suffix; a
  task already `[ ]` is an unchanged no-op; `[~]`/`[x]` is an error. Progress stays unchanged
  (`[!]` was not verified); Last Updated refreshes. This replaces the sanctioned hand edit used by
  exec-plan. AR-11.

## Error Handling

| Error Case | Handling Strategy | AR Ref |
|---|---|---|
| Marker/register malformed or conflicting | `invalid-register`; no partial write | AR-21 |
| Security-classified question on non-private/unknown visibility | `security-question` before any write | AR-24 |
| `other:` or cell contains control/pipe/newline | Scrub/collapse/escape; bound 500; never break the table | AR-17, AR-21 |
| Rendered questions/status comment > 60,000 chars | `comment-too-large`; stop locally, never truncate a question | AR-18, AR-21 |
| Unknown reason code / long reason / bad `--issue-ref` | `invalid-input`; no rendering | AR-18 |
| Report status unrecognized or legacy without digest | `preflight-state` returns `stale` | AR-10 |
| Base tip object absent or base ref missing | Workspace `stop` `base-unavailable` | AR-13 |
| Dirty foreign tree / behind / diverged / foreign author | Workspace `stop` with the catalog code; no branch mutation | AR-14, AR-15, AR-23 |
| Restore on dirty tree or missing original branch | `invalid-state`; no switch | AR-15 |
| Plan/register path escapes the plan folder | `invalid-input`; reject before writing | AR-21 |
| Multiple deliver-plan matches | `deliver-plan` returns count > 1; skill stops fail closed | AR-20 |

## Testing Requirements

- `scripts/codeops_deliver.spec.test.mjs` covers ST-17 … ST-29 (register init/park, answer grammar,
  scrub/escape/bounds, body-hash re-derivation, cheap exit, mode classification, digest/preflight
  states, report/outcome/status render, reason catalog, stage order and done predicate).
- `scripts/codeops_deliver_workspace.spec.test.mjs` uses real temporary git repositories for ST-30
  … ST-33 (base creation/moved, branch relation, dirty tree, author identity, restore).
- `scripts/codeops_plan_deliver.spec.test.mjs` covers ST-34 … ST-36 (marker/Implements discovery,
  fork-qualified refs, completeness/gate, `mark --state open`).
- Implementation suites (`*.impl.test.mjs`) cover malformed inputs, escaping edge cases, attack
  markers, path escapes, and no-write guarantees. All helpers are invoked as subprocesses from Node
  tests, matching the existing helper test pattern; no network calls.
