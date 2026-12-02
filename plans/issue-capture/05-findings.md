# Findings: issue-capture

| Finding | Phase | Severity | Area | Ruling |
|---------|-------|----------|------|--------|
| RV-001 | 1 | MAJOR | _shared/issue-capture.md | fixed |
| RV-002 | 1 | MAJOR | _shared/issue-capture.md | fixed |
| RV-003 | 1 | MINOR | _shared/issue-capture.md | fixed |
| RV-004 | 1 | MINOR | _shared/issue-capture.md | fixed |
| RV-005 | 1 | MINOR | scripts/issue-capture-content.spec.test.mjs | fixed |
| RV-006 | 1 | MINOR | scripts/issue-capture-content.spec.test.mjs | fixed |
| RV-007 | 1 | MINOR | scripts/issue-capture-content.impl.test.mjs | fixed |
| RV-008 | 1 | MINOR | scripts/issue-capture-content.spec.test.mjs | fixed |
| RR-001 | 1 | MINOR | _shared/issue-capture.md | fixed |
| RR-002 | 1 | MINOR | _shared/issue-capture.md | fixed |
| RR-003 | 1 | MINOR | plans/issue-capture/05-findings.md | fixed |
| RV-001 | 2 | MAJOR | scripts/issue-capture-content.spec.test.mjs | fixed |
| RV-002 | 2 | MAJOR | scripts/issue-capture-content.spec.test.mjs | fixed |
| RV-003 | 2 | MINOR | skills/exec-plan/execution-protocol.md | fixed |
| RV-004 | 2 | MINOR | skills/exec-plan/SKILL.md | fixed |
| RV-005 | 2 | MINOR | skills/exec-plan/execution-protocol.md | fixed |
| RV-006 | 2 | MINOR | .opencode/skills/exec-plan | fixed |
| RV-007 | 2 | MINOR | scripts/issue-capture-content.impl.test.mjs | fixed |
| RV-008 | 2 | MINOR | scripts/issue-capture-content.impl.test.mjs | fixed |
| RV-009 | 2 | MINOR | skills/exec-plan/execution-protocol.md | fixed |
| RV-010 | 2 | MINOR | scripts/issue-capture-content.spec.test.mjs | fixed |
| RR-001 | 2 | MINOR | plans/issue-capture/05-findings.md | fixed |
| RV-001 | 3 | MAJOR | skills/preflight/SKILL.md | fixed |
| RV-002 | 3 | MINOR | skills/assess-file-size/SKILL.md | fixed |
| RV-003 | 3 | MINOR | skills/preflight/SKILL.md | fixed |
| RV-004 | 3 | MINOR | skills/preflight/report-format.md | fixed |
| RV-005 | 3 | MINOR | skills/preflight/report-format.md | fixed |
| RV-006 | 3 | MINOR | scripts/issue-capture-content.impl.test.mjs | fixed |
| RV-007 | 3 | MINOR | scripts/issue-capture-content.spec.test.mjs | fixed |
| RV-001 | 4 | MAJOR | scripts/codeops_repo.spec.test.mjs | fixed |
| RV-002 | 4 | MINOR | scripts/codeops_repo.spec.test.mjs | fixed |
| RV-003 | 4 | MINOR | scripts/codeops_repo.spec.test.mjs | fixed |
| RV-004 | 4 | MINOR | scripts/codeops_repo.spec.test.mjs | fixed |
| RV-005 | 4 | MINOR | scripts/codeops_repo.spec.test.mjs | fixed |
| RV-006 | 4 | MINOR | plans/issue-capture/99-execution-plan.md | fixed |

Phase 1: RV-001 and RV-002 were resolved under `--auto-design` (root invocation `ep-issue-capture-20261202-1`): RV-001 aligns the protocol with RD-08 AC-1, and RV-002 restores the trivial-task point and the commit-mode split. No finding was waived.

Phase 1: The scoped re-review of the fix diff kept RV-001 and RV-004 open and raised RR-001…RR-003. The residuals were closed in the follow-up fix and verified by the full gate; per the one-re-review cap, no third review was run.

Phase 2: RV-001, RV-002, and RR-001 were resolved under `--auto-design` (same root invocation); the scoped re-review resolved all ten findings. No finding was waived.

Phase 3: RV-001 was resolved under `--auto-design` as AR #22 (Deferred follow-up vs pure accepted risk). The scoped re-review kept it open on the Discovery path; that residual was closed in the follow-up and verified by the full gate. Per the one-re-review cap, no third review was run.

Phase 4: RV-001 was resolved under `--auto-design`; the ST-19 injection check now proves the body travels in the body file and never in argv. The other five findings were test-strength and bookkeeping corrections.
