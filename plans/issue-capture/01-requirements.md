# Requirements: Issue Capture During Work (RD-09)

> **Document**: 01-requirements.md
> **Parent**: [Index](00-index.md)
> **Source**: [RD-09](../../requirements/RD-09-issue-capture.md) — the OWNING requirements doc

## Scope of this plan (delta view)

### In this plan
- RD-09 FR-1 … FR-21 and AC-1 … AC-14.
- The shared capture protocol and its rules for qualification, the hand-off template (including
  FR-5 priority labels and FR-7 repository templates), fingerprints, dedupe (including FR-13
  concurrent duplicates and the regression chain), the approval batch, auto-create, the dashboard,
  security, summaries, and state transitions (AR #3, #7, #9, #10, #13, #14, #18, #19, #20;
  Requirements AR #126).
- The exec-plan capture points (full plans, mini-plans, trivial tasks), batch timing, the TODO/FIXME
  rewrite, the ledger sections, and the summary lines (AR #4, #12, #13, #14, #18).
- The preflight capture of deferred findings, the report sections, and the re-scan rule (AR #15).
- The standalone split offer in `assess-file-size` (AR #16).
- Content tests and adapter composition tests (AR #19, #20).

### Deferred / out of this plan
- RD-10 issues skill, tracking issues, and `issues create` wiring; RD-09 defines the contract only
  (AR #11, #5).
- RD-11 CI watching (candidates arrive later as `bug`).
- Capture in make-requirements, retro-requirements, analyze-project, and other skills.
- Team-wide consent, a local issue store, and a private security-draft store (AR #1, #2).
- An adapter-ordering fix for the spoofed-newest-match residual (register row 3) — a separate small
  task.

## Plan-local decisions

| Decision | Chosen | AR Ref |
| -------- | ------ | ------ |
| Protocol owner | `_shared/issue-capture.md` owns FR-2…21; skills link to it | Requirements AR #126 |
| Storage | Plan `05-findings.md` sections; preflight report; session-only outside; security has no row (placeholder only) | #1, #14 |
| Fingerprint | `v1:<16 hex>` over kind + casefolded title + the repository-relative path without a line number; the scrubbed path is shared by find/create | #7 |
| Dedupe | By fingerprint state; trusted matches only; untrusted shown as possible; concurrent duplicates get a close line; a regression gets a prefixed title and a chain lookup | #3, #8, #9, #17 |
| Batch | Continuous numbers, area groups, `—` cells; every candidate appears (no display cap; lookup rounds of 20); security separate; approve/decline/defer/close by number | #13, #14, #19 |
| Dashboard | Marker + provenance-label lookup, fingerprint guarded fallback, marker first line, regenerated after each tracker-changing batch/close; pin/recreation explicit | #4, #5, #6 |
| Security | Immediate offer, no row, private temp draft, SECURITY column, advisory dependency-only, unknown visibility fails closed | #2, #20 |
| Timing | After the quality step; plan end after the final verify in auto-commit; mini-plan end; trivial task at task end | #12 |
| Preflight | Only deferred findings with `file:line`; stable sections across a re-scan | #15 |
| Split | Gate on `repo.enabled`; offer the tech-debt candidate after the split preview | #16 |
| Tests | Content spec/impl + adapter composition cases; full gate | #19, #20 |

## RD interpretations

The following literal RD-09 statements need an interpretation; the plan records it and the RD
itself is not edited (strict scope).

| RD-09 text | Plan interpretation | Evidence |
|------------|---------------------|----------|
| FR-1: capture runs only when the repo section is enabled, including `issues create` | Automatic capture requires `repo.enabled` (validated read, no adapter call when off); automatic create/comment pass `--capture`; an explicit `issues create` request is exempt (RD-10 FR-4/FR-6) and does not pass `--capture` | Register row 11; `codeops_repo.py:1857-1862,2042-2047,3149`; RD-10 FR-4 |
| FR-5: severity maps to a priority label only when configured | Pass `repo.priorityLabels.<severity>` in the create payload's `labels` when the three priority labels are configured; otherwise add none | Requirements AR #50; `schemas/codeops-config.schema.json:44-54`; `codeops_repo.py:1844-1854` |
| FR-7: map the hand-off fields onto the repository issue template/form | The agent reads the fitting `.github/ISSUE_TEMPLATE/` file/form, maps the hand-off fields, writes `n/a` for a required field with no data; the script stays YAML-free | RD-09 FR-7; requirements AR #57, #74 |
| FR-10: the security draft lives in the session temp directory and the ledger holds only a placeholder | No committed row: the committed artifact carries only `1 security finding held privately`; the ID/state/fingerprint/path/draft live in a per-run 0700 subdirectory under `$CODEOPS_TMPDIR` (0600 file), deleted after the decision; `security` is a marker on one of the four valid kinds; a filed private issue carries the security marker first and the dashboard excludes it; unknown visibility fails closed; no `SECURITY.md` means hold privately | Register row 2; `_shared/workspace-hygiene.md`; `codeops_repo.py:121,2231-2242` |
| FR-11: a closed-completed match becomes a new issue titled as a possible regression | Title `Possible regression of #n: <original title>` plus an explicit chain lookup (title/Related-issues, with a full-list/body fallback) because the prefixed title changes the fingerprint | Register row 8; requirements AR #95; `codeops_repo.py:601-615,1426-1485` |
| FR-13: the next batch proposes closing the newer issue as a duplicate of the older | A same-plan `close #newer as duplicate of #older (author @name)` line using `issue close --reason duplicate --duplicate-of`; cross-plan detection remains a documented limit because `issue find` returns one match | Register row 17; `codeops_repo.py:2098-2141` |
| FR-14/AC-13: the batch is shown once at plan end in auto-commit and every candidate still appears | No display cap; per-candidate fingerprint/near-title lookups run in rounds of at most 20; a rate-limit stop leaves the rest pending; in auto-commit the batch runs after the final verify (task commits are already done; a TODO rewrite is a separate follow-up commit) | Register rows 12, 19; requirements AR #112 |
| FR-15/FR-19: the action set includes `link`; summaries are “fixed lines” | `link` is reserved for RD-10; RD-09 links through the **Related issues** body section. The summary strings are fixed in `03-01` | Register rows 13, 14; RD-07 `issue link` is a sub-issue relation |
| FR-20: the dashboard is found by its marker and label; AC-12 repeats “found by its marker” | Marker + provenance-label lookup is primary (`issue list --label <provenance> --state all --full`, confirm the marker first line, `issue get`); the deterministic fingerprint is a guarded fallback; the marker is re-emitted | Requirements AR #106; register row 4; `codeops_repo.py:1789-1807` |
| FR-20: the dashboard lists open tracking issues | The section renders “none” until RD-10 defines the tracking identity | Register row 5; RD-10 FR-12 |
| FR-8: the eight ledger states | `created #match` is recorded as the documented result variant of `created #n` when `issue create` returns `created: false`; the base eight-state vocabulary is unchanged | Register row 10; `codeops_repo.py:1876-1885` |
| FR-4/FR-10: exactly four kinds; a security candidate is marked `security` | `security` is a marker/column, not a fifth kind; the underlying kind is `bug`, `gap`, `tech-debt`, or `task` | Requirements AR #49/#92; `codeops_repo.py:121,1866-1869` |

## Acceptance Criteria

RD-09 owns AC-1 … AC-14 (see the RD). Plan-local criteria:

1. [ ] `_shared/issue-capture.md` owns FR-2…21 and every skill links to it; no skill restates the
       protocol (Requirements AR #126; register row 2 is security, not ownership).
2. [ ] The ledger rows use the exact columns and base states; a security candidate has no row and
       a committed `05-findings.md` or preflight report contains only the placeholder
       `1 security finding held privately` (AR #1, #2, #14).
3. [ ] The fingerprint algorithm, the three known vectors, the repository-relative path without a
       line number, and the scrubbed-value parity rule are pinned by a content test (AR #7).
4. [ ] Dedupe handles open, closed-completed, closed-not-planned, closed-duplicate, and null-reason
       matches; an untrusted match is shown as possible; the regression chain lookup and the
       concurrent-duplicate close line work (AR #3, #8, #9, #17).
5. [ ] The batch is one continuous numbered table; every candidate appears (no display cap; lookup
       rounds of 20); `close` is an action; security is separate; `approve all` excludes it;
       per-item defer exists (AR #2, #13, #19).
6. [ ] The dashboard is found by its marker + provenance label (fingerprint guarded fallback), is
       regenerated after each tracker-changing batch/close, never lists itself or a security issue,
       and pin/recreation need explicit approval (AR #4, #5, #6).
7. [ ] The exec-plan, preflight, and assess-file-size capture points are gated on `repo.enabled`;
       automatic calls pass `--capture`; explicit `issues create` is exempt; the batch timings are
       wired (AR #12, #15, #16).
8. [ ] The TODO/FIXME rewrite uses the exact `issue ref` form and a follow-up commit (AR #18).
9. [ ] The summary lines are fixed and no security title, path, fingerprint, or evidence appears
       in a persisted summary (AR #14).
10. [ ] FR-5 priority labels and FR-7 repository-template mapping are wired and tested.
11. [ ] Content and adapter composition tests pass; `npm run verify` passes; the plan's own files
        are measured at plan exit (AR #19, #20).
