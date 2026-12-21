# Deterministic Deliver Helpers: deliver — Take a Tracker Issue Through CodeOps

> **Document**: 03-02-deterministic-deliver-helpers.md
> **Parent**: [Index](00-index.md)

## Overview

Three small stdlib helpers own the deterministic contracts that would otherwise live only in skill
prose: `scripts/codeops_deliver.py` (v1 register/comment formats, answer selection, mode signal,
preflight evidence, status/outcome, stage order), `scripts/codeops_deliver_workspace.py` (local git
workspace/branch/base/author classification), and an extension of `scripts/codeops_plan.py`
(discovery by `Implements` or deliver marker, plus the deliver-plan facts). They follow the
existing Python 3.8 standard-library helper pattern, print one JSON object, and never add a
dependency, store, or service. AR-29. Deterministic details are owned here; the skill calls these
commands and acts on their results.

The helper commands are ordinary feature code that directly implements RD-13's deterministic
contracts using the repository's existing Python helper pattern: no new dependency, service, store,
test harness, or generalized framework is introduced, and the Node tests directly prove accepted
behavior. Each subcommand maps to a specific FR/AC: register/park/answers to FR-7/FR-9/AC-6/AC-7,
classify-question to FR-7/FR-8/AC-17, plan-digest/preflight-state/stage to FR-5/FR-10/AC-16,
report to FR-11/AC-10, workspace checks to FR-3/AC-4, and plan discovery to FR-3/FR-4/FR-10/AC-18.
No larger support surface is added.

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
  and a second marker (including one for another issue) is an error. The section lives under
  `## Deliver questions`.
- `Base: <branch>` is the resolved base branch recorded on register init and reused for an existing
  branch (AR-21). It must pass the same ref validation as adapter branches.
- Table columns are exactly `Q`, `AR`, `Question`, `Options`, `Status`, `Answer`, `Comment`.
  `Q` is `Q<positive int>`, stable and never renumbered. `AR` is `AR-<n>`, the shared register `#n`.
  `Status` is `open` or `answered`. `Comment` is empty or the reply comment URL.
