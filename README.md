# opencode-codeops

**Specification-first engineering for complex systems — CodeOps plugin for OpenCode.**

Turn an idea or existing system into ambiguity-free requirements, grounded specifications, executable plans, verified code, and durable project state.

## Skills

| Skill | Purpose |
|---|---|
| `make-requirements` | Formal requirements from an idea — multi-phase discovery, Zero-Ambiguity Gate |
| `retro-requirements` | Reverse-engineer an existing codebase into structured requirements |
| `grill-me` | Deep disambiguation interview before planning or requirements |
| `make-plan` | Multi-document implementation plan from requirements |
| `preflight` | 13-dimension quality audit of any plan, requirements, or artifact |
| `exec-plan` | Execute a plan — implement → verify → commit loop with quality reviews and CI watching |
| `deliver` | Deliver one tracker issue through plan, preflight, execute, and verify — parks questions as one issue comment and resumes from trusted answers |
| `roadmap` | Live feature-set roadmap — make, update, review, archive |
| `analyze-project` | Analyze repo and create/refresh CodeOps-aware `AGENTS.md` guidance |
| `organize-tests` | Build or refresh a test-impact map; additive map, AGENTS block, and CI patch |
| `assess-file-size` | Judge whether a large file stays whole or splits — evidence, verdict, recorded keep-whole |
| `analyze-agents` | Run the project-level specialist check on demand — proposals or a recorded None, with check state |
| `setup-codeops` | Set up or migrate CodeOps in a git repo |
| `setup-repo` | Connect the issue tracker and CI — discover labels, preview, write the committed config, record per-user consent |
| `setup-routing` | Configure per-role subagent model and policy routing |
| `upgrade-plan` | Upgrade legacy CodeOps artifacts to current schema |
| `techdocs` | VitePress-compatible architecture docs and ADRs |
| `issues` | Provider-neutral issue overview and triage, create, cluster, tracking issue, pending closes, and guarded close/reopen |
| `clean-comments` | Audit and clean source comments without changing behavior |
| `git-commit` | Guarded commit — verify, stage deliberately, Conventional Commit message |
| `outcome-review` | Review local opt-in outcome metrics (requires `metrics.enabled: true`) |

## Commands

