# Findings: Project Registry

| Finding | Phase | Severity | Area | Ruling |
|---------|-------|----------|------|--------|
| RV-001 | 1 | MAJOR | bin/lib/project-registry.mjs | fixed |
| RV-002 | 1 | MINOR | bin/lib/project-registry.mjs | fixed |

Phase 1 review: one independent correctness reviewer on the phase diff from baseline tree
`d714379b`. RV-001 fix verified red-before/green-after by the new scan case; one scoped re-review
on the fix diff. File size: `bin/project-registry.spec.test.mjs` keep-whole (374 lines), recorded.
Repo integration is off (no `repo` section) — no issue candidates, no CI watch.
