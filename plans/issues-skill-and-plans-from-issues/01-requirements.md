# Requirements: The `issues` Skill and Plans From Issues

> **Document**: 01-requirements.md
> **Parent**: [Index](00-index.md)
> **Source**: [RD-10](../../requirements/RD-10-issues-skill-and-plans-from-issues.md) — the OWNING requirements document

## Scope of this plan (delta view)

### In this plan

- **RD-10 FR-1 — Rename.** Replace `skills/github-issues/` with `skills/issues/` and update every
  shipped reference. The installer removes a marker-owned `github-issues` skill before rewriting
  the marker.
- **RD-10 FR-2 — Installer cleanup.** Marker-owned removal only; a user-made directory is untouched.
- **RD-10 FR-3 — Provider-neutral calls.** Every tracker read/change goes through
  `codeops_repo.py`; no direct `gh`; exit 3 is reported and stops.
- **RD-10 FR-4/FR-6 — No opt-in / create.** Explicit requests work without the `repo` section;
  explicit `issues create` is exempt from `--capture`; the RD-09 pipeline applies.
- **RD-10 FR-5 — Overview.** Native fields first, label/body fallbacks, the seven columns, external
  marking, cap disclosure, and the RD-07 read extension.
- **RD-10 FR-7/FR-8 — Close/reopen and pending closes.** The guards apply to both modes; pending
  closes read the plan ledger, prove the merge/check state, and record outcomes.
- **RD-10 FR-9 — Untrusted text.** External marking, paraphrase, scrub, source/trust annotations,
  and no instruction-following.
- **RD-10 FR-10/FR-11 — Cluster input and grouping.** All open issues up to the bound; dashboard,
  tracking, in-flight, and security issues excluded; path → root cause → dependency precedence;
  an explicit `unclustered` bucket.
- **RD-10 FR-12/FR-13 — Tracking and hand-off.** Marker/label/title identity; parent on the
  `Tracking issue` line; link rollback; the `--issues` hand-off with `--tracking <ref>`.
- **RD-10 FR-14/FR-15 — make-plan input and references.** `--issues`, issue sources, canonical
  `gh:` refs, parser/migrate preservation, issue-only plans.
- **RD-10 FR-16 — Roadmap.** The `T-NN` full-plan variant in both layouts.
- **RD-10 FR-17 — Task references and closing.** `Refs:` trailers, the plan-end ledger, the
  close-check proof, `Refs #n` in the PR-ready line, and the parent-last rule.
- **RD-07 read extensions owned by RD-10.** Overview fields/filters, parent/sub-issue and
  dependency relations, `issue unlink`, and the `close-check` read.
- **RD-09 dashboard/batch revisions owned by RD-10.** Tracking identity/exclusion, `link` and
  `close completed` actions, pre-selected closes, parent-last ordering, security-issue exclusion.

### Deferred / out of this plan

- RD-11 CI watching beyond the green-check read (the plan uses a fresh `close-check`).
- RD-12 Discovery removal.
- The Azure adapter; Jira/GitLab/Bitbucket; a local issue store; a generic API passthrough.
- Optional enhancements, new provider paths, or a second roadmap row type.

## Plan-local decisions

| Decision | Chosen | AR Ref |
|----------|--------|--------|
| Dependencies included in this plan | RD-07 read extensions and RD-09 dashboard/batch revisions | AR-1, AR-2 |
| Tracking issue identity | `kind: task`, `Tracking: <plan name>`, hidden `codeops:tracking v1` marker | AR-3, AR-25 |
| Search semantics | Local normalized title/body matching | AR-4 |
| Cluster input | 1,000-bound page; targeted `issue get`; 40 full-body cap; single-issue plan; zero stop | AR-22 |
| Create contract | Infer/confirm fields; full template; exact-fingerprint trust without a label | AR-23 |
| Pending closes | Explicit mode; live+archive reader; ledger before commit; `declined`/`stale`/`blocked` | AR-24 |
| Parent role | Members in `Implements`; parent on `Tracking issue`; deterministic lookup; marker preservation | AR-25 |
| Hand-off interface | `make-plan --issues <members>` plus `--tracking <ref>`; the parent is never a member | AR-25 |
| Issue provenance | `## Issue sources` table + inline citations | AR-26 |
| T-NN row | Full-plan variant in both layouts; per-feature/flat numbering; title with refs | AR-27 |
| Dependencies | Native blocked-by → sub-issues → body markers; dependents close first | AR-28 |
| Close proof | PR column + issue-repository default-branch/merge-commit checks | AR-29 |
| Consent | `Refs #n`; foreign refs rejected; per-close confirmation | AR-30 |
| Security issues | Excluded from overview/cluster/plan; count only | AR-31 |
| Verification | Task gate per task; phase gate per phase; `npm run verify` at completion | AR-5 |

## Acceptance Criteria

The RD-10 acceptance criteria are the feature oracle and are not restated here. This plan adds:

1. [ ] All RD-10 AC-1 … AC-16 pass with fake-`gh`/fake-`git` fixtures and the content tests.
2. [ ] The RD-07 read extensions and RD-09 dashboard/batch revisions pass their own new cases
       without regressing the existing adapter, capture, installer, parser, or roadmap suites.
3. [ ] `node bin/codeops-test.mjs run --gate task --baseline HEAD` passes per task and
       `npm run verify` passes at completion.
4. [ ] The plan's `Wiring (M)` surfaces are updated together: skills, shared protocols, adapter,
       parser/migrate, roadmap, installer, README, CHANGELOG, and tests.
