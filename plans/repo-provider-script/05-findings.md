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

The Phase 1 security audit's single major finding was the quoted-credential bypass in the scrub
detector (SA-001); the eight minor findings were adjacent robustness defects in the same choke
point. All nine are corrected by the follow-up commit that adds the quoted-value and hyphenated
carrier rules, the rate-limit precedence, the credential-only scrub flag, `file://` path rewriting,
the label and payload bounds, original-text match offsets, and Unicode title normalization.
