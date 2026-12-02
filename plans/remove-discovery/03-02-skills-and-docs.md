# Skills, Shared Protocols, and Documentation

> **Document**: 03-02-skills-and-docs.md
> **Parent**: [Index](00-index.md)
> **Implements**: RD-12 FR-2 (instructions), FR-3, FR-4 (schema, managed line, scaffold), FR-6 (content map, AGENTS testing block), FR-7, FR-8 (release note), FR-9

## Overview

Remove every Discovery flag, option section, page reference, and the toggle script from the
shipped guidance; make question rounds chat-only in the stage skills; add the one legacy-line
removal rule; and update README, AGENTS.md, and CHANGELOG. The requirements/planning Discovery
methodology (Full Discovery mode, `discovery-phases.md`, the coverage hunt) is untouched (FR-9).

## Flags and option sections (FR-3)

| File | Removed |
|------|---------|
| `skills/make-plan/SKILL.md` | `## Discovery option` (`--no-discovery`) |
| `skills/make-requirements/SKILL.md` | `## Discovery option` (`--no-discovery`) |
| `skills/preflight/SKILL.md` | `## Discovery option` (`--no-discovery`) |
| `skills/setup-codeops/SKILL.md` | Description tokens `--enable-discovery`, `--disable-discovery`; the Scope bullet; both flag-table rows and the exclusivity sentence; `## Discovery toggle`; the toggle mentions in `## Offer the repository step`; the toggle reference-file bullet |
| `skills/analyze-project/SKILL.md` | `## Discovery switch` (`--with-discovery`, `--without-discovery`, the `write-config --create` minimal payload, the managed-line rendering) |
| `scripts/discovery-toggle.mjs`, `scripts/discovery-toggle.spec.test.mjs` | Deleted in task 2.2.1 with the schema property |
| `scripts/discovery-content.spec.test.mjs` | Deleted in task 2.1.2 with the re-pinned suites (it pins the text this phase removes) |

No skill accepts, documents, or forwards a Discovery flag afterwards (AC-3). A removed token gets no
special handling; each skill's existing argument rules apply (AR-18).

## Chat-only question rounds (FR-2, FR-9)

- `skills/make-plan/SKILL.md`: Phase 1.1 drops "When Discovery applies, publish the interview…";
  Phase 1C drops the Discovery publish sentence and says questions that surface while writing
  documents are asked in chat. `### Discovery integration` becomes `### Question rounds` (AR-7):
  > The consolidated round is asked in chat, in batches when it is long. Keep `CV-NNN` candidate
  > identifiers; complexity STOP packets stay in chat. Answers are transcribed as exact text and
  > never executed. No page, endpoint, or question-key scheme is created.
  `### Fallback` drops "When Discovery is unavailable, ask in chat." `### Security` drops the
  local-binding sentence and keeps "the hunt adds no endpoint".
- `skills/make-requirements/SKILL.md`: the same edits (its `### Question rounds` says answers are
  never executed or interpolated into shell commands, as today).
- `_shared/zero-ambiguity-gate.md`: delete `## Discovery (optional answer surface)`.
- `skills/preflight/report-format.md`: delete `### Discovery path`; the batch rules apply to chat,
  which is the only presentation.
- Source notes: `_shared/coverage-hunt.md`, `skills/make-plan/SKILL.md`, `skills/make-plan/templates.md`,
  `skills/make-requirements/SKILL.md`, and `skills/make-requirements/review-and-add.md` become
  "merged `CV-*` IDs per register row, or “none.”" — no `DQ-*` keys; the map-row placeholder in
  `_shared/coverage-hunt.md` reads `source AR` instead of `source DQ/AR` (AR-6, RD-05 §Question
  rounds).

## Setup defaults (FR-4)

`skills/setup-codeops/scaffold.md`: the strict-default payload drops the `discovery` line and the
"(including Discovery enabled by default)" phrase, so a fresh scaffold writes a config that
validates against the closed schema (AR-22). Its step 0 and step 2 stop rules read "change nothing
under `codeops/`" and point to §Legacy guidance cleanup, which edits only `AGENTS.md` (AR-2).

## Legacy managed-line removal (FR-4, AC-8)

Exact legacy line: `- Discovery: enabled — question rounds open in the local Discovery page`.
One contract, carried over from the deleted toggle and tightened (AR-2):

- Match: trimmed full-line match, em dash included.
- Scope: only inside exactly one well-formed `CODEOPS-PROJECT` block and never inside its owned
  sub-blocks (`CODEOPS-TESTING`); copies outside the block are untouched.
