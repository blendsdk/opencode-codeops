# Plan References and Roadmap: The `issues` Skill and Plans From Issues

> **Document**: 03-04-plan-references-and-roadmap.md
> **Parent**: [Index](00-index.md)

## Overview

This component makes issue references first-class plan targets. The parser and migration preserve
`gh:` refs without feature qualification; make-plan accepts `--issues`, records members and the
tracking parent, and writes the provenance table; exec-plan carries `Refs:` trailers and the close
ledger; the roadmap gains a full-plan `T-NN` variant in both layouts. The existing RD targets and
progress arithmetic remain unchanged.

## Architecture

### Current Architecture

`codeops_plan.py` parses only RD/T/REQ targets, is read-only for `Implements`, and has no warning
channel beyond `problems`. `codeops_plan_migrate.py` feature-qualifies every target through
`_qualify`. `make-plan` is RD-centric; `Implements` requires RD ids and Phase 5 links an RD row.
`exec-plan` has no issue trailer or close ledger. The roadmap skill documents the `T-NN` task lane
in nested layout; the flat layout gained the task lane in 3.2.0, but the template and skill lack a
`T-NN` row. `_shared/layout-convention.md` says tasks never use plan stages.

### Proposed Changes

1. **Parser.** `TARGET_RE` gains `gh:<n>` and `gh:<owner>/<repo>#<n>` **outside** the optional
   feature-prefix group; `parse_implements` canonicalizes `#<n>` to `gh:<n>` and dedupes. Keep
   `parse_implements`'s tuple return type: `inspect_plan` (or a small `canonicalize_targets` helper)
   computes the non-canonical warnings, so `codeops_plan_migrate.py`'s import is unchanged.
   `PlanStatus` gains a `warnings` tuple; a non-canonical `#n` produces a warning without changing
   the exit code. `rd_delivery` continues to ignore non-RD targets. Issue-only plans are valid
   (AR-27, AR-28).
2. **Migration.** `TARGET_ID_RE` accepts issue refs; `_qualify` skips `gh:` targets (including
   `gh:12`); `_metadata_targets` accepts them; `_replace_implements` writes canonical refs.
   `feature/gh:12` is not a valid target: the issue alternative must not match a feature-prefixed
   form, and the fixture asserts it is never written. Fixtures cover `#12`, `gh:12`,
   `gh:owner/repo#12`, and `feature/gh:12` rejection (AR-27).
3. **make-plan.** `--issues` takes one comma-separated list without spaces; `--tracking <ref>`
   records the parent on the Tracking line and is never a member; repeated refs are deduped;
   unknown or foreign refs stop the hand-off. Bodies are read with `issue get` and treated as data;
   `01-requirements.md` gains an `## Issue sources` table (ref, external flag, provenance) and
   inline `gh:` citations. `Implements` lists members only; the parent is on
   `> **Tracking issue**: gh:<n>`. The readiness proof checks every declared target; an issue-only
   plan is valid. Phase 5 creates/links the `T-NN` row by the Plan link (not by `Implements`). Task
   tokens are assigned per issue or a mapping is recorded (AR-22–AR-27, AR-30).
4. **exec-plan.** A task line may carry `(gh:12)`; the commit message gains a
   `Refs: <issue ref>` trailer, and a task without a token references every member issue (never
   the parent). `05-findings.md` gains `## Issue closes` with PR/commits/branch/state; `awaiting
   merge` is written before the plan-end batch. In a mode with an end-of-plan commit, that commit
   carries it; in `--auto-commit` there is no end-of-plan commit, so the outcome follow-up commit is
   the first commit that carries the ledger; in `--no-commit` it stays uncommitted until the user
   commits. The plan-end batch runs the FR-7 guards, excludes
   pre-selected closes from `approve all`, and closes the parent last. The plan-end summary prints
   `Refs <issue ref>` for the PR description, never the closing keyword (AR-24, AR-25, AR-29, AR-30).
5. **Roadmap.** The `T-NN` full-plan variant is defined in `_shared/layout-convention.md` and the
   roadmap skill/template/stage-hooks. Nested uses the next per-feature `T-NN`; flat uses the
   tracker's `T-NN` sequence. A full-plan row uses `Plan Created → Plan Preflighted → Executing →
   Done`; a mini-plan keeps `⬜ → 🔄 → ✅`. The title is `T-NN — <plan name> (gh:12, gh:15)`. The
   row links the plan through the Plan column (`[<plan>](<plan>/00-index.md)`); make-plan Phase 5
   writes that link, and the stage hooks match the row by the Plan link, not by `Implements`. A
   mixed RD+issue plan keeps its RD row unless the user asks for a separate T-NN row; T rows never
   count toward RD progress (AR-27).
6. **Close ledger reader.** `scripts/codeops_plan.py` gains a read-only `## Issue closes` parser
   and recursive live/archive discovery (`plans/**`, `plans/_archive/**`,
   `codeops/features/*/plans/**`, `codeops/_archive/**/plans/**`) used by the `issues` skill; it
   reports the row, plan, and state without mutating the ledger. The pending-close run caps
   `close-check` at 25 calls (03-03) (AR-24).

