# RD-06: File-Size Judge

> **Document**: RD-06-file-size-judge.md
> **Status**: Review
> **Created**: 2026-12-01
> **Project**: opencode-codeops
> **Depends On**: —
> **CodeOps Artifact Schema**: 1

---

## Feature Overview

The coding standards that the plugin injects into every request tell agents to "split files before
~700 lines (aim for 200–500)". Agents read that as a rule and split files mechanically when they
cross the line, even when the file holds one cohesive concern. The split then adds indirection,
exports internals that should stay private, and spreads one flow across several files — the kind
of complexity that later needs refactoring, which is exactly what CodeOps is meant to prevent.

This feature turns file size into a **signal**. Crossing a size threshold starts an assessment, not
a split. A new `assess-file-size` skill decides `keep-whole` or `split` from evidence (concerns,
reasons to change, coupling, complexity, and change history) and records the verdict where later
sessions and teammates see it. make-plan and exec-plan call the judge instead of planning or
performing size-driven splits, and reviewers stop raising file size on its own.

---

## Functional Requirements

### Must Have

- [ ] **FR-1 — Standards wording.** `standards/coding-standards.md` and
      `standards/coding-standards-full.md` state that size is an assessment signal: source files
      past ~700 lines and test files past ~300 lines are assessed with `assess-file-size`; the reason
      to split is that a file holds multiple concerns. The phrases "aim for 200–500" and "700 is the
      ceiling" are removed. A file past ~1,500 lines needs a stronger, explicitly stated
      justification to stay whole. (AR #27, AR #84)
- [ ] **FR-2 — The `assess-file-size` skill.** A new skill takes one repository file and returns a
      verdict, `keep-whole` or `split`, with evidence. The user can run it on any file; make-plan
      and exec-plan run it automatically (FR-5, FR-6). (AR #28, AR #88)
- [ ] **FR-3 — Evidence.** Every verdict cites: the physical line count; the concerns found in the
      file (named, with line ranges); whether parts change or are reused independently; what a split
      would require (shared private state, exported internals, cross-file flows); structural
      complexity (deepest nesting, longest function, both with line references); and change history
      (number of commits touching the file in the last 90 days and in total, from `git log
      --follow`). (AR #28, AR #67, AR #123)
- [ ] **FR-4 — Decision criteria.** `keep-whole` when the file has one concern, its parts never
      change or get reused independently, and a split would share private state, export internals,
      or make one flow span files. `split` when the file holds several concerns, has independent
      reasons to change, or has a natural seam with a small interface. Line count alone never
      decides. (AR #28)
- [ ] **FR-5 — Split preview.** A `split` verdict names the proposed new files, the symbols that
      move to each, and the imports that result, before any file is touched. (AR #28, AR #70)
- [ ] **FR-6 — make-plan trigger.** When a plan touches an existing file that is over its
      threshold and has no current `keep-whole` row, make-plan runs the judge and records the
      verdict in the plan. Files the plan creates do not exist yet, so they are judged by the
      phase-end check (FR-7) once they exist. A plan contains a split task only when a `split`
      verdict produced it. make-plan's "anything >700 lines? plan a split" check is replaced.
      (AR #82; plan `file-size-judge` AR #2)
- [ ] **FR-7 — exec-plan trigger.** At each phase end, exec-plan measures the source and test files
      the phase changed — including pre-existing files it only touched. Any file over its threshold
      without a current `keep-whole` row goes to the judge. Markdown, documentation, and
      configuration files are not measured. (AR #83)
- [ ] **FR-8 — Verdict authority.** A `keep-whole` verdict applies automatically and appears in the
      phase summary. A `split` verdict during execution changes the plan: it follows the runtime
      deviation path — the affected task is marked `[!]`, the preview is shown, and the user approves
      the added tasks before any split happens. (AR #48, AR #86)
- [ ] **FR-9 — Standalone verdicts.** When the user runs the judge outside a plan, it reports the
      verdict and, for `split`, the preview; it then offers a `tech-debt` issue candidate (when a
      repo provider is configured, RD-09) or a mini-plan. It never splits the file itself. A
      standalone `keep-whole` is recorded like any other. (AR #85)
- [ ] **FR-10 — The registry.** Verdicts are recorded in `codeops/file-size-decisions.md` (both
      layouts), a committed Markdown file with one table: `| Path | Verdict | Reason | Lines | Date
      |`, one row per repository-relative POSIX path; the newest verdict replaces the old row.
      `Lines` is the physical line count at the time of the verdict. Only `assess-file-size` writes
      the registry. No process notes are added to the source file itself. (AR #45, AR #68, AR #87)
- [ ] **FR-11 — Re-assessment.** A `keep-whole` row stays current until the file grows by 300 or
      more lines over its recorded count, crosses 1,500 lines, or a review finding names a new
      concern in it. Then the next trigger re-judges it. (AR #46, AR #69)
- [ ] **FR-12 — Registry upkeep.** When a recorded file is renamed with `git mv`, its row follows
      the new path; when it is deleted, its row is pruned on the next assessment. (AR #86, AR #87)
- [ ] **FR-13 — Exclusions.** Generated, vendored, lock, fixture, and data files are never measured
      or judged: files whose first 20 lines contain `@generated`, files marked `linguist-generated`
      or `linguist-vendored` in `.gitattributes`, and paths matching the skill's fixed pattern list
      (lock files, `vendor/`, `node_modules/`, `dist/`, `fixtures/`, and data extensions such as
      `.json`, `.csv`, `.snap`). (AR #47, AR #123)
- [ ] **FR-14 — Reviewers.** Reviewer and auditor packets include the registry rows for the files a
      phase changed. Reviewers do not raise a finding for file size alone and honor a current
      `keep-whole`; a review that names a new concern in such a file triggers re-assessment (FR-11).
      (AR #29, AR #86)

### Should Have

- None.

### Won't Have (Out of Scope)

- Configurable thresholds or exclusion patterns — fixed skill constants (AR #87).
- Automatic splitting without user approval (AR #48).
- Measuring Markdown, documentation, or configuration files (AR #83).
- A repository-wide size scan — the judge runs per file, on demand or at a trigger.

---

## Technical Requirements

### Thresholds and constants (S)

| Constant | Value |
|---|---|
| Source file signal | ~700 physical lines |
| Test file signal | ~300 physical lines |
| Stronger-justification line | ~1,500 physical lines |
| Re-assessment growth step | +300 lines over the recorded count |
| Change-history window | last 90 days, plus total |

A test file is a file the project's test runner would collect (for example `*.test.*`,
`*.spec.*`, `test_*.py`, files under `tests/` or `__tests__/`).

### Registry format (S)

```markdown
# File-size decisions

> Written only by the `assess-file-size` skill. One row per file; the newest verdict wins.

| Path | Verdict | Reason | Lines | Date |
|------|---------|--------|-------|------|
| src/parser/expression.ts | keep-whole | One recursive-descent parser; every rule shares the token cursor | 912 | 2026-12-01 |
```

Rows are sorted by path so concurrent branches produce minimal, mergeable diffs.

### Skill output (M)

The judge reports, in this order: the file and its line count; the threshold that applied; the
evidence (FR-3); the verdict and its one-line reason; for `split`, the preview (FR-5); and where the
verdict was recorded.

### Wiring (M)

- `skills/assess-file-size/SKILL.md` — new skill, installed like every other skill.
- `skills/make-plan/SKILL.md` — the architecture check calls the judge (FR-6).
- `skills/exec-plan/execution-protocol.md` — the phase-end measurement and the deviation path for a
  `split` (FR-7, FR-8); the phase summary lists verdicts.
- `_shared/quality-profile.md` and `agent-templates/phase-reviewer.md` — the registry rows in the
  review packet and the no-size-only-finding rule (FR-14); generated agents regenerated with
  `scripts/install_agents.py`.

---

## Integration Points

### With RD-09 (Issue capture)
- A standalone `split` may become a `tech-debt` issue candidate through the capture pipeline (FR-9).

### With the existing runtime deviation path
- A mid-execution `split` uses the existing `[!]` + user decision path; no new mechanism.

---

## Scope Decisions

| Decision | Options Considered | Chosen | Rationale | AR Ref |
|----------|-------------------|--------|-----------|--------|
| Size rule | Rule / signal | Signal with assessment | Mechanical splits add complexity | AR #27, AR #84 |
| Who decides | Rule / skill / agent ad hoc | `assess-file-size` skill | One consistent, evidence-based verdict | AR #28 |
| Evidence | Lines only / + concerns / + complexity and churn | All, including complexity and churn | Size alone is a poor proxy | AR #67 |
| Where keep-whole lives | Source comment / registry | Committed registry | No process notes in code; team-visible | AR #45, AR #68, AR #87 |
| Re-assessment | Never / every time / on growth | +300 lines, 1,500, or a new concern | Avoids re-judging stable files | AR #46, AR #69 |
| Exclusions | None / generated etc. | Generated, vendored, lock, fixture, data | Those files are not hand-maintained | AR #47, AR #123 |
| Evidence parameters | — | 90-day + total history; nesting and longest function; sorted registry | Concrete, testable evidence | AR #123 |
| Authority | Automatic / approval | keep-whole automatic; split needs approval | A split changes the plan | AR #48, AR #86 |
| Planning | Plan splits / judge first | Judge first | Splits must not enter at planning time | AR #82 |
| Trigger | Proposed splits / phase end | Phase end on changed source and test files | Size limits are only enforceable if measured | AR #83 |
| Standalone split | Report / + issue / + mini-plan | Report, then offer issue or mini-plan | A verdict needs a next step | AR #85 |
| Verdict names | Keep/Split / keep-whole/split | `keep-whole` / `split` | "Keep" means a scope ruling elsewhere | AR #88 |
| Reviewers | Unchanged / honor verdicts | Honor verdicts, no size-only findings | Prevents re-litigating each phase | AR #29 |

> **Traceability:** every decision above back-references `00-ambiguity-register.md`.

---

## Security Considerations

- **Data sensitivity**: N/A — the judge reads repository files and git history already available to
  the agent; the registry holds paths, verdicts, reasons, and counts only.
- **Input validation**: the file argument must resolve inside the repository; a path outside it, a
  missing file, or a directory is rejected with a message.
- **Authentication & authorization**: N/A — local, no external system.
- **Injection risks**: file paths passed to `git log` are given as separate arguments after `--`,
  never interpolated into a shell string.
- **Encryption needs**: N/A.
- **Rate limiting**: N/A.
- **Infrastructure**: N/A.

---

## Acceptance Criteria

1. [ ] `standards/coding-standards.md` and `standards/coding-standards-full.md` contain the words
       "signal" and `assess-file-size`, name ~700 (source), ~300 (tests), and ~1,500 lines, and no
       longer contain "aim for 200–500" or "700 is the ceiling".
2. [ ] `skills/assess-file-size/SKILL.md` exists with a "Use when …" description, defines exactly
       the verdict values `keep-whole` and `split`, the evidence list of FR-3, the criteria of FR-4,
       and the preview of FR-5.
3. [ ] Running the judge on a 750-line single-concern file yields `keep-whole` with every FR-3
       evidence item present and writes one registry row with `Lines` = 750; running it on a
       450-line file reports that the file is under its threshold and writes nothing.
4. [ ] A `split` verdict lists at least one new file, the symbols moving to it, and the resulting
       imports, and no repository file is modified by the judge.
5. [ ] `codeops/file-size-decisions.md` uses exactly the header `| Path | Verdict | Reason | Lines |
       Date |`, rows sorted by path, at most one row per path; a second verdict for the same path
       replaces the first.
6. [ ] A file with `@generated` in its first 20 lines, a path under `vendor/`, and a `.lock` file are
       reported as excluded and never judged.
7. [ ] `skills/make-plan/SKILL.md` no longer contains "anything >700 lines? plan a split" and
       instructs running `assess-file-size` for touched existing files over the threshold.
8. [ ] `skills/exec-plan/execution-protocol.md` defines the phase-end measurement of changed source
       and test files, excludes Markdown/docs/config, routes a `split` through `[!]` + user approval,
       and lists verdicts in the phase summary.
9. [ ] A `keep-whole` row is re-judged when the file reaches recorded + 300 lines or 1,500 lines,
       and not before (900-line row, file at 1,150 lines → not re-judged; at 1,200 → re-judged).
10. [ ] After `git mv a.ts b.ts` and an assessment, the registry has a `b.ts` row and no `a.ts` row;
        after deleting a recorded file and an assessment, its row is gone.
11. [ ] The reviewer template and `_shared/quality-profile.md` state that file size alone is not a
        finding and that registry rows for changed files are part of the review packet; the
        regenerated `agents/correctness-reviewer.md` matches the template.
12. [ ] A path outside the repository, a directory, or a missing file is rejected with a message
        and no registry change.
13. [ ] Security requirements verified (path containment, argument-list git calls).
