# Requirements: CI Watching After CodeOps Pushes

> **Document**: 01-requirements.md
> **Parent**: [Index](00-index.md)
> **Source**: [RD-11](../../requirements/RD-11-ci-watching.md) — the OWNING requirements doc

## Scope of this plan (delta view)

### In this plan

- RD-11 FR-1 — watch only after an exec-plan push, with `repo.enabled`, at phase end, plan end, and
  mini-plan end; never trivial tasks or standalone `git-commit` pushes; no push, no watch.
- RD-11 FR-2 — watch the pushed HEAD of the push repository; ignore superseded/cancelled runs;
  resolve the required set from rules, else every triggered run, else `unknown`.
- RD-11 FR-3 — 2-minute zero-run grace, then distinguish `no CI` from `not triggered`; never wait
  longer for runs that do not exist.
- RD-11 FR-4 — one bounded watcher per pushed commit; 30-second polls, at most 60, 30-minute hard
  stop; background when supported, otherwise a checkpoint status check.
- RD-11 FR-5 — the `## CI watches` ledger with the seven states; one row per commit; resume.
- RD-11 FR-6 — timeout is recorded, execution continues, and the commit is re-checked at the next
  phase end or plan end.
- RD-11 FR-7 — ordered attribution (infrastructure → unrelated → ours), with flaky-as-ours and no
  pipeline re-run.
- RD-11 FR-8 — one `Fix CI:` task for ours, local verify, push, new watch; pause on uncertainty,
  failure, scope expansion, or a second red.
- RD-11 FR-9 — unrelated red becomes one `bug` candidate with base-run evidence and a capped
  excerpt.
- RD-11 FR-10 — infrastructure red is a warning with the run link; no candidate and no fix task.
- RD-11 FR-11 — `pipeline logs --failed`, 80-line user cap, full scrubbed log in session temp,
  credential rotate warning.
- RD-11 FR-12 — the fixed `CI: <commit> <result>` summary line.
- The RD-07 pipeline read-back correction required by FR-2: runs/check-runs/statuses/jobs/logs use
  the push repository; rules/protection use the PR base repository when one exists, otherwise the
  push repository; `close-check` keeps the issue repository.
- The adapter mechanisms that make the RD testable: `pipeline workflows`, `--grace`, `--lines`,
  `missing`/`branch`/`baseBranch`/`rulesRepository` results, 40-hex commit validation, 30-minute
  timeout clamp, cancelled-job log inclusion, and the credential patterns.

### Deferred / out of this plan

- RD-12 Discovery removal and the 4.0.0 release — separate roadmap items.
- Azure/Jira/GitLab/Bitbucket — RD-07 owns the provider boundary.
- Pipeline re-run or trigger, check-run annotations, a watcher daemon/queue, a new artifact or
  schema, and watching trivial-task or standalone `git-commit` pushes — RD-11 excludes them.
- A watch reader in `codeops_plan.py` — the CI watch table is read directly from the current plan's
  `05-findings.md`; `codeops_plan.py` stays below the size signal.
- Cross-repository base-run comparison for a fork beyond the push repository's base branch — the
  adapter returns `baseBranch`, and a missing or unusable base run is treated as uncertain, not
  proof.

## Plan-local decisions

| Decision | Chosen | AR Ref |
| -------- | ------ | ------ |
| Fork rules and evidence | Runs/check-runs/statuses/jobs/logs from the push repository; required rules from the PR base repository when exactly one valid PR exists, otherwise from the push repository; `baseBranch` is the PR base or the push default | AR-23 |
| Missing required context | `missing`, not a failed run; grace waits while another run is queued/running; terminal missing → `not triggered` | AR-24 |
| Cancelled runs | Collapse by name to the newest usable; aggregate running/queued before cancelled; include cancelled jobs in `--failed` logs | AR-25 |
| Ledger vocabulary | Exactly seven states and four columns; `not triggered`, `required checks unknown`, and uncertain attribution are summary qualifiers | AR-26 |
| Push identity | The SHA the push reported, never local HEAD; one row per SHA; earlier task pushes intentionally unwatched | AR-2, 27 |
| Fix bound | The red row records the one attempt; a later red row for the fix commit pauses; no attempts column | AR-38 |
| Log excerpt in committed artifacts | Paraphrased cause plus, when needed, a fenced 20-line `untrusted CI log` block; security-relevant failures use the private path | AR-39 |
| User-facing log cap | `pipeline logs --lines 80`; the full log is never read into context; oversized logs keep the tail | AR-40 |
| Credential detection | Authorization Bearer/Basic/Token and padded bearer/base64 patterns; warning before the full-log write | AR-41 |
| Commit validation | Pipeline `--commit` is 40–64 hex; branch names are rejected | AR-30 |
| Workflow probe | `pipeline workflows` counts every state; default-branch limitation; unreadable → `not triggered` + warning | AR-31 |
| Watch lifecycle | 30 s poll, 60 polls, 30 min from watch start; grace included; timeout over 30 rejected; watch error stays `watching` | AR-5, 32, 42 |
| Full-log lifetime | Session temp, mode 0600, deleted after attribution or cleanup; test harness honors `CODEOPS_TMPDIR` | AR-43 |
| CI fix review | Phase gate plus one scoped re-review when the phase quality step already ran; mini-plan fix uses `T-NN` and escalates if out of scope | AR-35, 36 |
| Concurrent sessions | Re-read the ledger; a `watching` row for the SHA is checked, not duplicated; concurrent exec-plan sessions on one plan are unsupported and reported | AR-27 |
| Integration disabled | Pending rows stay `watching`; the summary says `not watched — integration off`; no adapter call | AR-26 |

## Acceptance Criteria

RD-11 owns AC-1…AC-11. The plan adds these execution criteria:

1. [ ] The full `npm run verify` passes at plan completion, and `node bin/codeops-test.mjs check --strict` reports `map ok`.
2. [ ] The new content suite `scripts/ci-watch-content.spec.test.mjs` is registered in
       `codeops/test-map/content.json` and runs in the content group.
3. [ ] No test makes a live tracker or CI call; every provider call is against the fake `gh`/`git`
       harness.
4. [ ] A pipeline `--commit` branch name returns `invalid-input`; a 40-hex commit reaches the fake
       `gh` as one argument.
5. [ ] A padded `Authorization: Bearer …` token is redacted from the excerpt and the full log, and
       the rotate warning is emitted.
6. [ ] The full-log test asserts the returned path is under the passed `CODEOPS_TMPDIR`, not merely
       that the file is 0600.
