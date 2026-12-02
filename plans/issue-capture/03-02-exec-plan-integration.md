# Exec-Plan Integration: issue-capture

> **Document**: 03-02-exec-plan-integration.md
> **Parent**: [Index](00-index.md)

## Overview

Exec-plan owns the capture points, the ledger sections, the batch timing per commit mode, the
TODO/FIXME rewrite, and the summary lines. It links to `_shared/issue-capture.md` for every rule; it
does not restate the protocol.

## Architecture

### Current architecture
`skills/exec-plan/SKILL.md` routes the per-task loop; `execution-protocol.md` owns the phase order
(file-size check → quality step → techdocs) and the wrap-up; `commit-modes.md` owns the three commit
modes. The findings ledger is created lazily for review findings.

### Proposed changes
Three documentation edits:
- `skills/exec-plan/SKILL.md`: add a short issue-capture section with the protocol link, the capture
  points, and the batch summary requirement.
- `.opencode/skills/exec-plan/execution-protocol.md`: place the batch after the quality step and
  before techdocs; add the plan-end, mini-plan, and trivial-task points; the ledger sections; the
  TODO rewrite; the summary lines; the state/error rules.
- `.opencode/skills/exec-plan/commit-modes.md`: batch timing per mode and the TODO follow-up commit.

## Implementation details

### Capture points

| Point | When | Storage | Batch |
|-------|------|---------|-------|
| Full plan phase | After the quality step and any file-size split decision, before techdocs | `05-findings.md` sections | At the phase end (ask/no-commit); deferred to plan end in `--auto-commit` |
| Plan end | After the final verify and before the end-of-plan commit | same ledger | Once (all modes) |
| Mini-plan | At its single plan end, after its verify | its own `05-findings.md` | At that point |
| Trivial task | At task end, after the verify | session-only | Immediately, one line |
| Preflight | After each finding is ruled | preflight report | At the audit end |
| Standalone split | After the split preview/decision | session-only | Immediately, one line |
| `issues create` | Explicit request (RD-10) | session-only | The request is consent; RD-10 owns the skill |

The phase-end order becomes:

```text
file-size check → post-phase quality step → issue batch → techdocs → next phase
```

The batch must run **after** the quality step because a deferred review finding or a split verdict
is a primary candidate source. It runs **before** techdocs so a follow-up commit (TODO rewrite) can
join the phase's commit group.

### Ledger

The candidate table and the drafts section are appended to `05-findings.md` after the review
findings. The table is row-only (identifiers and tokens); the drafts section is prose and exempt
from the no-prose rule. A security candidate's row carries no title or body (03-01 §Security).
The sections are created lazily on the first candidate.

### Batch and commit modes

| Mode | Phase end | Plan end | Notes |
|------|-----------|----------|-------|
| ask-commit | Show the batch; approval is independent of the commit prompt | Show the batch | “Skip all, commit at end” does not change the batch timing |
| no-commit | Show the batch | Show the batch | The tracker approval is separate from git |
| auto-commit | No prompt; candidates wait | Show one batch after the final verify, before the end-of-plan commit | The batch never blocks execution |

Approved create/comment lines run immediately; the dashboard is created/regenerated as its own line.
The TODO rewrite commit is a follow-up under the active mode: in ask mode it asks, in auto-commit it
commits and pushes.

### Summary lines

The phase-end batch report and the plan-end summary add:

```text
Issues: created #12, #15; commented #9; skipped 2; previously declined #7; held privately 1; failed 0; deferred 0
```

The session summary template gains the same line. A security title or evidence never appears.

### TODO/FIXME rewrite

1. Capture the candidate with the path and the TODO text as evidence.
2. After the issue exists, rewrite the comment in the same file, preserving `TODO` or `FIXME` and
   using the exact `issue ref` output: `TODO(#12): …` or `TODO(owner/repo#12): …`.
3. Commit it as a mechanical follow-up under the active mode; it is not part of the issue-capture
   commit if a phase commit already happened.

### Error handling

| Error case | Handling |
|------------|----------|
| Provider exit 3 | The summary lists skipped candidates; no mutation |
| Rate limit | Stop the batch; the rest stay pending; the phase does not fail |
| Create timeout (exit 4) | Keep `approved`; retry idempotently on the next batch |
| A candidate is observed mid-task | Record it in the session/ledger; show it at the next batch point |
| The batch would run in a phase with no candidates | No prompt; one summary line |

## Testing requirements

- Content: the phase-end order (quality → batch → techdocs), the three commit-mode timings, the
  ledger columns/states, the TODO rewrite form, the summary strings, and the security-title rule.
- Adapter composition: the `issue ref` output on a fork and the create/comment calls the protocol
  names.
