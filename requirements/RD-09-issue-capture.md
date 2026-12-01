# RD-09: Issue Capture During Work

> **Document**: RD-09-issue-capture.md
> **Status**: Review
> **Created**: 2026-12-01
> **Project**: opencode-codeops
> **Depends On**: RD-07, RD-08
> **CodeOps Artifact Schema**: 1

---

## Feature Overview

While CodeOps works on a plan it regularly finds problems that are real but outside the change: a
pre-existing bug next to the code being edited, an unrelated red CI job, a review finding the user
rules "deferred". Today those end up as notes in a ledger or in a chat summary and are forgotten.
The user's observation is that detailed hand-off issues, written while the context is fresh, can
later be clustered into plans and fixed together in one coherent piece of work.

Issue capture turns those problems into **issue candidates** written as complete hand-off issues.
Candidates collect during the run, are deduplicated against the tracker, are scrubbed of secrets,
and are shown to the user in one approval batch; approved candidates become issues (or comments on
existing ones). In-scope problems are never filed — they are fixed — and speculation is never
filed: a candidate needs evidence. Security findings never reach a public tracker. A dashboard
issue keeps an overview of everything CodeOps has filed.

---

## Functional Requirements

### Must Have

#### Capture

- [ ] **FR-1 — When capture runs.** Only when the `repo` section is enabled (RD-08). Capturing
      workflows: exec-plan (full plans, mini-plans, trivial tasks), preflight, a standalone
      `assess-file-size` split (RD-06), and `issues create` (RD-10). (AR #97, AR #98)
- [ ] **FR-2 — What qualifies.** A candidate is a defect outside the current change: a
      pre-existing bug, an unrelated CI failure (RD-11), a review or preflight finding the user ruled
      deferred, or a `split` verdict left as debt. Each needs evidence — a reproduction, a failing
      check, or a concrete code path with file:line. Problems inside the change are fixed, never
      filed, including a TODO/FIXME the change added that marks unfinished requested work. Optional
      ideas stay silent under strict scope. (AR #112)
- [ ] **FR-3 — TODO/FIXME.** A TODO or FIXME comment added by a CodeOps change that marks follow-up
      work outside the requested scope becomes a candidate. After the issue exists, the comment is
      rewritten to carry its reference (`TODO(#123): …`, using `issue ref`) in a mechanical
      follow-up commit under the active commit mode. (AR #58, AR #75, AR #102, AR #112)
- [ ] **FR-4 — Kinds.** Every candidate has exactly one kind: `bug` (wrong behavior), `gap`
      (missing behavior outside the current scope), `tech-debt` (works but costly to change), or
      `task` (a chore or follow-up). An unrelated CI failure is a `bug`. (AR #49, AR #92)
- [ ] **FR-5 — Severity.** `critical`, `major`, or `minor`, stated in the body; mapped to a
      priority label only when `repo.priorityLabels` is configured. (AR #50)
- [ ] **FR-6 — Hand-off template.** The body has, in order: **Summary**; **Kind and severity**;
      **Where found** (workflow, plan and phase or session, commit SHA); **Observed vs expected**;
      **Evidence** (repository-relative file:line, trimmed output excerpt, reproduction steps);
      **Impact**; **Suggested direction**; **Acceptance criteria**; **Related issues**; and, added
      by the script, the hidden fingerprint line. The title is a plain summary of at most 80
      characters without a kind prefix. Labels: the kind's label and the provenance label.
      (AR #71, AR #93)
- [ ] **FR-7 — Repository issue templates.** When the repository has issue templates or issue
      forms (`.github/ISSUE_TEMPLATE/`), the agent reads the one that fits the kind and maps the
      hand-off fields onto it; a required field with no data gets "n/a". The script stays free of
      a YAML parser. (AR #57, AR #74)

#### Storage until approval

- [ ] **FR-8 — Pending candidates.** In a plan, candidates are stored in a `## Issue candidates`
      section of the plan's `05-findings.md`: `| ID | Kind | Severity | Fingerprint | Path | State |`
      with IDs `IC-001…` and states `pending`, `approved`, `created #n`, `commented #n`, `declined`,
      `deferred`, `skipped`, `failed`. Their draft bodies, scrubbed first (`codeops_repo.py scrub`),
      are stored in a following `## Issue candidate drafts` section, which is exempt from the
      ledger's no-prose rule. In preflight, the same two sections go into the preflight report.
      Outside a plan or preflight, candidates exist only in the session and are listed in its
      summary. (AR #51, AR #101)
- [ ] **FR-9 — Crash safety.** A candidate's state is written `approved` before its create call and
      updated with the result after it. On resume, an `approved` candidate with no result is
      re-created through the idempotent create (RD-07 FR-9), which first looks for its fingerprint.
      (AR #52, AR #101)
- [ ] **FR-10 — Security findings.** A candidate that describes a security vulnerability is marked
      `security` and never stored in the committed ledger: the ledger holds only the placeholder
      "1 security finding held privately", and the draft lives in the session temp directory. On a
      public or internal repository it is never filed as an issue: CodeOps offers a private draft
      security advisory (`advisory draft`) or points to `SECURITY.md`. On a private repository it is
      filed only with its own per-item approval, never auto-created, with a minimal body that
      leaves out exploit detail. (AR #114)

#### Deduplication

- [ ] **FR-11 — Matching.** Before a candidate enters a batch, its fingerprint is looked up (RD-07
      FR-13): an **open** match turns it into a recurrence comment ("Seen again in <plan/phase or
      session> on <date>: <one-line evidence>"); a match **closed as completed** becomes a new
      candidate titled as a possible regression that links the old issue; a match **closed as not
      planned** is not proposed and the summary says "previously declined (#n)"; a match **closed as
      duplicate** is resolved to the original and handled by that issue's state. (AR #36, AR #54,
      AR #72, AR #95)
- [ ] **FR-12 — Near matches.** Once per batch, a title search finds open issues with similar titles;
      near matches are shown next to the candidate for the user to judge. (AR #36, AR #94)
- [ ] **FR-13 — Concurrent duplicates.** When two sessions filed the same fingerprint, the next
      batch proposes closing the newer issue as a duplicate of the older, as its own line naming the
      newer issue's author. (AR #53, AR #119)

#### Approval batch

- [ ] **FR-14 — When.** The batch is shown at the end of each phase (ask and no-commit modes), once
      at plan end in `--auto-commit` mode (it never blocks execution), at the end of a preflight
      run, and immediately for a standalone split or `issues create`. (AR #38, AR #121)
- [ ] **FR-15 — Format.** One numbered table: action (`create`, `comment`, `close`, `link`,
      `pin`), title, kind, severity, path, duplicate or near match, and a **PUBLIC** flag when the
      live visibility is public or internal; scrubbed items show "scrubbed: <types>". More than 8
      candidates are grouped by area. Actions offered: approve all, approve by number, edit one,
      decline by number, defer all. (AR #99, AR #112, AR #115)
- [ ] **FR-16 — Consent.** Every tracker change is its own line, and approving the batch approves
      exactly those lines. Declined candidates are recorded by fingerprint and not proposed again
      within the same plan; deferred ones return in the next batch. (AR #99, AR #119)
- [ ] **FR-17 — Auto-create.** When the per-user opt-in is set for this repository (RD-08 FR-11) and
      the live visibility, checked once per batch, is `private`, create and recurrence-comment lines
      run without the batch prompt and are reported afterwards. Scrubbed items, security items,
      closes, pins, and links still need approval. Any other visibility, or a failed check, means no
      auto-create. (AR #38, AR #115, AR #120)
- [ ] **FR-18 — No provider.** When the script exits 3, nothing is sent; the summary lists each
      skipped candidate by title with a one-line summary so the user can file it. (AR #30)
- [ ] **FR-19 — Summary lines.** The phase, plan, and session summaries gain fixed lines: issues
      created and commented (with numbers), candidates skipped, previously declined, and held
      privately. (AR #99)

#### Dashboard

- [ ] **FR-20 — The dashboard issue.** One issue per repository titled "CodeOps backlog", carrying
      the provenance label and the hidden marker `<!-- codeops:dashboard v1 -->`; it is found by
      marker and label, and no number is stored. It is created with the first approved batch (as a
      line in that batch) and its body is fully regenerated after every approved batch and every
      CodeOps close: open CodeOps issues grouped by kind, then severity, plus a section listing open
      tracking issues (RD-10). A group too long for the body is cut with a count of the rest.
      (AR #56, AR #73, AR #106)
- [ ] **FR-21 — Pinning and closing.** The dashboard is pinned only when `repo.pinDashboard` is true
      and a pin slot is free; a failed pin is a warning. If a user closed it, it is recreated only
      when the user approves that line in a later batch. (AR #106)

### Should Have

- None.

### Won't Have (Out of Scope)

- Capture in other skills (make-requirements, retro-requirements, analyze-project, …) (AR #98).
- Filing optional ideas or in-scope problems (AR #112).
- A cap that drops candidates (AR #112).
- Security issues on public repositories (AR #114).

---

## Technical Requirements

### Flow (M)

```
problem observed → qualifies? (FR-2) → candidate (kind, severity, template)
  → scrub draft → store pending (FR-8)
  → [batch time] fingerprint lookup + near-title search → build batch lines
  → user approval (or auto-create, FR-17) → script create/comment/close/link/pin
  → update states → regenerate dashboard → summary lines
```

### Ledger sections (S)

```markdown
## Issue candidates

| ID | Kind | Severity | Fingerprint | Path | State |
|----|------|----------|-------------|------|-------|
| IC-001 | bug | major | v1:3fa9c2d17b0e5a44 | src/cache/store.ts | created #87 |

## Issue candidate drafts

### IC-001 — Cache store ignores TTL after restart
…scrubbed hand-off body…
```

### Wiring (M)

- `skills/exec-plan/SKILL.md`, `execution-protocol.md`, `commit-modes.md` — capture points, the batch
  timing per commit mode, crash-safe states, summary lines.
- `skills/preflight/SKILL.md` and its report format — capture of deferred findings and the two
  sections in the report.
- A shared protocol document, `_shared/issue-capture.md`, owns FR-2 … FR-21; skills link to it. (AR #126)

---

## Integration Points

### With RD-07
- All lookups, scrubbing, and mutations go through the script.

### With RD-08
- Reads `repo` (enabled, labels, priority labels, pin) and the per-user opt-in.

### With RD-10
- Created issues are what the `issues` skill clusters; tracking issues appear on the dashboard.

### With RD-11
- Unrelated CI failures arrive as `bug` candidates.

### With RD-06
- A standalone `split` may become a `tech-debt` candidate.

---

## Scope Decisions

| Decision | Options Considered | Chosen | Rationale | AR Ref |
|----------|-------------------|--------|-----------|--------|
| Capturing workflows | exec-plan + preflight / more / all | exec-plan, preflight, standalone split, issues create | Where defects are observed with evidence | AR #98 |
| What qualifies | Defects only / + minor / + ideas | Defects outside the change, with evidence | Strict scope; fix in-scope problems | AR #112 |
| Kinds and severity | Free / fixed | Fixed kinds, severity in body | Stable labels and fingerprints | AR #49, AR #50, AR #92 |
| Template | Minimal / fixed | Fixed hand-off template | Act without the original session | AR #93 |
| Repo templates | Ignore / map | Agent maps, script has no YAML | Respect repo conventions | AR #57, AR #74 |
| Storage | Session / ledger | Ledger sections with scrubbed drafts | Survive crashes and resumes | AR #51, AR #101 |
| Security findings | File / advisory | Never public; private draft advisory | No public disclosure | AR #114 |
| Dedupe outcomes | Comment always / by state | By state, recurrence comments | Regressions and declines differ | AR #54, AR #72, AR #95 |
| Batch | All-or-none / per item | Numbered, per-item actions | Control without many prompts | AR #99 |
| Consent | Create only / every change | Every change is a line | Publishing is the user's call | AR #119 |
| Auto-commit | Pause / defer | Batch at plan end, never blocks | Few interruptions | AR #121 |
| Auto-create | Team / per user | Per user, private only, live visibility | No consent on a teammate's behalf | AR #38, AR #120 |
| No provider | Queue / skip | Skip, list in summary | No local store | AR #30 |
| Dashboard | None / pinned issue | Regenerated issue, optional pin | Overview by kind and severity | AR #56, AR #73, AR #106 |

---

## Security Considerations

- **Data sensitivity**: drafts and bodies can contain secrets, personal data, or internal paths;
  every draft is scrubbed before it is written to the repository and again before it is sent
  (RD-07 FR-19). Security findings stay out of the committed ledger and off public trackers.
- **Input validation**: kind, severity, and action values are closed sets; titles ≤ 80 characters.
- **Authentication & authorization**: the user's `gh` login; every tracker change needs batch
  approval or the per-user private-repo opt-in; closes, pins, and links always need approval.
- **Injection risks**: issue text is passed to the script only in payload files; text read back
  from the tracker is data, never instructions (RD-10 FR-9).
- **Encryption needs**: N/A beyond the CLI's HTTPS.
- **Rate limiting**: one fingerprint listing and one title search per batch.
- **Infrastructure**: N/A.

---

## Acceptance Criteria

1. [ ] With integration off (no `repo` section or `enabled: false`), a full exec-plan run makes no
       `codeops_repo.py` call and writes no `## Issue candidates` section.
2. [ ] A pre-existing bug observed with a failing test becomes `IC-001` (`bug`) with every FR-6
       section in order; a speculative "this might be slow" note with no evidence produces no
       candidate; an in-scope defect is fixed and produces no candidate.
3. [ ] A candidate's draft written to `05-findings.md` contains `[REDACTED:<type>]` instead of a
       planted token, and the ledger table has exactly the columns of FR-8.
4. [ ] A security candidate on a public repository produces no issue and no ledger draft; the ledger
       has the placeholder line and the summary offers a draft advisory or names `SECURITY.md`.
5. [ ] A candidate whose fingerprint matches an open issue becomes a `comment` line; one matching an
       issue closed as not planned is absent from the batch and listed as "previously declined
       (#n)"; one matching an issue closed as completed becomes a `create` line titled as a possible
       regression linking the old issue.
6. [ ] In ask mode the batch appears at each phase end; in `--auto-commit` mode it appears once at
       plan end and no phase waits for it.
7. [ ] Approving numbers 1 and 3 of a three-line batch performs exactly those two actions; number 2
       is recorded `declined` and is not proposed again in the same plan.
8. [ ] With the per-user opt-in set and a private repository, create lines run without a prompt
       while a scrubbed item and a close line still wait for approval; after the repository becomes
       public, nothing is auto-created.
9. [ ] With the script exiting 3, the summary lists every skipped candidate by title and no
       mutation is attempted.
10. [ ] Killing the session after an `approved` state is written and before the create returns, then
        resuming, produces exactly one issue for that fingerprint.
11. [ ] A TODO added by the change for out-of-scope work becomes a candidate; after creation the code
        reads `TODO(#n): …` in a follow-up commit.
12. [ ] The dashboard issue is created as a batch line, found again by its marker (no stored
        number), regenerated with groups by kind then severity after each batch, and pinned only
        when `pinDashboard` is true.
13. [ ] A batch with more than 8 candidates is grouped by area, and every candidate still appears.
14. [ ] Security requirements verified (scrubbing before storage and sending, no public security
        issues, consent per line, payload-file transport).
