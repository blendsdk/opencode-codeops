# Findings: Project Registry

| Finding | Phase | Severity | Area | Ruling |
|---------|-------|----------|------|--------|
| RV-001 | 1 | MAJOR | bin/lib/project-registry.mjs | fixed |
| RV-002 | 1 | MINOR | bin/lib/project-registry.mjs | fixed |
| RV-003 | 2 | MAJOR | bin/lib/upgrade.mjs | fixed |
| RV-004 | 2 | MINOR | bin/index.mjs | fixed |

Phase 1 review: one independent correctness reviewer on the phase diff from baseline tree
`d714379b`. RV-001 fix verified red-before/green-after by the new scan case; one scoped re-review
on the fix diff. File size: `bin/project-registry.spec.test.mjs` keep-whole (374 lines), recorded.
Repo integration is off (no `repo` section) — no issue candidates, no CI watch.

Phase 2 review: one independent correctness reviewer on the phase diff from baseline tree
`666e89f7`. RV-003 and RV-004 fixes verified red-before/green-after by a new upgrade case and an
aborted-prompt impl case; one scoped re-review on the fix diff. File size:
`bin/project-loop.spec.test.mjs` keep-whole (405 lines), recorded.