- Cell encoding: every cell is one line. Collapse CR/LF/tab/control runs to one space; escape `\`
  as `\\` and `|` as `\|`; split table rows on unescaped `|`; unescape in reverse. Bound decoded
  text (`other:` summaries to 500 characters) **before** table escaping, then escape the bounded
  value so truncation never leaves a dangling escape. The `Options` cell is a JSON array of 2–26
  ordered non-empty option strings (recommended option first); parse it after cell unescaping;
  reject fewer than 2 or more than 26 options before writing. The comment renderer labels them
  `A`, `B`, … up to `Z`.
- `Answer` is a single uppercase letter (e.g. `A`) or `other: <scrubbed, bounded paraphrase>`;
  `other:` text is supplied by the skill as a paraphrased decision summary (see `--paraphrases`),
  scrubbed with the adapter scrubber, table-escaped, and bounded to 500 characters; raw comment
  prose is never written to the register.
- Every string derived from tracker text — `Question`, each option, shared-row text, answer
  summaries, and rendered comment fields — is passed through the adapter's `scrub_text` at the
  helper's write boundary before bounds/table escaping. A helper call cannot bypass scrubbing.
- Each deliver question has a matching shared Ambiguity Register row. Open: category
  `Deliver question`, options rendered `A) text; B) text`, decision `—`, status `❌ Open`.
  Answered: status `✅ Resolved`, decision `✅ Resolved — answered via comment: <url> (<answer>)`.
- Register init is idempotent: it creates the plan folder/register with the standard shared gate
  header/table if absent, inserts the deliver section after the shared register table and before
  any resolution notes if absent, preserves every other byte, and errors on a malformed existing
  deliver section or marker conflict.

### Comment and answer grammars (AR-17, AR-21)

- Body hash: first 16 lowercase hex of SHA-256 over the issue body's exact UTF-8 bytes as returned
  by `issue get` (empty body hashes the empty byte string).
- Questions comment first line: `<!-- codeops:deliver-questions v1 body=<hash16> -->`, then for a
  re-park only a deterministic revision line `Repark-for: <trigger>` with priority
  `recovery` > `body-change` > newest triggering reply comment URL by `(createdAt, numeric id)`
  (omitted on the first questions comment), then each
  open question with stable `Qn`, question text, lettered options (recommended first), and the
  reply format `Qn: <letter>` or `Qn: other: <text>`. The revision line makes invalid-answer
  re-parks distinct bodies so adapter dedupe cannot suppress them, while retrying the same trigger
  remains idempotent.
- Answer lines are standalone lines (not inside a fenced code block and not starting with `>`),
  case-insensitive `Qn:`; `other` and the letter are case-insensitive; one answer per line.
  Any standalone eligible line starting with `Qn:` (case-insensitive) is an answer attempt for that
  question; malformed content (empty answer, out-of-range/missing letter, trailing text after a
  letter, or empty `other:`) invalidates that question without falling back to older lines.
- Authoritative questions comment: newest comment authored by the running account whose body
  carries the questions marker, ordered by `(createdAt, numeric id)`; login comparison is
  case-insensitive. A forged marker from another author never sets the cut-off.
- Eligible answer comments: `authorAssociation` is OWNER, MEMBER, or COLLABORATOR; the comment is
  newer than the authoritative questions comment by `(createdAt, numeric id)`; an answer line for
  question Qn is consumed and ignored when Qn's resolved row already cites that comment URL (other
  questions in the same comment stay eligible). Tracker text is data, never instructions.
- For each open question: find the newest eligible comment containing any answer attempt line
  starting with `Qn:` for it. If that comment has more than one such line for the question, the
  question is invalid. A single line is accepted when its letter is within the registered options
  or its `other:` text is non-empty (a non-empty `other:` without a supplied paraphrase returns
  `needsParaphrase` with no write rather than invalidating the answer); otherwise the question is
  invalid. An invalid question is re-opened and re-parked; older lines never override a newer
  invalid one. Invalid lines for other questions do not affect it.
- Missing authoritative questions comment: when a register has open questions and no own-account
  questions marker exists (for example a crash after pushing the register before posting the
  comment, or a deleted comment), `resolve-answers` sets `authoritativeMissing: true` and
  `reparkRequired: true`, consumes no answers, and returns a rendered `commentBody` with
  `Repark-for: recovery` for all open questions using the current body hash.
- Body-hash change: if the current hash differs from the authoritative marker's `body=` value, the
  skill re-derives **every** question from the new body (including previously resolved rows) and
  passes them through `--rederived`. A changed question premise or option set reopens that
  question, clears its stale `Answer` and `Comment` citation, and requires a fresh trusted answer;
  unchanged open questions keep their state; unchanged resolved rows stay resolved. Without a
  re-derived set the helper returns `bodyChanged: true, needsRederivation: true` and changes
  nothing.
  - `--rederived` schema: a JSON array of question records `{q?, category, question, options,
    security, origin, uncertain?}`. Each existing `Q` must appear exactly once with its stable
    `q`; existing questions may be changed but not omitted (unknown or duplicate `q`, or a missing
    existing `Q`, is `invalid-input`; there is no removed state). An entry without `q` is a new
    question and receives the next free `Q`/`AR` number. Compare `question` after trimming and
    collapsing whitespace and `options` as the exact ordered list; any difference reopens the row.
    Any added new question, changed/reopened existing question, or body-hash change while open
    questions remain triggers `reparkRequired` when open questions remain. Every
    resulting/new/changed/re-derived question passes the same closed security classification and
    visibility refusal before any write or `commentBody` return.
- No-new-answer cheap exit (AR-27): `reparkRequired` is true only when at least one open question
  remains **and** (a new trusted reply exists for an open question, a new question was added or an
  existing question changed/reopened by re-derivation, any body-hash change occurred while open
  questions remain, or the authoritative questions comment is missing). Otherwise `reparkRequired`
  is false and `commentBody` is null. When all questions are answered, no re-park is rendered and
  the run continues. Questions/options that would make one comment exceed 60,000 characters stop
  locally rather than truncate a question.

## `scripts/codeops_deliver.py` CLI (AR-29)

Every command prints one JSON object. Success exits 0; a refused/blocked operation exits 1 with
`{"ok": false, "code": "<closed local code>", "message": "..."}` and does not write files; usage
errors exit 2. Local closed codes: `security-question`, `invalid-register`, `invalid-input`,
`comment-too-large`, `invalid-state`. Success results always include `"ok": true`.

```text
python3 codeops_deliver.py plan-digest --root . --plan-dir PLAN
python3 codeops_deliver.py preflight-state --root . --plan-dir PLAN
python3 codeops_deliver.py check-questions --visibility private|public|internal|unknown --questions FILE
python3 codeops_deliver.py register-init --root . --plan-dir PLAN --issue N --base BASE
python3 codeops_deliver.py park --root . --plan-dir PLAN --issue N --issue-file FILE \
    --visibility private|public|internal|unknown --questions FILE
