# Preflight and Split Capture: issue-capture

> **Document**: 03-03-preflight-and-split.md
> **Parent**: [Index](00-index.md)

## Overview

Preflight and the standalone `assess-file-size` split are the two capture points outside exec-plan.
Preflight records deferred audit findings; a split records the debt left by a file that stays whole
or waits for a split. Both link to `_shared/issue-capture.md`; neither restates the protocol.

## Architecture

### Current architecture
`skills/preflight/SKILL.md` audits an artifact and `skills/preflight/report-format.md` persists
findings, rulings, and the re-scan path. `skills/assess-file-size/SKILL.md` returns a verdict and
offers a mini-plan for a split; it has no capture step.

### Proposed changes
- `skills/preflight/SKILL.md`: add the capture step after the findings are ruled.
- `skills/preflight/report-format.md`: append the two candidate sections at the end of the report;
  define the re-scan stability rule.
- `skills/assess-file-size/SKILL.md`: after the split preview, offer the tech-debt candidate when
  `repo.enabled` is true; show an immediate one-line batch.

## Implementation details

### Preflight capture

1. After the user has ruled the findings, select only the findings marked **deferred** that name a
   repository defect with `file:line` evidence. An accepted-risk finding, an optional suggestion, or
   a finding about the audited document itself is not a candidate.
2. Map the finding's dimension to a kind: correctness/consistency/behavior → `bug`;
   completeness/integration/scope → `gap`; maintainability/standards → `tech-debt`; a process or
   format chore → `task`. Severity follows the finding.
3. Build the candidate with the hand-off template; the **Where found** line names the preflight run
   and the audited artifact; the **Evidence** line uses the finding's `file:line`.
4. Append the two sections at the **end** of the report, after the findings and the resolution
   ledger:

   ```markdown
   ## Issue candidates
   | ID | Kind | Severity | Fingerprint | Path | State |
   |----|------|----------|-------------|------|-------|

   ## Issue candidate drafts
   ### IC-001 — …
   ```

5. Show the batch at the audit end (after the report is written); approved lines run through the
   adapter. A security finding follows 03-01 §Security and never stores a body.
6. A re-scan rewrites the report header and carries findings forward; the two candidate sections are
   keyed by fingerprint and preserved: `created #n`, `declined`, and `deferred` states survive. A
   declined candidate is not proposed again in that report.

### Standalone split

After `assess-file-size` presents a split preview (or a user declines the split and the verdict is
recorded keep-whole), the skill:

1. Checks `codeops/codeops.json` for `repo.enabled: true`; when off, no candidate and no offer.
2. Offers one `tech-debt` candidate: the file, the measured size, the split preview, and the reason
   it was left as debt. A declined split is still evidence of debt; a deferred split is a candidate
   for the follow-up.
3. Shows an immediate one-line batch (the split is a standalone event, not a plan phase). Approval
   creates the issue through the adapter; a decline is session-local.
4. Inside a plan, the candidate goes to that plan's ledger and the normal batch timing applies.

### Errors

| Error case | Handling |
|------------|----------|
| Preflight finding has no `file:line` | Not a candidate; the finding stays an audit note |
| Report re-scan sees an old candidate section | Preserve rows by fingerprint; never duplicate |
| `repo.enabled` is off | No offer; no provider call |
| The split is declined and recorded keep-whole | Offer the debt candidate; the verdict stays keep-whole |
| Security finding in preflight | Immediate offer; no report body; count only |

## Testing requirements

- Content: the preflight qualification and kind map, the report section placement, the re-scan
  stability rule, and the split offer/gate.
- Adapter composition: a preflight report candidate's create/close calls are covered by the shared
  protocol composition cases; the split path reuses create.