- Bytes: the line and its own terminator are removed; no other byte changes (mixed line endings
  stay as they are).
- Malformed markers (missing, duplicated, reversed): no write.

Owners:

- `skills/setup-codeops/SKILL.md`, a short `## Legacy guidance cleanup` section. It edits only
  `AGENTS.md`, never `codeops/`, so the layout branch's "change nothing" rules (which govern
  `codeops/`) still hold. It runs after the layout branch on every outcome — scaffold, no-op,
  migration applied, a blocked migration preview, or a stop on an unsafe or invalid
  `codeops/codeops.json` — except: `--dry-run` (reports what it would remove), the not-a-git-repo
  refusal, and a declined migration confirmation (nothing changes). A symlinked `AGENTS.md` is never
  written. When `AGENTS.md` is absent, it has neither `CODEOPS-PROJECT` marker, or the block has no
  such line, it is silent. When the markers are malformed — only one present, either duplicated, or
  reversed — and the file contains the legacy line, it changes nothing and suggests
  `analyze-project`. A removal is reported in one line.
- `skills/analyze-project/SKILL.md`, managed-section steps: the legacy line is never rendered; a
  refresh drops any copy from the generated managed content through the existing managed-section
  replacement (owned sub-blocks stay byte-for-byte). With neither marker, step 4 creates the
  section; malformed markers (only one, duplicated, reversed) stop without writing and name the
  manual fix. No symlink rule is added here.

## README (FR-7)

Delete `## Discovery` (`README.md:261-320`), including the port, data-dir, and build notes.
`make-requirements` "multi-phase discovery" in the skill table stays (methodology). Add one sentence
to §Repository provider: per-user consent and opt-in outcome metrics live under `$CODEOPS_DATA_DIR`
(default `~/.local/share/opencode/codeops`) — the variable is still read and would otherwise be
undocumented (AR-17).

## AGENTS.md (FR-6, FR-7)

Managed `CODEOPS-PROJECT` facts: Type drops the React/Fluent UI page; Verify drops the
`discovery-ui` typecheck; Structure drops the Discovery modules and the `discovery-ui/` lines; the
`- Discovery:` fact line is removed; Generated files drops `discovery-ui/dist/`. Testing block:
`(5 groups, 5 slices)` and a fresh `Last map check`. The `CODEOPS-SPECIALISTS` block is byte-for-byte
unchanged. This phase changes the managed blocks, so `agent-pipeline-reviewer` reviews it (AR-11).

## Content test map

Task 2.1.2: `codeops/test-map/content.json` replaces `scripts/discovery-content.spec.test.mjs` with
`scripts/page-removal-content.spec.test.mjs` (AR-16).

## CHANGELOG (FR-8, AC-9, AC-10)

`## Compatibility` gains a durable bullet (AR-12):

> CodeOps 4.0.0 removes the local Discovery page, its `codeops_discovery_publish`,
> `codeops_discovery_answers`, and `codeops_discovery_resolve` tools, the `--no-discovery`,
> `--enable-discovery`, `--disable-discovery`, `--with-discovery`, and `--without-discovery` flags,
> and the `discovery` config key. A `codeops/codeops.json` that still has `discovery` fails
> validation with `/discovery: unknown property`; delete the `discovery` object. Question rounds
> are asked in chat; answer or transcribe any open Discovery round before upgrading — afterwards,
> unresolved questions are asked again in chat. `CODEOPS_DISCOVERY_PORT` is no longer read. Files
> under `$CODEOPS_DATA_DIR/discovery` (default `~/.local/share/opencode/codeops/discovery`) may hold
> answer text; they are no longer used and may be removed by hand. CodeOps never deletes them.

`## Unreleased` gains a `### Breaking Changes` bullet with a one-line summary; the generated entry
replaces that section at release, so the Compatibility note is the durable record.

## Error Handling

| Error Case | Behavior | AR |
|------------|----------|----|
| `AGENTS.md` markers missing/duplicated/reversed | analyze-project stops and names the fix (existing rule); setup-codeops changes nothing and suggests analyze-project only when the legacy line is present | AR-2 |
| Legacy line outside the managed block or inside `CODEOPS-TESTING` | Not touched | AR-2 |
| `AGENTS.md` is a symlink | setup-codeops does not write it | AR-2 |
| A user passes a removed flag | The skill's existing argument handling applies; no special message | AR-18 |