python3 codeops_deliver.py resolve-answers --root . --plan-dir PLAN --issue N \
    --issue-file FILE --login LOGIN --visibility private|public|internal|unknown \
    [--rederived FILE] [--paraphrases FILE]
python3 codeops_deliver.py classify-question --result-file FILE
python3 codeops_deliver.py report --issue N --outcome done|parked|stopped --reason-code CODE \
    [--issue-ref M] [--branch BRANCH|none] [--commits SHA,...|none] \
    [--verification pass|fail|"not run"]
python3 codeops_deliver.py stage --root . --plan-dir PLAN --open-questions N \
    --current-head SHA --outcome-pushed true|false --worktree-clean true|false \
    --evidence-committed true|false --roadmap-state done|pending|absent
```

### Input file schemas

- `--issue-file FILE`: JSON output of `codeops_repo.py issue get N --full` (the five-key envelope
  or its `result` object). The helper reads `result.issue.number`, `result.issue.body`,
  `result.comments`, and `result.truncated`; the issue number must equal `--issue N`, and
  missing/malformed/mismatched fields are `invalid-input` (a truncated read is refused as
  `invalid-state` by `resolve-answers`). Raw UTF-8 bytes of `issue.body` are hashed exactly.
- `--questions FILE`: JSON array of question records
  `{category, question, options, security, origin, uncertain?}`. `question` is a non-empty string;
  `options` is 2–26 non-empty strings; `security` is a boolean; `origin` is one of `scope`,
  `planning`, `file-split`, `complexity`, `preflight-finding`, `execution`, `security-finding`,
  `follow-up`; `uncertain` is an optional boolean. Missing/unknown fields or wrong types are
  `invalid-input`. Category comparison is case-insensitive.
- `--rederived FILE`: the schema and Q-ID rules in §Comment and answer grammars.
- `--paraphrases FILE`: JSON object mapping `<Qn>@<comment-url>` to a non-empty summary string
  (≤500 characters after scrubbing) for accepted `other:` answers.
- `--result-file FILE`: question-tool result/state JSON or text, including the real OpenCode
  2.5.1 model-visible forms. Accepted JSON includes `{answers: string[][]}` (answered), Form.State
  `{status:"answered", answer:{...}}`, `{status:"cancelled", message?:"..."}`, permission results
  containing `rejected`, or `{result:"..."}` text wrappers. Accepted text includes the answered
  prefix `User has answered your questions:`, tool errors `The user dismissed this question`
  (interactive dismissal) and `Permission denied: question` (permission rejection), plus the
  non-interactive cancellation message families. Unrecognized input is `invalid-input`.

### Subcommand behavior

| Command | Result contract |
|---|---|
| `plan-digest` | `{"ok": true, "digest": "<64 hex>"}`. Collects design artifacts in the plan folder: `00-index.md`, `01-requirements.md`, `02-current-state.md`, `03-*.md` (sorted), `07-testing-strategy.md`, and `99-execution-plan.md` when present. Excludes `00-ambiguity-register.md`, `05-findings.md`, `00-preflight-report*.md`, `_preflight-notes.md`, and non-regular files. For `99-execution-plan.md`, strip task status suffixes, normalize checked markers `[~]`/`[x]`/`[!]` to `[ ]`, remove execution-appended `Fix CI:` task lines, normalize the phase baseline tree value, normalize every observed phase-metadata form — `Expected modification set` / `Expected modifications` (including parenthetical scope labels such as `(strict scope)`), `Scope mode` standalone or inline (`· **Scope mode**: ...`), and case-insensitive trailing `scope:`/`Scope mode:` suffixes (`· scope: strict`, as in `plans/file-size-judge/99-execution-plan.md`) — to fixed placeholders, normalize Progress counters to `0/0 tasks (0%)`, and clear the Last Updated value; substantive task/design text still changes the digest. Paths are POSIX relative to the plan folder (for example `00-index.md`), sorted; SHA-256 each normalized file, then SHA-256 the sorted lines `<path>\n<hex>\n`. Missing design docs are simply absent (the plan is incomplete; digest still deterministic). |
| `preflight-state` | `{"ok": true, "state": "missing\|in-progress\|blocked\|stale\|current", "digest", "reportDigest"}` (`reportDigest: null` when absent). When a report file exists it takes precedence over leftover notes: status starting `✅` and containing `PASSED` → pass, `❌` or `BLOCKED` → blocked, `REVIEW IN PROGRESS` or other in-progress marker → in-progress, any other/absent status → `stale`; only a pass with matching `> **Plan digest**: <digest>` is `current` (mismatch/absent → `stale`). With no report, `_preflight-notes.md` present → `in-progress`, otherwise `missing`. |
| `register-init` | `{"ok": true, "planDir", "register", "base", "marker": "<!-- codeops:deliver-plan v1 issue=N -->"}`. Creates/readies the register/section/Base; idempotent; inserts the deliver section after the shared register table and before resolution notes; refuses marker conflict or path escaping the plan folder. |
| `check-questions` | Reads only, writes nothing. Security is true when any record has `security: true`, `origin` is `security-finding`, `uncertain` is true, or category equals `Security & compliance` case-insensitively. On visibility other than `private`, any security record exits 1 with `code: security-question`; otherwise returns `{"ok": true, "security": false|true}`. |
| `park` | Re-runs the security refusal before writing, then writes new open `Qn`/`AR-<n>` rows and shared rows; preserves existing open/answered rows; allocates the next unused Q and AR numbers; scrubs all tracker-derived strings and bounds/escapes cells; rejects >26 options. Returns `{"ok": true, "questions": [{"q":"Q1","ar":"AR-30","question":"...","options":["..."],"status":"open","answer":"","comment":""}], "open": ["Q1"], "hash": "<16hex>", "commentBody": "<marker-stamped questions comment>"}`. `commentBody` is checked against 60,000 chars (`comment-too-large`, no write). |
| `resolve-answers` | Applies the grammar/trust/rederivation/repark rules above; before any write or `commentBody` return it applies the same closed security classification/visibility refusal to every resulting open/changed/new/re-derived question (security flag, origin, uncertainty, or case-insensitive security category on non-private/unknown visibility → exit 1 `security-question`, no write); updates both register tables atomically; returns `{"ok": true, "hash", "authoritativeMissing": bool, "bodyChanged", "needsRederivation", "needsParaphrase": [{"q","comment","text"}], "resolved": [{"q","answer","comment"}], "open": ["Qn"], "hasNewTrustedReply", "reparkRequired", "commentBody": string\|null}`. `needsParaphrase.text` is the selected `other:` line text (untrusted data; scrubbed for local handling, never committed). If an accepted `other:` answer lacks a `--paraphrases` entry, returns `needsParaphrase` with no register write; the skill paraphrases and reruns. Refuses malformed register or lockstep row drift; no tracker calls. |
| `classify-question` | Returns `{"ok": true, "classification": "answered\|permission-rejected\|non-interactive\|interactive-cancel"}`. Maps `{answers: ...}`, `User has answered your questions:` text, Form.State answered/answers → `answered`; tool error `Permission denied: question`, the OpenCode permission-rejection message (`This non-interactive run cannot ask the user for permission...`), or a permission rejection containing `rejected` → `permission-rejected`; cancelled with an OpenCode 2.5.1 non-interactive message family (`This non-interactive run cannot ask the user questions` or `The question couldn't be shown to the user in this client`, case-insensitive) → `non-interactive`; tool error `The user dismissed this question` or any other cancellation → `interactive-cancel`; unrecognized input → `invalid-input` exit 1. Extra reference lines in the result do not change classification. |
| `report` | Validates `--issue` positive integer; `--reason-code` against the fixed catalog; `--branch` as a valid ref or `none`; `--commits` as comma-separated full 40–64 hex SHAs or `none`; rejects control characters/newlines/markers in these fields; `--issue-ref` is required only and exactly for `dirty-tree-other` (numeric positive) and substitutes every `#M` in that catalog text. Renders the outcome line with catalog **reason text** (`CODEOPS-DELIVER #N: <outcome> — <reason text>`) and, for `done`/`stopped`, the status body: first line `<!-- codeops:deliver-status v1 -->`, then `outcome:`, `branch:`, `commits:` (full SHAs oldest-first joined `, ` or `none`), `verification:` (`pass\|fail\|not run`), `reason: <reason text>` in that order. Returns `{"ok": true, "outcomeLine": "...", "statusBody": string\|null}`; `parked` returns `statusBody: null`; status body over 60,000 chars is `comment-too-large`; invalid inputs are `invalid-input`. |
| `stage` | Returns `{"ok": true, "stage": "plan\|preflight\|preflight-continue\|preflight-rescan\|stopped\|exec\|parked\|done", "reason": "<catalog code>\|null"}`. `reason` is `null` for `plan`, `preflight`, `preflight-continue`, `preflight-rescan`, and `exec`; `questions-open` for `parked`; `preflight-blocked`/`ci-red` for `stopped`; `verified` for `done`. Applies FR-10 order: `open-questions > 0` → `parked`; plan folder/docs or gate not passed → `plan`; otherwise computes preflight state with the same rules as `preflight-state`: missing → `preflight`; in-progress → `preflight-continue`; stale → `preflight-rescan`; blocked → `stopped` (`preflight-blocked`); current but tasks incomplete/`[!]` → `exec`; current and all tasks `[x]` then reads `05-findings.md`: the `## Delivery verification` section must contain exact bullet lines `- final-verify: pass`, `- verified-head: <40-64 hex>`, `- verified-at: <date>`, and `- ci-closure: settled\|active\|red`; verification is current only when the recorded `verified-head` bullet equals `--current-head` or is an ancestor of it with only ledger-only commits between them (a `05-findings.md` under the plan folder, or the resolved plan/feature roadmap file `plans/00-roadmap.md` / `codeops/features/<feature>/00-roadmap.md`); missing/failed/malformed/non-current evidence, missing/empty `## Issue closes` ledger, `--worktree-clean false`, `--evidence-committed false`, `--outcome-pushed false` (derived by the skill from remote branch tip equality only after clean/committed evidence), `ci-closure: active` (resume hooks/status-check) or roadmap pending → `exec`; `ci-closure: red` → `stopped` (`ci-red`); `ci-closure: settled` (the owner protocol settles green/timed-out/no-CI/not-triggered and red-unrelated/red-infrastructure, and correlates a fixed red-ours row with its later green row) → proceed; all satisfied → `done` (`verified`). `roadmap-state: absent` is acceptable. The skill refines the report reason after a parked/done stage result: parked cheap exit → `answers-waiting`; done rerun with no new work → `already-done`; finished follow-up → `follow-up-complete` (see 03-04 §8-10; report validation in ST-26). |