| Command | Purpose |
|---|---|
| `/enhance [--ask] <prompt>` | Improve a question or research prompt — asks what matters, shows the improved prompt, then runs it ([details](#improve-a-prompt-before-running-it-enhance)) |
| `/deliver <#N\|N> [follow-up]` | Deliver one tracker issue through CodeOps — plan, preflight, execute, verify ([details](#deliver-one-issue-from-the-command-line)) |

## Test-impact selection (opt-in)

Large suites do not have to run in full for every small change. CodeOps can use
a committed test map to run the affected feature-slice groups during task, phase,
and pull-request work while the **full verify** stays the release, acceptance,
and CI gate.

The feature is opt-in:

- No `codeops/test-map.json` and no `codeops/test-map/` directory: behavior is
  exactly today's full verify.
- With a map: `codeops-test select|run|check|plan|shadow|provenance` selects and
  runs only the affected groups. The release and acceptance gates still run the
  full suite.
- Set `CODEOPS_FULL_TESTS=1` to force the full suite at any gate.
- To roll back, **delete the map** (or remove the testing block). The project
  returns to the full verify with no other change.

```bash
# Inspect the selection for a change
node bin/codeops-test.mjs select --gate task --baseline <tree> --explain

# Run the selected groups
node bin/codeops-test.mjs run --gate task --baseline <tree>

# Validate the map and its test ownership
node bin/codeops-test.mjs check --strict

# CI plan for a pull request
node bin/codeops-test.mjs plan --gate pr --json
```

Adoption is additive and reversible. The `organize-tests` skill inventories the
suite, proposes feature slices, previews the map/AGENTS/CI changes, proves the
selection in shadow mode with zero missed failures, and never edits tests or
weakens the full gate. This repository ships its own pilot map under
`codeops/test-map/`; the full verify remains the gate for releases.

## Installation

One command installs everything CodeOps owns: the skills, the subagents, and the OpenCode plugin
entry in your config.

```bash
# Global (recommended) — available in every OpenCode project
curl -fsSL https://cdn.jsdelivr.net/npm/opencode-codeops@latest/install.sh | bash

# Project-only — files live in ./.opencode and are committed with the repo
curl -fsSL https://cdn.jsdelivr.net/npm/opencode-codeops@latest/install.sh | bash -s -- --project
```

The same installer runs directly through npm:

```bash
npx -y opencode-codeops@latest install
npx -y opencode-codeops@latest update    # alias of install
```

`install`/`update` writes the skills and subagents onto the filesystem (OpenCode discovers those
only from disk), then registers the plugin in the OpenCode config by calling OpenCode 2's own
`opencode plugin add` command, so standards injection and `CODEOPS_PLUGIN_ROOT` are enabled. Restart
OpenCode after installing for the plugin to load. Pass `--no-plugin` to manage the config yourself.

The installer also places the shared `_shared/` and `references/` documents beside the installed
`skills/` directory (for example `~/.config/opencode/_shared`), so the skills' relative links to
them resolve at their installed location. An existing directory with either name is only replaced
with `--force`.

The scope is auto-detected: inside a CodeOps project (a git repo with `.opencode/` or
`codeops/.codeops.yml`) it installs into `./.opencode` and registers the plugin in the project
config; anywhere else it installs globally into `~/.config/opencode` and the global config. Pass
`--project` or `--global` to force one. OpenCode 2's CLI manages package plugins globally, so a
project-scope install registers the plugin globally with a note while the skills and agents stay
project-scoped.

If you prefer to register the plugin manually instead, add it to your `opencode.jsonc`:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["opencode-codeops"]
}
```

Pin a version with `CODEOPS_VERSION` (an npm dist-tag or exact version; defaults to `latest`):

```bash
CODEOPS_VERSION=1.6.0 curl -fsSL https://cdn.jsdelivr.net/npm/opencode-codeops@latest/install.sh | bash
```

`install`/`update` pins the plugin in the OpenCode config to the installer's own version, replacing
any earlier CodeOps entry, so the plugin and the installed files cannot drift apart.

### Upgrading

Upgrade every CodeOps install on the machine — global, the current project, and every registered
project — in one step:

```bash
# Once: record the projects on this machine (see "Keep every project up to date" below)
npx -y opencode-codeops@latest register-projects --scan-folder ~/workdir

# Every release: upgrade everything
npx -y opencode-codeops@latest upgrade                  # asks before updating registered projects
npx -y opencode-codeops@latest upgrade --all-projects   # no question (scripts, CI)
```

`upgrade` installs the global npm package (`CODEOPS_VERSION`, default `latest`), removes stale
CodeOps plugin entries from the OpenCode config, re-registers the new version, refreshes the global
scope and the current project, and then updates every registered project whose CodeOps install is
older than the new version (newer installs are never downgraded; projects whose folder is gone are
dropped from the registry). It asks once before writing into the registered projects; pass
`--all-projects` to skip the question, `--no-project` to leave the current and registered projects
alone, or `--dry-run` to print the planned commands. It exits 1 when a registered project failed to
update, after finishing everything else. Restart OpenCode afterwards.

`install`/`update` refresh from the version you run and check the registered projects the same way,
so `npx -y opencode-codeops@latest update --all-projects` is an alternative when the global npm
package does not need replacing.

Re-running the installer upgrades an existing install in place. It replaces only the files this
package owns, recorded in `.opencode-codeops.json`. Files you author yourself, or install with
another tool, are left untouched.

Check or remove an install:

```bash
npx -y opencode-codeops@latest status
npx -y opencode-codeops@latest uninstall
```

`status` reports the installed skills and agents versions and the configured plugin entry, so a
mismatch is visible. Use `--dry-run` to preview an install; a same-named file the package does not
own is skipped with a warning, and `--force` replaces it. `uninstall` removes the skills and
subagents but leaves the plugin entry in your config; remove `opencode-codeops` from the `plugins`
array by hand to fully disable it.

### Keep every project up to date

CodeOps records the CodeOps projects on your machine in `~/.codeops/project-registry.json`, so one
`install`, `update`, or `upgrade` can refresh all of them instead of only the current folder. Fill
the registry once by scanning the folders that hold your projects:

```bash
npx -y opencode-codeops@latest register-projects --scan-folder ~/workdir --scan-folder ~/clients
```

A project counts when it is a Git repository root (not a linked worktree) with a CodeOps install in
`.opencode/` or a `codeops/codeops.json` / `codeops/.codeops.yml`; a bare `.opencode/` folder does
not. The scan searches four folder levels deep (`--depth <n>`, up to 10), skips `node_modules` and
hidden folders, and never follows symbolic links. Re-running it adds new projects, removes
registered projects below the scanned folders that are gone or no longer CodeOps projects, and
leaves everything else alone. Without `--scan-folder` it lists the registry and drops projects
whose folder no longer exists; `--dry-run` shows the changes without writing. Opening a CodeOps
project in OpenCode, or installing CodeOps into a project, also registers it.

After a successful `install` or `update`, CodeOps checks every registered project: a project whose
folder is gone is dropped, a project install older than this version is updated, a newer one is
never downgraded, and global-scope projects need nothing. In a terminal it asks once before writing
into the projects' `.opencode/` folders; `--all-projects` skips the question, and without a terminal
it only lists the projects that are behind. A short summary ends the run, and the exit code is 1 when
a project failed to update. `upgrade` asks the same question and hands your answer to the new
version; `upgrade --no-project` leaves the registered projects alone. `status` shows how many
projects are registered, and `uninstall` never touches the registry. The registry file is private to
your user and lists only project paths.

### Local development

OpenCode 2's `opencode plugin add` accepts npm or Git package specifiers only, so a checkout is
loaded through a local plugin file. Place a one-line re-export in a plugin directory and link the
installed files to the checkout so edits are picked up without reinstalling:

```bash
# Plugin — project scope (use ~/.config/opencode/plugins/ for every project)
mkdir -p .opencode/plugins
printf 'export { default } from "%s/plugin/index.ts"\n' "$PWD" > .opencode/plugins/codeops.ts

# Skills and agents — link instead of copy
node bin/index.mjs install --link --global --no-plugin
```

Pass `--no-plugin` so the checkout entry is not overwritten by a registered npm plugin.

## Setup

After installing the plugin and the files, initialize CodeOps in your project:

```
/setup-codeops
```

This creates the `codeops/` layout, scaffolds `codeops/codeops.json` and `codeops/.codeops.yml`, installs the skills and the 12 CodeOps subagent files into `.opencode/`, and adds a managed section to `AGENTS.md`.

Commit the result:

```bash
git add codeops/ .opencode/ AGENTS.md
git commit -m "chore: initialize CodeOps"
```

## What the plugin does automatically

The plugin adds the CodeOps standards to every model request as system instructions, and also to
every compaction summary, so they are always active:
- `standards/coding-standards.md` — coding quality, security, testing, and working-style rules
- `standards/output-style.md` — how to report findings, format tables, and recommend next steps

These standards are active without any user action. They do not need to be copied into `AGENTS.md`.

The plugin also warns (non-blocking) if any tool attempts to edit `codeops/.codeops.yml` directly — that file is managed exclusively by the `setup-codeops` skill — and if the installed skills version differs from the plugin version, so a stale install is visible.

The plugin exports validated `CODEOPS_TMPDIR` storage under the owning Git worktree's
`codeops/tmp/<runtime-id>/`. It reuses effective ignore rules or creates only scratch-local
`codeops/tmp/.gitignore` metadata. It refuses tracked scratch, unsafe links and unavailable storage,
warns, and disables scratch-dependent automatic effort without an OS-temp fallback. Ordinary
output-only work continues. Other CodeOps artifacts remain trackable.

Skills and agents delete only their run-created artifacts at completion and preserve provisioning
metadata. Sessions served by one instance share storage. Never delete a shared runtime directory
at unload or because of its age; crash leftovers require owner-reviewed manual cleanup. No heartbeat or locking
service is introduced. The full protocol is in `_shared/workspace-hygiene.md`.

Install matching plugin and skills versions together. The Python effort helper now requires an
independently verified `--root` as well as `--dir`; old callers or helpers are not compatible.
Legacy OS-temp effort state is neither read, copied nor deleted. Roll back using a coherent older
plugin/skill set, not a mixture. Effort state remains runtime-shared and last-writer-wins: concurrent
workflows can influence each other, and the existing completion clear can remove a newer request.

## Improve a prompt before running it: `/enhance`

Type `/enhance <prompt>` when you have a question or research task but are not sure what else
you should be asking. Before answering, the agent:

1. **Looks around briefly** — reads `AGENTS.md` and any file you name, and runs 1–3 quick web
   searches when the topic needs current facts.
2. **Asks what matters** — every question whose answer would change the direction, as multiple
   choice in one batch, with at most one follow-up batch. It skips this when nothing important is
   unclear. It is a quick check, not a requirements interview: no files, no decision records.
3. **Shows the improved prompt** — the real goal, context, considerations you did not mention,
   related questions you will also want answered, what a good answer looks like, and its
   assumptions. It keeps your goal and adds angles, never extra work. When `deep-research`,
   `grill-me`, `make-plan`, or `make-requirements` fits better, it says so in one line without
   switching.
4. **Runs it.** `/enhance --ask <prompt>` waits for your go-ahead first.

For example:

```text
/enhance which local vector database should I use for a small RAG prototype
```

Instead of answering right away, the agent asks about your language, whether the database should
run embedded or as a server, the features you need beyond similarity search, what the prototype
must prove, and what is already in use or ruled out — then shows the improved prompt and answers
that.

Only a leading `--ask` is the option; `--ask` anywhere else is part of your prompt. Files you
attach in the composer stay attached. `/enhance` with no prompt replies with its usage line.

The plugin registers the command, so it is available wherever CodeOps is installed (from 4.0.0;
run `npx opencode-codeops update`); on an OpenCode build without plugin commands, `/enhance` is
simply absent. If two CodeOps versions are configured at once — for example a global install and
a local checkout — only one plugin instance loads, so `/enhance` appears only when that instance
is 4.0.0 or later.

## Deliver one issue from the command line

Deliver one issue per run through the existing CodeOps chain. In the TUI use `/deliver #12`; on the
command line use `opencode run --auto --archived "using CodeOps deliver issue #N"` (slash commands
do not run under `opencode run`). Both entry points accept optional follow-up text after the issue
reference.

`--auto` approves everything not explicitly denied, so document and configure deny rules for pushing
to the default branch, publishing, and closing issues before unattended runs. Wrap each run in a
`timeout` wrapper and drive a shell batch loop over your issue list; never run issues in parallel.

Expected duration is higher than a small code change because the coverage hunt and preflight fan-out
stay on, and the CI watch has a 30-minute CI watch bound. A timeout can interrupt a run mid-task and
rerunning is safe: every run ends with the fixed outcome line
`CODEOPS-DELIVER #N: <done|parked|stopped> — <reason>` (examples: `questions parked on the issue`,
`delivery verified and pushed`), and a missing outcome line means the run was interrupted and can be
rerun safely.

When a headless decision cannot ask the user, deliver parks it as one issue comment whose first line
is `<!-- codeops:deliver-questions v1 body=<16 hex> -->` and stops `parked`; no status comment is
posted. Reply on the issue with `Qn: <letter>` or `Qn: other: <text>` using the lettered options in
the comment, then rerun the same command. Trusted replies are read, recorded in the plan register,
and the run continues. Headless parking is verified on OpenCode 2.5.1; routine asks are skipped and
listed on non-interactive runs while the TUI asks them inline. Issue candidates follow
[_shared/issue-capture.md](_shared/issue-capture.md); CI watching follows
[_shared/ci-watch.md](_shared/ci-watch.md).

### Recorded sandbox checklist

Prerequisites: a GitHub repository with `repo.enabled: true` in `codeops/codeops.json`, test issues,
and OpenCode 2.5.1. Each flow records the fixture, the command, observable outputs, and pass criteria;
record each outcome or N/A with its evidence location in the plan's `05-findings.md`.

1. **TUI `/deliver #N`** — Fixture: open test issue #12. Command: run `/deliver #12` in the TUI.
   Observable outputs: inline decisions, completed branch, report with branch/commits/verification.
   Pass criteria: no parking comment; last line `CODEOPS-DELIVER #12: done — delivery verified and pushed`.
2. **headless `opencode run --auto --archived "using CodeOps deliver issue #N"`** — Fixture: open
   issue #12 requiring one decision. Command:
   `opencode run --auto --archived "using CodeOps deliver issue #12"`. Observable outputs: one
   `<!-- codeops:deliver-questions v1 body=<16 hex> -->` comment, no status comment, last line
   `CODEOPS-DELIVER #12: parked — questions parked on the issue`. Pass criteria: exactly one
   questions comment and no `deliver-status` marker.
3. **trusted reply rerun** — Fixture: parked issue #12. Command: add a trusted `Q1: A` reply and
   rerun the headless command. Observable outputs: both register tables show answer/comment URL.
   Pass criteria: the run continues or parks only open questions.
4. **completed delivery** — Fixture: issue #12 with no open questions. Command: rerun the headless
   command. Observable outputs: `done — delivery verified and pushed`, one status comment with
   `<!-- codeops:deliver-status v1 -->` and fields, report fields, and `Refs: #12` commits. Pass
   criteria: status comment precedes report; outcome line is last.
5. **intake rejection** — Fixture: one issue per rejection set (integration disabled, missing,
   closed, pull request, security-marked `<!-- codeops:security v1 -->` body, assigned to another
   account, unavailable account, open blocker, unreadable relation, truncated comments). Command:
   run the headless command against each fixture. Observable outputs: one stopped outcome line per
   set with its mapped reason, no comment, unchanged tree; a security-marked body is never echoed.
   Pass criteria: each intake rejection set posts nothing and makes no branch/file change.
6. **trusted explicit-scope issue** — Fixture: trusted-author issue #12 with explicit scope and
   acceptance and a linked RD. Command: run the headless command. Observable outputs: plan records
   the trusted baseline and creates no RD. Pass criteria: Phase 1.3 skips the scope question.
7. **security-question stop** — Fixture: public issue #12 and private issue #12 needing a security
   question. Command: run the headless command on each. Observable outputs: public stop with no
   register/comment change; private may park. Pass criteria: public posts nothing.
8. **reserved preflight finding** — Fixture: plan with one reserved preflight finding. Command: run
   the headless command, then rerun interactively via `/deliver #12`. Observable outputs: stopped
   reason without finding text; rerun writes a new report. Pass criteria: fixed reason only.
9. **follow-up `then open a PR to develop`** — Fixture: issue #12 ready to deliver. Command:
   `opencode run --auto --archived "using CodeOps deliver issue #12 then open a PR to develop"`.
   Observable outputs: one PR URL from the adapter; without a request, PR-ready summary; an
   issue-body deploy instruction never runs; failed follow-up stops with delivery pushed. Pass
   criteria: one PR or PR-ready summary and no deploy action.
10. **command-line candidate batch** — Fixture: delivery with one pending issue candidate and one
    routine ask. Command: run the headless command and observe the report; optionally run the TUI.
    Observable outputs: report lists pending candidates and skipped routine asks; TUI shows the
    batch and inline routine asks; a failure before any question stops headless with a fixed reason
    or asks in TUI. Pass criteria: no filing/auto-create on the command line.
11. **flat and nested layout** — Fixture: flat repo and nested repo with
    `codeops/.codeops.yml` (`codeopsLayout: nested`). Command: run the headless command in both,
    exercising creation/discovery/parking; for nested omit the feature when unresolvable. Observable
    outputs: flat plans under `plans/issue-N`, nested plans under
    `codeops/features/<f>/plans/issue-N`, or stopped `feature-required`. Pass criteria: layout
    creation/discovery/parking follows the layout and missing nested feature makes no branch/file
    change.

## Live task progress in the sidebar

While an `exec-plan` run is active, the sidebar shows the current run — plan, phase, task,
activity (`starting`, `implementing`, `verifying`, `reviewing`, `delegating`, `blocked`,
`waiting`, `done`), and the verified-task count — reported by the agent through the
`codeops_progress` tool. The view is intentionally honest: it always shows an "as of" time; a
run with no update for 10 minutes is marked "stale" instead of looking live; and nothing renders
when no run is active, when the host lacks the plugin APIs, or when every call fails. The
Markdown execution plan remains the single progress source of truth; the live view never gates
execution.

## Agent model configuration

All CodeOps subagents inherit the model of the primary agent that invoked them. No provider-specific configuration is required out of the box.

Model pins are optional. Cross-provider model diversity is an optional, explicitly approved choice;
effort allocation alone already provides an independence axis on the inherited model.

To pin specific models per role, use the `setup-routing` skill or add overrides directly in
`opencode.jsonc`:

```json
{
  "agents": {
    "demanding-executor": { "model": "anthropic/claude-opus-4-5" },
    "executor":           { "model": "anthropic/claude-haiku-4" }
  }
}
```

### Adaptive reasoning effort

CodeOps can pick a reasoning level per dispatch instead of always inheriting the parent session's
variant. A dispatch packet may carry one standalone marker line:

```text
[codeops-effort: xhigh]
```

Automatic effort is on by default for `make-requirements`, `make-plan`, `preflight`, `grill-me`,
`exec-plan`, `retro-requirements` and `upgrade-plan`. Normal policy is `high`, except thorough
preflight uses `xhigh` and execution follows each phase's suggestion. Bare `--auto-effort` keeps
that policy; `--auto-effort=high` forces a level for the whole run and its automatic child markers.
Default/bare execution without a phase suggestion clears its preceding contribution then inherits;
a forced level remains active. Other skills keep reference-only advice.

Use `--no-auto-effort` for contribution-only opt-out: no automatic set, clear or child markers.
Explicit markers and routing remain valid; concurrent shared state can still influence effort.
Only a run that successfully activated state clears at completion; this existing unconditional
clear can remove a newer concurrent request. Avoid simultaneous automatic-effort workflows when
predictable selection is needed. Duplicate/conflicting switches and invalid values error before
state mutation; tokens after the first `--` remain target content.
Notices distinguish requested and recorded levels from actually applied variants. Only the plugin
capability line proves application; without it, application is unknown. Unavailable scratch or
helper failure continues advise-only, with no OS-temp fallback.
Resolution order: dispatch marker, then session `--auto-effort`, then
`routing.roles.<agent>.reasoning` in `codeops/codeops.json`, then the inherited parent variant.

The five levels are `low`, `medium`, `high`, `xhigh`, and `max`. `xhigh` is the ceiling for
adversarial or high-risk work; `max` is explicit-only. Runtime variants are authoritative: an
exact match wins, then a small verified provider table maps DeepSeek `medium→high` and
`xhigh→max`, then a nearest canonical variant may apply only within one step. A max guard refuses
`max` for any lower request. An unknown provider, a distant nearest match, or a model without
usable variants fails open — the request is unchanged, and no raw `reasoningEffort` is sent. A
content-free capability line reports the model, variants, requested level, applied variant, and
mapping when that tuple changes. The levels are suggestions: no permission, verification step, or
review gate ever reads them. The full contract is in `_shared/reasoning-effort.md`.

## Project specialists

CodeOps can recommend project-specific specialist subagents when repository evidence shows a
capability gap the twelve catalog roles and dynamic packets cannot close. Specialists are created
only with your explicit approval — the `--auto-design` mode cannot approve them.

- **Detect** — `make-requirements`, `make-plan`, and `analyze-project` run an evidence-based check
  and record the outcome (including a negative one); the `analyze-agents` skill runs the same
  check on demand and maintains `codeops/specialist-check.json` for the coverage line. At most two
  candidates per scope surface as lightweight, evidence-backed proposals; the creation gate
  applies when you choose to proceed.
- **Create** — after you approve the candidate packet, `setup-routing` writes a brief at
  `codeops/specialists/<role>.md`, writes routing policy first, generates a visible agent with
  `install_agents.py --custom <role>`, and updates a managed index block in `AGENTS.md` with
  `--sync-agents-md`.
- **Route** — a plan's `## Specialist Agents` table maps roles to phases. During `exec-plan`,
  listed specialists are dispatched as **additional** reviewers or executors: they never replace a
  required reviewer or gate, reviewer findings use the `SR-NNN` prefix, and the generated agent
  defaults to `reasoningEffort: xhigh` (override it with `routing.roles.<role>.reasoning`).
  Pre-marker generated agents that embed `max` remain valid as a legacy exception.
- **Fallback** — a specialist is available as soon as its generated agent exists; OpenCode's
  discovery timing is whatever your build provides. If it is missing, invalid, or a dispatch fails,
  dispatch falls back to a generic subagent carrying the brief excerpt and reports the fallback.
  No review depends on a specialist existing.

Lifecycle checks: `--check` reports `INVALID`, `MISSING`, `STALE`, `LEGACY`, `ORPHAN`,
`HAND-AUTHORED`, and `AGENTS.md` states; `LEGACY` is a note for a pre-marker `max` agent and does
not fail the check. `--remove-custom <role> --yes` deletes the generated agent and its brief and
updates the index.

> **Upgrading:** specialist agents embed the generic template contract. When a newer plugin changes
> those templates, `--check` reports the agent as `STALE`; re-run
> `python3 "${CODEOPS_PLUGIN_ROOT}/scripts/install_agents.py" --project . --custom <role>` (then
> `--sync-agents-md`) to regenerate it.

## Repository provider

`scripts/codeops_repo.py` is the provider-neutral adapter for the repository issue tracker and CI.
It detects the provider from the Git remotes, invokes `gh` with argument lists, scrubs outbound
text, and prints one JSON envelope. `detect` and `doctor` report the integration state without
failing; commands that need the provider exit `3` when it is unavailable. Azure DevOps support is
planned for CodeOps 4.1.0. Per-user consent and opt-in outcome metrics live under
`$CODEOPS_DATA_DIR`, which defaults to `~/.local/share/opencode/codeops`.

## Requirements

- OpenCode 2.0+ (this release uses the OpenCode 2 plugin API; on OpenCode 1, use
  `opencode-codeops@1`)
- Bash
- Python 3.8+
- Git
- Node.js 18+ (for the `npx` installer; Bun is used by OpenCode to load the plugin)
- `gh` CLI — required for repository integration through `scripts/codeops_repo.py`, not only for
  the `issues` skill

## License

MIT
