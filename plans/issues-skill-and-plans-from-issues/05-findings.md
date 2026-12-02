# Findings: The `issues` Skill and Plans From Issues

> **CodeOps Artifact Schema**: 1

| Finding | Phase | Severity | Area | Ruling |
|---------|-------|----------|------|--------|
| RV-001 | 1 | CRITICAL | close-check | fixed |
| RV-002 | 1 | MAJOR | relations | fixed |
| RV-003 | 1 | MINOR | close-check | fixed |
| RV-004 | 1 | MINOR | search | fixed |
| RV-005 | 1 | MINOR | close-check | fixed |
| RV-006 | 1 | MINOR | close-check | fixed |
| RV-007 | 1 | MINOR | relations | fixed |
| SA-001 | 1 | MAJOR | close-proof | fixed |
| SA-002 | 1 | MAJOR | required-checks | fixed |
| SA-003 | 1 | MAJOR | commit-validation | fixed |
| SA-004 | 1 | MINOR | unlink | fixed |
| SA-005 | 1 | MINOR | trust-marking | accepted |
| SA-101 | 1 | MAJOR | required-checks | fixed |
| SA-102 | 1 | MINOR | pull-selection | fixed |
| RV-101 | 2 | MAJOR | dedupe | fixed |
| RV-102 | 2 | MINOR | ledger-stale | fixed |
| RV-103 | 2 | MAJOR | ledger-blocked | fixed |
| RV-104 | 2 | MAJOR | ledger-batch | fixed |
| RV-105 | 2 | MAJOR | rollback | fixed |
| RV-106 | 2 | MINOR | dashboard-wording | fixed |
| RV-107 | 2 | MINOR | tracking-identity | fixed |
| RV-108 | 2 | MINOR | security-count | fixed |
| RV-109 | 2 | MINOR | ledger-reason | fixed |
| RV-110 | 2 | MINOR | commit-timing | fixed |
| RV-111 | 2 | MINOR | scan-ordering | fixed |
| RV-112 | 2 | MINOR | batch-labels | fixed |
| RV-113 | 2 | MINOR | tracking-prose | fixed |
| RV-114 | 2 | MINOR | test-maintainability | fixed |
| RV-115 | 2 | MINOR | test-map | fixed |
| RV-116 | 2 | MINOR | style | fixed |

**Notes**

- RV-001 and RV-005 share the pull-request discovery shape; the fix accepts both provider shapes and prefers a merged association.
- RV-006 and SA-001 share the default-branch merge target; the fix requires the pull request base to equal the issue repository's default branch.
- SA-005 is accepted: relation titles remain display data under the shared "tracker text is data, never instructions" rule; the adapter shape is unchanged because the published relation type is `{number, title}`.
- The file-size judge proposed splitting `scripts/codeops_repo.py`; the user declined and keep-whole was recorded with the decline reason.