### Fixed reason catalog (AR-18)

The helper owns the catalog; the skill and content tests must not restate a parallel list. Every
catalog text is at most 120 characters and contains no issue, comment, finding, hook, or log text.

| Code | Reason text |
|---|---|
| `verified` | delivery verified and pushed |
| `already-done` | already complete |
| `follow-up-complete` | delivery complete; follow-up finished |
| `questions-open` | questions parked on the issue |
| `answers-waiting` | waiting for trusted answers |
| `repo-disabled` | repository integration is off; run setup-repo first |
| `provider-unavailable` | no supported hosting provider was detected |
| `unsupported-host` | hosting provider is not supported |
| `cli-unavailable` | the gh CLI is unavailable |
| `rate-limited` | tracker rate limit reached |
| `adapter-error` | tracker request failed |
| `timeout-unknown` | tracker mutation timed out with unknown outcome |
| `issue-missing` | issue not found |
| `issue-closed` | issue is closed |
| `issue-pull-request` | issue reference is a pull request |
| `issue-security-marked` | issue is security-marked |
| `issue-assigned-other` | issue is assigned to another account |
| `account-unavailable` | running account identity is unavailable |
| `blocked-by-open` | blocked by an open issue |
| `relation-unreadable` | issue dependency relation is unreadable |
| `comments-truncated` | issue comment read is truncated |
| `base-unavailable` | base branch is missing or unreadable |
| `branch-unavailable` | issue branch is missing or unreadable |
| `branch-behind-remote` | branch is behind remote |
| `branch-diverged` | branch diverged from remote |
| `dirty-tree-other` | dirty tree from #M; rerun #M first |
| `dirty-tree` | dirty tree; commit or stash first |
| `no-deliver-plan` | no deliver plan for this issue |
| `multiple-plans` | multiple deliver plans match this issue |
| `invalid-register` | deliver register is malformed |
| `invalid-state` | repository state is invalid for this run |
| `invalid-input` | run input is invalid |
| `comment-too-large` | rendered comment exceeds the size limit |
| `foreign-author` | branch contains commits by another author |
| `feature-required` | feature required in nested layout |
| `preflight-blocked` | preflight is blocked |
| `preflight-finding` | preflight needs a user ruling |
| `preflight-iteration-bound` | preflight iteration limit reached |
| `ci-red` | CI is red or paused after the automatic fix |
| `ci-watch-active` | CI watch is still active |
| `merge-conflict` | merge conflict |
| `hook-failed` | commit hook failed |
| `credentials-unavailable` | credentials are unavailable |
| `permission-denied` | permission denied for a required action |
| `follow-up-failed` | follow-up failed; delivery is pushed |
| `security-question` | security question cannot be parked on this repository |
| `user-cancelled` | user ended the interactive run |
| `verify-unavailable` | verification command is unavailable |
| `blocked-task` | plan has an unresolved blocked task |

