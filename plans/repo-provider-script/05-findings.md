# Findings Ledger: Repo Provider Script

| Finding | Phase | Severity | Area | Ruling |
|---------|-------|----------|------|--------|
| SA-001 | 1 | MAJOR | scrub/credentials | fixed |
| SA-002 | 1 | MINOR | scrub/vocabulary | fixed |
| SA-003 | 1 | MINOR | error-mapping | fixed |
| SA-004 | 1 | MINOR | scrub/result | fixed |
| SA-005 | 1 | MINOR | scrub/path | fixed |
| SA-006 | 1 | MINOR | pagination-bound | fixed |
| SA-007 | 1 | MINOR | payload-bound | fixed |
| SA-008 | 1 | MINOR | scrub/location | fixed |
| SA-009 | 1 | MINOR | fingerprint/unicode | fixed |
| SA-010 | 1 | MINOR | scrub/offsets | fixed |
| SA-011 | 1 | MINOR | scrub/quoted-value | fixed |
| RV-001 | 1 | MAJOR | error-mapping | fixed |
| RV-002 | 1 | MAJOR | error-mapping | fixed |
| RV-003 | 1 | MAJOR | scrub/vocabulary | fixed |
| RV-004 | 1 | MAJOR | search-cap | fixed |
| RV-005 | 1 | MAJOR | allowlist/refs | fixed |
| RV-006 | 1 | MINOR | host-mismatch | fixed |
| RV-007 | 1 | MINOR | doctor/branch | fixed |
| RV-008 | 1 | MINOR | push-remote | fixed |
| RV-009 | 1 | MINOR | doctor/degraded | fixed |
| RV-010 | 1 | MINOR | scrub/result | fixed |
| RV-011 | 1 | MINOR | scrub/url | fixed |
| RV-012 | 1 | MINOR | search/transform | fixed |
| RV-013 | 1 | MINOR | global-flags | fixed |
| RV-014 | 1 | MINOR | schema/types | fixed |
| RV-015 | 1 | MINOR | dead-surface | fixed |
| RV-016 | 1 | MINOR | temp-root | fixed |
| RV-017 | 1 | MINOR | plan-bookkeeping | fixed |
| RV-018 | 3 | MAJOR | required-checks/matching | fixed |
| RV-019 | 3 | MAJOR | pipeline/pagination | fixed |
| RV-020 | 3 | MAJOR | required-checks/supersession | fixed |
| RV-021 | 3 | MAJOR | scrub/offset-performance | fixed |
| RV-022 | 3 | MAJOR | log/control-characters | fixed |
| RV-023 | 3 | MINOR | run-state | fixed |
| RV-024 | 3 | MINOR | watch/warnings | fixed |
| RV-025 | 3 | MINOR | log/full-flag | fixed |
| RV-026 | 3 | MINOR | api-raw/retries | fixed |
| RV-027 | 3 | MINOR | error-containment | fixed |
| RV-028 | 3 | MINOR | log/header-scrub | fixed |
| RV-029 | 3 | MINOR | standards-bundle | fixed |
| RV-030 | 3 | MINOR | branch-resolution | fixed |
| RV-031 | 3 | MINOR | log/caps | fixed |
| SA-012 | 3 | MAJOR | scrub/performance | fixed |
| SA-013 | 3 | MAJOR | log/control-characters | fixed |
| SA-014 | 3 | MINOR | error-containment | fixed |
| SA-015 | 3 | MINOR | archive/bounds | fixed |
| RV-032 | 3 | MAJOR | pipeline/display-cap | fixed |
| RV-033 | 3 | MINOR | log/header-controls | fixed |
| RV-034 | 3 | MAJOR | log/strip-order | fixed |
| RV-035 | 3 | MINOR | checks/pagination | fixed |
| RV-036 | 3 | MINOR | log/carriage-return | fixed |
| RV-037 | 3 | MINOR | scrub/nested-edits | fixed |
| RV-032P | 2 | MAJOR | comment/retry-scan | fixed |
| RV-033P | 2 | MAJOR | close/comment-retry | fixed |
| RV-034P | 2 | MAJOR | pin/endpoint | fixed |
| RV-035P | 2 | MAJOR | duplicate/comment-follow | fixed |
| RV-036P | 2 | MINOR | state-reason | fixed |
| RV-037P | 2 | MINOR | advisory/identity | fixed |
| RV-038P | 2 | MINOR | create/match | fixed |
| RV-039P | 2 | MINOR | issue-read/pr-filter | fixed |
| RV-040P | 2 | MINOR | link/pagination | fixed |
| RV-041P | 2 | MINOR | duplicate/warning | fixed |
| RV-042P | 2 | MINOR | update/idempotency | fixed |
| RV-043P | 2 | MINOR | advisory/precheck-hint | fixed |
| RV-044P | 2 | MINOR | search/empty-needle | fixed |
| RV-045P | 2 | MINOR | duplication | fixed |
| SA-016 | 2 | MAJOR | advisory/marker | fixed |
| SA-017 | 2 | MINOR | comment/retry-cap | fixed |
| SA-018 | 2 | MINOR | allowlist/dot-segments | fixed |
| SA-019 | 2 | MINOR | link/pagination | fixed |

The Phase 1 security audit's single major finding was the quoted-credential bypass in the scrub
detector (SA-001); the eight minor findings were adjacent robustness defects in the same choke
point. All nine are corrected by the follow-up commit that adds the quoted-value and hyphenated
carrier rules, the rate-limit precedence, the credential-only scrub flag, `file://` path rewriting,
the label and payload bounds, original-text match offsets, and Unicode title normalization.