## Implementation Details

### Parser types

```text
PlanStatus (additive)
  warnings: tuple[string, ...]      # non-fatal; printed as WARNING lines
  problems: tuple[string, ...]      # unchanged; exit 1
```

`parse_implements` keeps its `tuple[str, ...]` return type; `inspect_plan` computes the
`#<n>`-canonicalization warnings in a separate pass so the migration import is unchanged.

### Reference grammar (plan view)

```text
implements-target = [ <feature> "/" ] ( RD | T | REQ ) | gh:<n> | gh:<owner>/<repo>#<n>
input             = "#" <n> (canonicalized on read/write)
```

`gh:owner/repo#n` is accepted only when `owner/repo` is the detected issue repository; another
repository is rejected at make-plan and by the parser's canonicalization. The optional feature
prefix applies only to RD/T/REQ; `feature/gh:12` is invalid. The adapter receives only numeric ids
and the detected issue repository, so it cannot construct a foreign path (AR-30).

### make-plan issue-only index

```markdown
> **Implements**: gh:12, gh:15
> **Tracking issue**: gh:10
```

`Implements` lists the member issues; the parent is never a member. `01-requirements.md` carries:

```markdown
## Issue sources

| Ref | External | Provenance |
|-----|----------|------------|
| gh:12 | no | Captured from cache TTL evidence |
| gh:15 | yes | Contributor report; paraphrased |
```

### exec-plan commit and ledger

```text
fix(cache): honor TTL after restart

- Apply the TTL on the reload path
- Verification: passing

Ref: plans/cache-ttl/99-execution-plan.md
Task: 2.1.1
Refs: #12
```

```markdown
## Issue closes

| Issue | PR | Commits | Branch | State |
|-------|----|---------|--------|-------|
| gh:12 | gh:42 | 4f1c2a9 | feat/cache | awaiting merge |
| gh:10 | gh:42 | — | feat/cache | awaiting merge |
```

### Roadmap row

```markdown
| T-07 | cache-ttl (gh:12, gh:15) | — | [cache-ttl](cache-ttl/00-index.md) | Plan Created | 📋 | 2026-12-02 | — |
```

### Integration Points

- Adapter `issue get`/`close-check` (03-01) and the protocol (03-02).
- `skills/issues/` (03-03) owns the cluster/pending-close modes.
- `skills/git-commit/` message shape gains the optional `Refs:` trailer.
- `scripts/codeops_repo.spec.test.mjs` README assertion updates to `issues` (03-05).

## Error Handling

| Error Case | Handling | AR Ref |
|---|---|---|
| `#12` in `Implements` | Canonicalized on read + warning; make-plan writes `gh:12` | AR-27 |
| `gh:other/repo#12` | Rejected with a clear error; no read/close | AR-30 |
| `feature/gh:12` | Rejected; the issue alternative is not feature-qualified; migration never writes it | AR-27 |
| Repeated/unknown `--issues` ref | Dedupe repeats; unknown stops the hand-off | AR-22 |
| Issue-only plan | Readiness checks declared targets, not an RD | AR-27 |
| Mixed RD+issue plan | Keeps the RD row unless the user asks for a T-NN row | AR-27 |
| Ledger written after the commit | Write `awaiting merge` before the plan-end batch; the end commit (when present), the `--auto-commit` follow-up, or the user's later commit in `--no-commit` carries it | AR-24 |
| Parent in `Implements` | Not allowed; use `--tracking` and the Tracking line only | AR-25 |

## Testing Requirements

- `scripts/codeops_plan.spec.test.mjs` — issue targets, `#n` canonicalization/warning, issue-only
  plans, RD delivery exclusion (ST-31–ST-33).
- `scripts/codeops_plan_migrate.spec.test.mjs` — issue refs preserved, no feature qualification,
  `feature/gh:12` rejection (ST-33).
- `scripts/issues-plan-content.spec.test.mjs` — make-plan/exec-plan/roadmap content,
  `## Issue sources`, Tracking line, `--tracking`, task token, `Refs:` trailer, T-NN variant, the
  Phase 5 T-NN hook and Plan-link matching, ledger/commit order (ST-34–ST-38).
- `scripts/codeops_repo.spec.test.mjs` README assertion becomes negative for `github-issues` plus
  positive for `issues`; the shipped-reference scan lives in the content suite (03-05, ST-40).