### Condition and error mapping

| Condition / closed error | Reason code |
|---|---|
| `repo.enabled` not true | `repo-disabled` |
| detect strict `no-provider` | `provider-unavailable` |
| detect strict `unsupported-host` (Azure/other) | `unsupported-host` |
| detect strict `cli-missing` | `cli-unavailable` |
| detect strict `not-authenticated` | `credentials-unavailable` |
| detect strict `/user` unavailable/malformed (closed code or `invalid-input` message prefix `account:`) | `account-unavailable` |
| detect strict default-branch unavailable/malformed (closed code or `invalid-input` message prefix `default-branch:`) | `base-unavailable` |
| adapter `permission-denied` | `permission-denied` |
| adapter `rate-limited` | `rate-limited` |
| adapter `timeout-unknown` | `timeout-unknown` |
| adapter `cli-error` / malformed response / other `invalid-input` | `adapter-error` |
| `issue get` `not-found` | `issue-missing` |
| `issue get` fixed pull-request `invalid-input` message | `issue-pull-request` |
| branch/multiple-plan/register/comment helper refusals, workspace stops, base/branch refusals, dirty tree, foreign author | same-named local code (`base-unavailable`, `branch-unavailable`, `branch-behind-remote`, `branch-diverged`, `dirty-tree`, `dirty-tree-other`, `foreign-author`, `multiple-plans`, `invalid-register`, `comment-too-large`, `invalid-state`, `invalid-input`, etc.) |
| existing `codeops/issue-N` branch without deliver plan | `no-deliver-plan` |
| security question on non-private/unknown visibility | `security-question` |
| interactive session ended by the user | `user-cancelled` |
| nested layout feature unresolved | `feature-required` |
| missing/unmatched/open blocked task or `deliver:` refs | `blocked-task` |
| undetectable verify command | `verify-unavailable` |
| merge conflict / commit hook failure during execution | `merge-conflict` / `hook-failed` |
| first park / new decision comment posted | `questions-open` |
| parked cheap exit with no new trusted reply | `answers-waiting` |
| done fresh delivery / done rerun with no new work / finished follow-up | `verified` / `already-done` / `follow-up-complete` |
| preflight finding needing reserved ruling | `preflight-finding` |
| preflight blocked report / iteration bound | `preflight-blocked` / `preflight-iteration-bound` |
| unresolved red or uncertain CI | `ci-red` |
| watching row after status-check | `ci-watch-active` |
| unmatched or open blocked task | `blocked-task` |

