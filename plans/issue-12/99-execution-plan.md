# Execution Plan: Deliver Finish Restore

> **Plan**: [Index](00-index.md)
> **Implements**: gh:12
> **CodeOps Artifact Schema**: 1
> **Progress**: 8/8 tasks (100%)
> **Created**: 2026-12-21 20:15

## Task Rules

- Mark each task `[x]` only after its verification passes and evidence is recorded.
- Mark a blocked task `[!]` with a short `Blocked:` note; never leave partial `[x]` work.
- Commit each verified task or session through the git-commit workflow with `Refs: #12`.
- Update progress as tasks finish: refresh the Progress header and Last Updated stamp (only `[x]`
  counts as complete).

## Implementation Phases

| Phase | Title | Tasks |
| ----- | ----- | ----- |
| 1 | Deliver finish restore | 8 |

---

## Phase 1: Deliver finish restore

> **Phase baseline tree**: `e9a3e7e85d8cc2cad1fa523b18df0ee63941b6ae` (strict scope)
> **Expected modification set** (strict scope): `skills/deliver/SKILL.md`, `scripts/deliver-skill-entry-content.spec.test.mjs`, `scripts/deliver-skill-finish-content.spec.test.mjs`, `scripts/deliver-skill-content.impl.test.mjs`, `CHANGELOG.md`, `plans/00-roadmap.md`, `plans/issue-12/**`, `codeops/file-size-decisions.md` (possible)
> **Reasoning**: low — bounded documentation and content-test change

### Step 1.1: Specification Tests

**Reference**: 03-01 §Implementation Details · 07-testing-strategy.md ST-74..ST-75 · AR #2, #3, #4
**Objective**: Pin the corrected restore command, finish-step ordering, report branch identity, and dirty/null guards before changing the skill.

- [x] 1.1.1 [spec-author] Update the restore assertion in `scripts/deliver-skill-entry-content.spec.test.mjs` and add ST-74 and ST-75 assertions in `scripts/deliver-skill-finish-content.spec.test.mjs` ✅ (completed: 2026-12-21 20:16; entry and finish spec assertions added)
- [x] 1.1.2 Run the specification tests and confirm the updated assertions fail (red phase) — `node --test scripts/deliver-skill-entry-content.spec.test.mjs scripts/deliver-skill-finish-content.spec.test.mjs` ✅ (completed: 2026-12-21 20:16; red confirmed: 3 expected failures)

**Deliverables**:
- [ ] Updated entry restore assertion and new ST-74/ST-75 assertions
- [ ] Recorded red-phase evidence

### Step 1.2: Implementation

**Reference**: 03-01 §Implementation Details · AR #1..AR #6
**Objective**: Correct the §4 command, make the finish restore step explicit and ordered correctly, and satisfy the spec assertions.

- [x] 1.2.1 Update `skills/deliver/SKILL.md` §4 and §10 with the `--root .` restore command, clean-tree restore step, ordering, report branch identity, and dirty/null guard (AR-2, AR-3) ✅ (completed: 2026-12-21 20:16; skill §4/§10 updated)
- [x] 1.2.2 Run the specification tests and confirm the entry, ST-74, and ST-75 assertions pass (green phase) — `node --test scripts/deliver-skill-entry-content.spec.test.mjs scripts/deliver-skill-finish-content.spec.test.mjs` ✅ (completed: 2026-12-21 20:16; spec green; task verify 17 pass)

**Deliverables**:
- [ ] Finish-step wording in `skills/deliver/SKILL.md`
- [ ] Recorded green-phase evidence

### Step 1.3: Implementation Tests & Hardening

**Reference**: 03-01 §Implementation Details · 07-testing-strategy.md §Implementation Tests · AR #4, #1, #3, #5
**Objective**: Cover section-scoped consistency, release notes, roadmap linkage, and the full gate.

- [x] 1.3.1 Add the section-10 restore consistency assertion in `scripts/deliver-skill-content.impl.test.mjs` ✅ (completed: 2026-12-21 20:16; impl assertion added; task verify 18 pass)
- [x] 1.3.2 Update `CHANGELOG.md` with the Unreleased fix entry ✅ (completed: 2026-12-21 20:17; Unreleased fix entry added; task verify 18 pass)
- [x] 1.3.3 Confirm `plans/00-roadmap.md` retains the existing T-21 issue-built plan row and link (R4, AR-5) ✅ (completed: 2026-12-21 20:17; T-21 row links plans/issue-12/00-index.md)
- [x] 1.3.4 Run the full gate and confirm all checks pass — `npm run verify` ✅ (completed: 2026-12-21 20:20; full verify 1968 pass, version 5.2.0)

**Deliverables**:
- [ ] Implementation test addition
- [ ] Release-note and roadmap updates
- [ ] Full gate passing

**Test slices**: `content.guidance` task tier runs all three content test files; release gate is the
full suite (`npm run verify`).
**Task verify**: `node --test scripts/deliver-skill-entry-content.spec.test.mjs scripts/deliver-skill-finish-content.spec.test.mjs scripts/deliver-skill-content.impl.test.mjs`
**Verify (gate)**: `npm run verify`

---

## Dependencies

```
Phase 1
```

---

## Success Criteria

- [ ] R1: §4 and §10 name the `--root .` restore call after follow-up/PR handling (including
  `stopped`) and before report/outcome, gated on `restoreOriginal`, non-null `originalBranch`,
  and a clean worktree; report/status branch stays `codeops/issue-N`.
- [ ] R2: §10 forbids restore on a dirty tree or null `originalBranch`; helper and reason catalog
  remain unchanged and pass.
- [ ] R3: the updated entry restore assertion, ST-74/ST-75, and the section-scoped impl assertion
  pass; no new test file or map entry.
- [ ] R4: `CHANGELOG.md` and `plans/00-roadmap.md` record the fix and plan T-21.
- [ ] `npm run verify` passes at plan completion.
