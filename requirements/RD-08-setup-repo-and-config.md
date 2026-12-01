# RD-08: `setup-repo` and Repository Configuration

> **Document**: RD-08-setup-repo-and-config.md
> **Status**: Review
> **Created**: 2026-12-01
> **Project**: opencode-codeops
> **Depends On**: RD-07
> **CodeOps Artifact Schema**: 1

---

## Feature Overview

Repo integration (issue capture, CI watching, the dashboard) is opt-in: nothing happens in a
project until the user connects it. `setup-repo` is that connection step. It detects where the
repository is hosted, checks the tools, discovers what it can (labels, sign-in, permissions), asks
only what it cannot discover, and writes the non-secret settings into a new `repo` section of the
committed `codeops/codeops.json`. It is re-runnable, and `setup-codeops` offers it as an optional
final step.

Personal consent never goes into the shared file. The one per-user choice — whether CodeOps may
create issues without a per-batch approval on a private repository — is stored in the user's own
CodeOps data directory, so one teammate's choice never publishes on another teammate's behalf.

---

## Functional Requirements

### Must Have

- [ ] **FR-1 — The skill.** A new `skills/setup-repo/SKILL.md` with a "Use when …" description.
      It is safe to re-run: a second run shows the current settings and changes only what the user
      changes. (AR #33)
- [ ] **FR-2 — Opt-in activation.** Capture (RD-09), batches, CI watching (RD-11), and the dashboard
      run only when `codeops/codeops.json` has a `repo` section with `enabled: true`. Without the
      section, CodeOps shows the one-line hint "Repo integration is off — run setup-repo to enable
      issue capture and CI watching." at most once per session and otherwise behaves as before.
      `enabled: false` turns everything off while keeping the settings. (AR #97)
- [ ] **FR-3 — Flow.** In order: (1) `codeops_repo.py detect`; (2) `codeops_repo.py doctor`, shown
      as a table; (3) for Azure (4.0.0) or no provider, explain why, write nothing, and stop;
      (4) discover labels; (5) ask the open questions (FR-4); (6) preview the exact config change;
      (7) write it after the user confirms. (AR #33, AR #64)
- [ ] **FR-4 — Questions.** Only what cannot be discovered: the label for each kind (`bug`, `gap`,
      `tech-debt`, `task`) — an existing label or the default name; the provenance label (default
      `codeops`); priority labels per severity, asked only when the repository already has labels
      that look like priorities; whether the dashboard issue may be pinned; whether integration is
      enabled; and, only when more than one remote could be the issue repository, which one. Each
      question shows a recommended answer. (AR #49, AR #50, AR #71, AR #89, AR #106)
- [ ] **FR-5 — Default label mapping.** `bug` → `bug`, `gap` → `enhancement`, `tech-debt` →
      `tech-debt`, `task` → `task`, provenance → `codeops`. (AR #92)
- [ ] **FR-6 — Creating labels.** Labels that do not exist are listed together and created only
      after the user approves that list; declined labels are simply not applied to issues. Label
      creation happens only here, never during capture. (AR #80, AR #119)
- [ ] **FR-7 — The `repo` config section.** Fields (closed set): `enabled` (boolean, required),
      `provider` (`github` | `azure`, required), `host` (string, optional; for GitHub Enterprise),
      `remote` (remote name, optional; never a URL), `labels` (object: `bug`, `gap`, `tech-debt`,
      `task`, `provenance` → label names; required), `priorityLabels` (object: `critical`, `major`,
      `minor` → label names; optional), `pinDashboard` (boolean, default false). No visibility,
      issue numbers, tokens, or URLs are stored. The top-level `schema` stays `1`. (AR #89, AR #106)
- [ ] **FR-8 — Schema.** `schemas/codeops-config.schema.json` gains the `repo` object with
      `additionalProperties: false` and the field types above; existing valid configs stay valid.
      (AR #89)
- [ ] **FR-9 — Creating the config.** When `codeops/codeops.json` does not exist, `setup-repo`
      creates the minimal valid file — `schema`, `mode: "strict"`, `artifacts` (layout resolved from
      `_shared/layout-convention.md`), and the `repo` section — and says it is meant to be
      committed. (AR #64)
- [ ] **FR-10 — Write safety.** Before writing, the existing file is validated against the schema;
      an invalid file stops the run with its errors and nothing is written. `setup-repo` refuses to
      write when `codeops/` or `codeops/codeops.json` is a symlink or not a regular file, and keeps
      every key outside `repo` unchanged. (AR #89)
- [ ] **FR-11 — Per-user auto-create opt-in.** For a private repository only, `setup-repo` asks
      whether CodeOps may create approved-kind issues and recurrence comments without the per-batch
      approval. A yes is stored in `<data dir>/repo/auto-create.json` (data dir =
      `$CODEOPS_DATA_DIR`, else `~/.local/share/opencode/codeops`) under the key
      `<host>/<owner>/<name>`; a no removes the key. It is never written to the repository. For a
      public or internal repository the question is not asked. (AR #38, AR #120, AR #124)
- [ ] **FR-12 — `setup-codeops` step.** After its own work, `setup-codeops` offers "Connect the
      issue tracker and CI now (setup-repo)?" and runs `setup-repo` on a yes. With `--yes`,
      the offer is skipped and nothing is enabled. (AR #33, AR #125)
- [ ] **FR-13 — Mixed versions.** The CHANGELOG states that a `codeops.json` with a `repo` section
      requires CodeOps 4.0.0: earlier versions reject the unknown section during validation.
      (AR #65)

### Should Have

- None.

### Won't Have (Out of Scope)

- Storing visibility, tokens, URLs, or issue numbers in config (AR #89).
- Team-wide auto-create (AR #120).
- Azure label and pipeline setup — 4.1.0 (AR #32).

---

## Technical Requirements

### Config example (S)

```json
{
  "schema": 1,
  "mode": "strict",
  "artifacts": { "layout": "flat", "root": "." },
  "repo": {
    "enabled": true,
    "provider": "github",
    "labels": { "bug": "bug", "gap": "enhancement", "tech-debt": "tech-debt", "task": "task", "provenance": "codeops" },
    "pinDashboard": false
  }
}
```

### Per-user opt-in file (S)

```json
{ "version": 1, "autoCreate": { "github.com/acme/shop": true } }
```

Written atomically (temporary file, then rename) with file mode 0600.

---

## Integration Points

### With RD-07
- Uses `detect`, `doctor`, `label list`, and `label create`; reads nothing from GitHub directly.

### With RD-09, RD-10, RD-11
- They read the `repo` section and the per-user opt-in; they never write either.

### With `setup-codeops` and `analyze-project`
- `setup-codeops` offers the step (FR-12); both skills keep validating the whole file against the
  same schema.

---

## Scope Decisions

| Decision | Options Considered | Chosen | Rationale | AR Ref |
|----------|-------------------|--------|-----------|--------|
| Setup owner | In setup-codeops / own skill | Own skill, offered by setup-codeops | Re-runnable on its own | AR #33 |
| Activation | Default-on / opt-in | Opt-in via `repo.enabled` | Upgrades change nothing | AR #97 |
| Config fields | Open / closed | Closed set, schema stays 1 | Validation and ownership | AR #89 |
| Labels | Fixed / mapped | Mapped to existing, created with approval | Respect repo vocabulary | AR #49, AR #80, AR #92 |
| Severity labels | Always / when present | Only when the repo has priority labels | No label sprawl | AR #50 |
| Missing config | Fail / create | Create the minimal valid file | Works on fresh projects | AR #64 |
| Auto-create consent | Committed / per user | Per user, data dir, keyed by host/owner/name | No consent on a teammate's behalf | AR #120, AR #124 |
| Older versions | Separate file / accept | Accept; CHANGELOG note | 4.0.0 is required anyway | AR #65 |

---

## Security Considerations

- **Data sensitivity**: config holds label names and flags only; the remote is stored by name.
  The per-user opt-in file holds repository keys and booleans, mode 0600.
- **Input validation**: label names are validated against GitHub's rules (non-empty, ≤ 50
  characters); every answer is checked against the closed field set and the schema before writing.
- **Authentication & authorization**: label creation needs triage/write permission; without it,
  `doctor` reports the gap and setup continues without creating labels.
- **Injection risks**: label names reach `gh` only through RD-07's argv-only calls.
- **Encryption needs**: N/A.
- **Rate limiting**: N/A (a handful of calls per run).
- **Infrastructure**: N/A.

---

## Acceptance Criteria

1. [ ] Without a `repo` section, exec-plan and preflight make no `codeops_repo.py` mutation call and
       show the FR-2 hint at most once per session; with `enabled: false`, the same without the hint.
2. [ ] On a GitHub repository, `setup-repo` shows the `doctor` table, asks the FR-4 questions with
       recommended answers, previews the change, and after confirmation writes a `repo` section that
       validates against the updated schema.
3. [ ] With an Azure remote, `setup-repo` says Azure support arrives in 4.1.0 and writes nothing;
       with a GitLab remote, it says no supported provider was found and writes nothing.
4. [ ] When labels `tech-debt` and `codeops` are missing, they are shown as one list; approving
       creates exactly those two through `label create`; declining creates none.
5. [ ] With no `codeops/codeops.json`, the created file contains exactly `schema`, `mode`,
       `artifacts`, and `repo`, and validates against the schema.
6. [ ] An invalid existing `codeops.json` stops the run with its schema errors and leaves the file
       byte-identical; a symlinked `codeops.json` is refused.
7. [ ] All keys outside `repo` are byte-identical before and after a run.
8. [ ] `schemas/codeops-config.schema.json` rejects a `repo` section with an unknown field, a
       `remote` containing `://`, or a missing `labels.bug`.
9. [ ] On a private repository, answering yes to auto-create writes
       `{"version": 1, "autoCreate": {"github.com/<owner>/<name>": true}}` to the data-dir file with
       mode 0600 and nothing to the repository; on a public repository the question is not shown.
10. [ ] `setup-codeops` offers the step after its own work; with `--yes` it does not run `setup-repo`.
11. [ ] The CHANGELOG entry for 4.0.0 states the mixed-version limitation of FR-13.
12. [ ] Security requirements verified (no secrets or URLs stored, schema validation, symlink
        refusal, file mode 0600).