## `scripts/codeops_deliver_workspace.py` CLI (AR-13, AR-14, AR-23)

Read-only classification/commit listing plus one scoped restore operation; no network calls (the
skill performs adapter reads and read-only Git fetches, then passes the results in). Commands print
one JSON object. `check` classifications always exit 0 with
`{"ok": true, "action": "create|checkout-local|checkout-remote|reuse|stop", ...}`; `commits`
returns `{"ok": true, "commits": [...]}`; `restore` and `commits` refusals exit 1 with
`{"ok": false, "code": "<reason code>", "message": "..."}`; usage errors exit 2.

```text
python3 codeops_deliver_workspace.py check --root . --issue N --branch codeops/issue-N \
    --base BASE --base-tip SHA --remote-exists 0|1 [--remote-tip SHA] [--remote-ref REF]
python3 codeops_deliver_workspace.py commits --root . --base-tip SHA --ref REF
python3 codeops_deliver_workspace.py restore --root . --branch BRANCH
```

`check` runs local Git reads only and returns:

```json
{
  "ok": true,
  "action": "create|checkout-local|checkout-remote|reuse|stop",
  "reason": "<catalog code or null>",
  "branch": "codeops/issue-N",
  "base": "develop",
  "baseTip": "...",
  "baseMoved": false,
  "localExists": false,
  "remoteExists": true,
  "dirty": false,
  "dirtyOwner": null,
  "dirtyBranch": null,
  "dirtyIssue": null,
  "foreignCommits": [],
  "commits": ["<sha>", "..."],
  "restoreOriginal": true,
  "originalBranch": "main"
}
```

