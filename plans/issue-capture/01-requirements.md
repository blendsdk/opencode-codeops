# Requirements: Issue Capture During Work (RD-09)

> **Document**: 01-requirements.md
> **Parent**: [Index](00-index.md)
> **Source**: [RD-09](../../requirements/RD-09-issue-capture.md) — the OWNING requirements doc

## Scope of this plan (delta view)

### In this plan
- RD-09 FR-1 … FR-21 and AC-1 … AC-14.
- The shared capture protocol and its rules for qualification, the hand-off template, fingerprints,
  dedupe, the approval batch, auto-create, the dashboard, security, summaries, and state transitions
  (AR #2, #3, #7, #9, #10, #13, #14, #18, #19, #20).
- The exec-plan capture points (full plans, mini-plans, trivial tasks), batch timing, the TODO/FIXME
  rewrite, the ledger sections, and the summary lines (AR #2, #4, #12, #13, #14, #18).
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
| Protocol owner | `_shared/issue-capture.md` owns FR-2…21; skills link to it | #2 |
| Storage | Plan `05-findings.md` sections; preflight report; session-only outside | #1, #14 |
| Fingerprint | `v1:<16 hex>` over kind + casefolded title + primary path; the path is shared by find/create | #7 |
| Dedupe | By fingerprint state; trusted matches only; untrusted shown as possible | #3, #8, #9 |
| Batch | Continuous numbers, area groups, `—` cells; security separate; approve/decline/defer by number | #13, #14 |
| Dashboard | Fingerprint identity, marker first line, regenerated after each tracker-changing batch/close | #4, #5, #6 |
| Security | Immediate offer, private temp draft, SECURITY column, advisory dependency-only | #2, #20 |
| Timing | After the quality step; plan end; mini-plan end; trivial task at task end | #12 |
| Preflight | Only deferred findings with `file:line`; stable sections across a re-scan | #15 |
| Split | Gate on `repo.enabled`; offer the tech-debt candidate after the split preview | #16 |
| Tests | Content spec/impl + adapter composition cases; full gate | #19, #20 |

## RD interpretations

Three literal RD-09 statements need an interpretation; the plan records it and the RD itself is
not edited (strict scope).

| RD-09 text | Plan interpretation | Evidence |
|------------|---------------------|----------|
| FR-1: capture runs only when the repo section is enabled, including `issues create` | Automatic capture requires `repo.enabled`; an explicit `issues create` request is exempt (RD-10 FR-4/FR-6) and uses `--capture` only for automatic paths | Register row 11; `codeops_repo.py:1859,2044,3149`; RD-10 FR-4 |
| FR-10: the security draft lives in the session temp directory | A per-run 0700 subdirectory under `$CODEOPS_TMPDIR` with a 0600 file, deleted after the decision; the user data dir is not used | Register row 2; `_shared/workspace-hygiene.md` |
| FR-15/FR-19: the action set includes `link`; summaries are “fixed lines” | `link` is reserved for RD-10; RD-09 links through the **Related issues** body section. The summary strings are fixed in `03-01` | Register rows 13, 14; RD-07 `issue link` is a sub-issue relation |
| FR-20: the dashboard lists open tracking issues | The section renders “none” until RD-10 defines the tracking identity | Register row 5; RD-10 FR-12 |

## Acceptance Criteria

RD-09 owns AC-1 … AC-14 (see the RD). Plan-local criteria:

1. [ ] `_shared/issue-capture.md` owns FR-2…21 and every skill links to it; no skill restates the
       protocol (AR #2).
2. [ ] The ledger rows use the exact columns and states; a security candidate never stores a body
       (AR #1, #2, #14).
3. [ ] The fingerprint algorithm, the three known vectors, and the path-parity rule are pinned by a
       content test (AR #7).
4. [ ] Dedupe handles open, closed-completed, closed-not-planned, closed-duplicate, and null-reason
       matches; an untrusted match is shown as possible (AR #3, #8, #9).
5. [ ] The batch is one continuous numbered table; security is separate; `approve all` excludes it;
       per-item defer exists (AR #2, #13).
6. [ ] The dashboard is found by its deterministic identity, is regenerated after each
       tracker-changing batch/close, and never lists itself (AR #4, #5, #6).
7. [ ] The exec-plan, preflight, and assess-file-size capture points and batch timings are wired
       (AR #12, #15, #16).
8. [ ] The TODO/FIXME rewrite uses the exact `issue ref` form and a follow-up commit (AR #18).
9. [ ] The summary lines are fixed and a security title never appears in a persisted summary
       (AR #14).
10. [ ] Content and adapter composition tests pass; `npm run verify` passes; the plan's own files
        are measured at plan exit (AR #19, #20).
