# Requirements: setup-repo and Repository Configuration (RD-08)

> **Document**: 01-requirements.md
> **Parent**: [Index](00-index.md)
> **Source**: [RD-08](../../requirements/RD-08-setup-repo-and-config.md) — the OWNING requirements doc

## Scope of this plan (delta view)

### In this plan
- RD-08 FR-1 … FR-13 and AC-1 … AC-12.
- FR-10's whole-file validation and byte-preserving write (AC-6, AC-7), with the repair path for a
  malformed `repo` section (AR #31, #52).
- FR-7/FR-8's `repo` schema section, including the patterns and the shared validator keywords
  (AR #4, #24, #50).
- FR-12's offer and the FR-2 hint, including the `setup-codeops` dry-run/no-op behavior
  (AR #35, #53).
- The integration corrections the coverage hunt proved necessary: the RD-07 doctor `repo`
  validation and permission row, the read-only `--host`/`--remote`/`--ignore-repo-config` flags,
  the `discovery-toggle` validation bridge, the scaffold preservation, the migration layout
  correction, and the layout mapping owner (AR #19, #20, #22, #41, #43, #44, #49, #52).

### Deferred / out of this plan
- RD-09 issue capture, RD-10 the issues skill, RD-11 CI watching, the dashboard.
- Azure label and pipeline setup (4.1.0).
- Team-wide auto-create consent.
- A local issue store or offline queue.

## Plan-local decisions

| Decision | Chosen | AR Ref |
| -------- | ------ | ------ |
| Config helper | New `scripts/codeops_config.py` importing the sibling validator | AR #2 |
| Schema | Closed `repo` object; `pattern`/`maxLength`; unknown keywords rejected | AR #4 |
| Write | Span-preserving, validated, atomic, `unchanged` on a no-op re-run | AR #13, #48, #56 |
| Doctor | Validates `repo`; permission row checks triage/push/maintain/admin | AR #3, #44 |
| Provider flags | Read-only `--host`/`--remote`/`--ignore-repo-config` | AR #19, #20, #52 |
| Consent | Data-dir `repo/auto-create.json`, issue-repository key, fail-closed | AR #7, #37, #38, #39 |
| Skill flow | Discover → ask gaps → preview → write → approved labels | AR #8, #32 |
| Labels | RD-08 defaults; fixed colours/descriptions; pairwise distinct | AR #10, #26, #27, #54 |
| Integration | Offer on any successful run; hint once; true version note | AR #28, #35, #53 |
| Scaffold | Preserves an existing config; migration corrects `artifacts.layout` | AR #22, #43 |
| Tests | `scripts.tooling` + `content.guidance`; full gate | AR #14 |

## Acceptance Criteria

RD-08 owns AC-1 … AC-12 (see the RD). Plan-local criteria:

1. [ ] `scripts/codeops_config.py` runs on Python 3.8+ with the standard library only and imports
       the validator from the sibling adapter (AR #2).
2. [ ] A write changes bytes only inside the top-level `repo` value; a no-op re-run returns
       `unchanged` and produces no diff (AR #13, #25, #48, #56).
3. [ ] The schema and validator agree: `repo`, `pattern`, `maxLength`, and unknown-key rejection are
       tested; `doctor` validates the section (AR #4, #24, #30).
4. [ ] A malformed `repo` is repairable; any other invalid top-level value stops with the errors and
       leaves the file byte-identical (AR #31, #52).
5. [ ] GHE and the issue-remote choice are reachable through the read-only flags; a GitLab remote
       keeps the exact no-provider stop (AR #19, #20, #46).
6. [ ] The consent file is outside the repository, mode 0600, keyed by the issue repository, and a
       malformed file is never consent (AR #7, #37, #38, #39).
7. [ ] `setup-codeops` preserves an existing config, offers the step on any successful interactive
       run, and never offers on `--yes` or `--dry-run` (AR #22, #35, #53).
8. [ ] `exec-plan` and `preflight` carry the exact hint, once per session, and no hint when the
       section exists with `enabled: false` (AR #5).
9. [ ] The CHANGELOG states the true mixed-version behavior durably (AR #28, #36).
10. [ ] `codeops/test-map/content.json` runs the new content tests; `node bin/codeops-test.mjs
        check --strict` passes (AR #14).
11. [ ] `npm run verify` passes and the plan's own new files are measured at plan exit.
