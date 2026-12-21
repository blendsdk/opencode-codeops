# Requirements: deliver — Take a Tracker Issue Through CodeOps

> **Document**: 01-requirements.md
> **Parent**: [Index](00-index.md)
> **Source**: [RD-13](../../requirements/RD-13-deliver.md) — the OWNING requirements doc

## Scope of this plan (delta view)

### In this plan

- RD-13 FR-1 … FR-3 — entry points, intake, and the workspace branch (new deliver skill; intake
  stops and branch rules; AR-4, AR-5, AR-13, AR-14, AR-23, AR-29).
- RD-13 FR-4 — planning through `make-plan --issues gh:N --auto-design` with `--plan-dir`, the
  layout-aware `issue-N` folder, linked-RD input, and trusted issue `--scope-baseline`
  (AR-5, AR-19, AR-20).
- RD-13 FR-5 — preflight with `--auto-design`, fix authority, minor-note acceptance provenance,
  iteration bound, blocked-report recovery, and pass/staleness evidence (AR-10).
- RD-13 FR-6 — execution with `exec-plan --auto-design --auto-commit`, push authority, `Refs:`
  trailers, CI watch override, and the headless candidate-batch override (AR-8, AR-12).
- RD-13 FR-7 — question-tool decision routing and parking, register section, questions comment,
  security-question pre-check and schema (AR-15, AR-16, AR-21, AR-24, AR-27).
- RD-13 FR-8 — failure stops, routine-ask skipping, and the bounded CI watch stop (AR-12, AR-16).
- RD-13 FR-9 — trusted answer reading, grammar, re-parking (revision/missing-marker recovery),
  body-hash re-derivation of every row, paraphrase path (AR-17, AR-21, AR-27).
- RD-13 FR-10 — rerun/stage derivation, durable completion evidence, all-`[x]` hook resume, and
  the `done` predicate (AR-10, AR-11, AR-12).
- RD-13 FR-11 — report, outcome line, status comment v1 (AR-18).
- RD-13 FR-12 — `/deliver` command and plugin registration (FR-12/AR-158; `03-03`).
- RD-13 FR-13 — follow-ups from the invoking prompt only (AR-6).
- RD-13 FR-14 — pull requests only on request with minimal composed content and the requested
  base (AR-9).
- RD-13 FR-15 — adapter `pr create` and read extensions; own-account comment dedupe security
  hardening for FR-7/FR-9/FR-11 (AR-22, AR-25).
- RD-13 FR-16 — README headless setup and sandbox checklist, CHANGELOG, and docs (AR-28).

### Deferred / out of this plan

- Everything in RD-13 Won't Have (packaged CLI wrapper, parallel runs/worktrees, RD creation, labels,
  issue closing/merging/deploy/publication by default, automatic rebase/merge, security-body
  withholding option, client detection, flat-only deliver).
- Live external sandbox verification against a real tracker/OpenCode session. The deterministic
  contracts are automated; runtime TUI/CLI smoke checks remain a release-owner recorded verification
  step (RD-13 Technical Requirements; AR-29).

## Plan-local decisions

| Decision | Chosen | AR Ref |
|----------|--------|--------|
| Deliver auto-design activation | Deliver is a root supported workflow; one root context propagates to child skills | AR-4 |
| make-plan seam | `--rd`, `--plan-dir`, `--scope-baseline` inputs; unlinked-RD skip; detected verify auto-confirm under auto-design; roadmap ask uses normal routing | AR-5 |
| Follow-ups | Per-invocation prompt-only; run after delivery completion before final outcome; no auto-retry | AR-6 |
| Candidate batch override owner | `_shared/issue-capture.md` plus preflight/exec-plan wiring; cancellation maps to pending/listed | AR-8 |
| PR content | Short composed title/body from plan/issue + verification + `Refs` line | AR-9 |
| Preflight evidence | Canonical report status + plan-design digest; execution-owned edits do not stale; completed report beats leftover notes | AR-10 |
| Blocked tasks | Existing sanctioned hand edit restores `[!]`; `deliver: Q/AR` note token links resolved questions | AR-11 |
| Active CI watch | Deliver waits only on an already-running session watcher within its deadline; otherwise status-check once; watching stops, rerun checks | AR-12 |
| Base freshness | Persisted `Base:` for existing branches; read-only base/branch fetches; local ancestry over fetched tips | AR-13 |
| Local/remote branch state | Target-ref classification; equal/local-ahead reuse; behind or diverged stop fail-closed | AR-14 |
| Park commit scope | Artifact-only deliver parking exception; never stage implementation/`[~]` work | AR-15 |
| Mode signal | Question-tool result only; exact OpenCode 2.5.1 patterns; skip-eligible pauses route through tool and map cancellation | AR-16 |
| Answer precedence | Newest syntactically valid line; duplicate/invalid letter invalidates that question | AR-17 |
| Status/outcome format | Fixed helper-rendered v1 values and reason catalog; catalog reason text rendered | AR-18 |
| Linked-RD source | Strict `Source: gh:N` or issue URL; variants are not linked | AR-19 |
| Fork issue refs | Match `gh:N` or `gh:<issueRepository>#N`; ignore foreign repos | AR-20 |
| Deliver register v1 | Marker, `Base:` line, fixed table with scrubbed escaped cells and JSON-array Options | AR-21 |
| Adapter reads | Additive non-failing `detect` (+`pushRemote`/`branch`), `detect --strict`, strict `branch get` | AR-22 |
| Author identity | Exact author name and email vs local git config; missing fails closed | AR-23 |
| Security questions | Closed schema with origin/uncertainty; deterministic check before register/file/commit/push/comment; intake-known checks before branch change | AR-24 |
| Comment dedupe | Scoped to comments authored by the running account (all comment/close callers) | AR-25 |
| Plan-less branch rerun | Existing plan-less `codeops/issue-N` branch stops `no-deliver-plan`; only a branch created this run may plan | RD-13 FR-3/FR-10 |
| No-new-answer rerun | Cheap parked exit; re-park only when open questions remain and a new trusted reply/change/missing marker exists | AR-27 |
| Cost guidance | Keep hunt/preflight defaults; document duration, CI bound, timeout safety | AR-28 |
| Helper modules | `codeops_deliver.py`, `codeops_deliver_workspace.py`, plan-discovery extension; ordinary feature-code justification | AR-29 |

## Acceptance Criteria

RD-13 owns AC-1 … AC-18. This plan adds no product acceptance criteria. Plan-local verification is
recorded in [07-testing-strategy.md](07-testing-strategy.md), including that every RD-13 AC is
mapped to a deterministic suite or a documented recorded-sandbox check.