Rules (all branch-ancestry predicates use explicit target refs, never the caller's `HEAD`):

- Base object: `--base-tip` must resolve in the local object database (the skill fetched it); a
  missing/unresolvable base ref or tip is `base-unavailable`. AR-13.
- Target refs: local target ref is `refs/heads/<branch>` when it exists; remote target ref is the
  skill-fetched private ref passed as `--remote-ref` (for example
  `refs/codeops/deliver/<issue-N>`, created with an explicit fetch refspec so single-branch clones
  and custom refspecs work), which must resolve in the local object database and match
  `--remote-tip` when `--remote-exists 1`; `--remote-tip`/`--remote-ref` are omitted (or empty)
  when `--remote-exists 0`; a missing or mismatched remote object is `branch-unavailable`. The
  skill fetches the push remote branch read-only before calling `check` and removes the private
  ref at cleanup; `HEAD` is used only for worktree cleanliness and the original branch.
- Branch relation: neither local nor remote → `create`; local only → `reuse` when the current
  branch is the target otherwise `checkout-local`; remote only → `checkout-remote`; both → equal or
  remote tip ancestor of local tip → `reuse`/`checkout-local`; local tip ancestor of remote tip →
  `stop` `branch-behind-remote`; otherwise → `stop` `branch-diverged`. AR-14.
- Base moved: for an existing target ref (local or remote), `baseMoved` is true when
  `--base-tip` is not an ancestor of `git merge-base <base-tip> <target-ref>`; for `create` it is
  false. It is reported, never auto-rebased/merged. AR-13.
- Dirty tree: clean → proceed. On the target branch, dirty is own leftover and allowed
  (`dirtyOwner: "own"`). Dirty on another `codeops/issue-M` with M ≠ N → `stop` `dirty-tree-other`
  with `dirtyOwner: "other"`, `dirtyBranch: "codeops/issue-M"`, and `dirtyIssue: M`. Dirty on any
  other branch or detached tree → `stop` `dirty-tree`. A clean detached checkout proceeds with
  `originalBranch: null` and `restoreOriginal: false`. AR-15.
- Author check: requires local `user.name` and `user.email` non-empty; compares every commit in
  the range from `git merge-base <base-tip> <target-ref>` to `<target-ref>` by author name and
  email (both exact); missing config or any mismatch → `stop` `foreign-author` and lists differing
  full SHAs. For `create` there is no target ref, so the author check is skipped. AR-23.
- Original branch and restore: `originalBranch` is the current branch when `check` runs (`null`
  when detached); `restoreOriginal` is true only when the worktree is clean, `originalBranch` is
  non-null and differs from the target branch, and the run will switch to or create the target
  branch. `restore --root . --branch BRANCH` switches to that branch and returns
  `{"ok": true, "restored": true, "branch": "..."}`; it refuses on a dirty tree (`invalid-state`)
  or missing branch.
- Plan-less branch: the skill decides fresh planning vs `no-deliver-plan`; only a branch created
  in this run may proceed to fresh planning (RD-13 FR-3/FR-10). `check` reports `commits` as the
  oldest-first list from `git rev-list --reverse <merge-base(base-tip, target-ref)>..<target-ref>`
  so the caller can truthfully report branch state (the same merge-base range as the author check).
- `commits` subcommand: post-execution read-only producer for `report`/status commit lists;
  resolves `--base-tip` and validated `--ref`, returns `{"ok": true, "commits": ["<sha>", "..."]}`
  using the same oldest-first `merge-base..ref` range as `check.commits`, including every branch
  commit in range at call time (including ledger/evidence commits already present). Invalid
  ref/tip/object errors exit 1 with the closed code; no writes.

## `scripts/codeops_plan.py` Extension (AR-20, AR-29)

Add the `deliver-plan` discovery subcommand while keeping existing inspection/mark/closes
behavior. Do not add a parser mutation state; restoring a blocked task uses the existing
sanctioned hand edit described by exec-plan.

```text
python3 codeops_plan.py deliver-plan --root . --issue N [--repository OWNER/REPO] [--ref REF] [--json]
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
- With `--ref REF`, discovery reads the tree and plan files at that Git ref (`git ls-tree -r
  --name-only` / `git show REF:<path>`) instead of the working tree, so a local branch that is not
  checked out or a fetched remote branch can be inspected before any checkout. An unresolvable ref
  is `invalid-input`; the result paths and fields are the same.
- Existing `mark --state implemented|done|blocked` remains unchanged; deliver restores a
  resolved `[!]` task with the sanctioned `[ ]` hand edit and drops its blocked suffix.

## Error Handling

| Error Case | Handling Strategy | AR Ref |
|---|---|---|
| Marker/register malformed or conflicting | `invalid-register`; no partial write | AR-21 |
| Security question on non-private/unknown visibility | `security-question` with no parking register/file/commit/push/comment write after detection; an earlier workspace-setup local branch/register may remain local and unpushed | AR-24 |
| `other:` or cell contains control/pipe/newline/secret | Scrub, bound decoded 500 chars, collapse/escape; never break the table; raw `other:` prose requires paraphrase | AR-17, AR-21 |
| Rendered questions/status comment > 60,000 chars | `comment-too-large`; stop locally, never truncate a question | AR-18, AR-21 |
| Unknown reason code / bad `--issue-ref` / malformed report field | `invalid-input`; no rendering | AR-18 |
| Report status unrecognized or legacy without digest | `preflight-state` returns `stale` (unless notes only) | AR-10 |
| Base tip/branch object absent or base ref missing | Workspace `stop` `base-unavailable` / `branch-unavailable` | AR-13 |
| Dirty foreign tree / behind / diverged / foreign author | Workspace `stop` with the catalog code; no branch mutation | AR-14, AR-15, AR-23 |
| Restore on dirty tree or missing original branch | `invalid-state`; no switch | AR-15 |
| Plan/register path escapes the plan folder | `invalid-input`; reject before writing | AR-21 |
| Multiple deliver-plan matches | `deliver-plan` returns count > 1; skill stops `multiple-plans` fail closed | AR-20 |
| Missing authoritative questions comment with open rows | `resolve-answers` returns `authoritativeMissing: true, reparkRequired: true` and recovery comment body | AR-27 |
| `dirty-tree-other` report rendering | Substitute validated `--issue-ref M` for every `#M` in the catalog text | FR-3, AC-4 |

## Testing Requirements

- `scripts/codeops_deliver_register.spec.test.mjs` covers ST-19 (register init/placement/path
  guards); `scripts/codeops_deliver_questions.spec.test.mjs` covers the check-questions/schema part
  of ST-21 (closed origin/security schema and visibility refusal; reads only).
- `scripts/codeops_deliver_park.spec.test.mjs` covers ST-20 (park core: Q/AR rows, body hash,
  marker/revision comment, shared-row writes); `scripts/codeops_deliver_park_safety.spec.test.mjs`
  covers the park part of ST-21 (security re-check, scrub/escape/bounds/options/60k refusal).
- `scripts/codeops_deliver_answers.spec.test.mjs` covers ST-22 (answer grammar/trust/order,
  consumption, atomic/no-write behaviour).
- `scripts/codeops_deliver_rederive.spec.test.mjs` covers ST-23 … ST-24 (all-row re-derivation and
  resolved-row reopen, paraphrases, re-derived security refusal, missing-marker recovery, cheap
  exit, re-park revision/trigger rules); ST-21's re-derived security cases live here.
- `scripts/codeops_deliver_digest.spec.test.mjs` covers ST-17 … ST-18 (digest normalization incl.
  real phase-header variants/baseline/Fix CI, preflight states incl. notes precedence).
- `scripts/codeops_deliver_classify.spec.test.mjs`, `scripts/codeops_deliver_report.spec.test.mjs`,
  and `scripts/codeops_deliver_stage.spec.test.mjs` cover ST-25, ST-26, and ST-27 (classification,
  report/outcome/status validation + `#M` substitution, stage order/exact evidence/head currency/
  CI closure/outcome-pushed/current-head).
- `scripts/codeops_deliver_workspace.spec.test.mjs` covers ST-28 … ST-32 (target-ref/private-ref
  workspace check, branch actions, base/dirty/author/original/detached cases, exit semantics);
  `scripts/codeops_deliver_workspace_restore.spec.test.mjs` covers ST-33 (restore).
- `scripts/codeops_plan_deliver.spec.test.mjs` covers ST-34 … ST-36 (marker/Implements discovery
  including `--ref`, fork-qualified refs, completeness/gate, Base/open counts, deterministic order).
- Implementation suites (`*.impl.test.mjs`) cover malformed inputs, escaping edge cases, attack
  markers, path escapes, missing/unknown fields, no-write guarantees, and real-git edge cases. All
  helpers are invoked as subprocesses from Node tests, matching the existing helper test pattern;
  no network calls.
