# Specification: effort binding and default activation

> **Parent**: [Index](00-index.md)
> **Requirements**: R-2, R-3, R-6–9, R-12
> **Decisions**: AR-1–3, AR-8, AR-10, AR-11

## One runtime binding

Move `runtimeID` into `setup()` so repeated setups through one imported module cannot accidentally
share an identity. Keep the validated owning worktree root and runtime ID in that setup closure.
Pass required repository context through every effort-path/read/trace call; no caller may omit
it and receive an OS-temp default. Reuse the scratch validator from 03-01.

| Integration point | Required behavior |
|---|---|
| Shell `create.before` | Continue exporting the installed `CODEOPS_PLUGIN_ROOT` for resources. Validate the shell CWD belongs to the owning worktree; export the exact ready runtime scratch directory. |
| Foreign-worktree shell CWD | Clear an inherited scratch binding, warn, and do not connect its writes to this instance's effort reader. Do not dynamically redirect only the writer. |
| Context effort read | Read only the validated current binding. Missing/unavailable storage must not activate a readable old override or an alternate root. |
| Optional trace | Use the same binding and safe append target. Tracing remains off by default and cannot create scratch at another root. |
| Plugin unload | Abort subscriptions as today; do not remove shared scratch. |

The actual host must demonstrate that context requests use the intended location binding.
Use the existing session lookup API only if a concrete host test needs a narrow location check.
Do not add a location registry or assume `ctx.location.project.canonical` is the current worktree.
If the bounded design cannot meet the acceptance cases, stop rather than invent a new transport.
AR-1/2/10.

## Python effort helper

Preserve `set`, `clear`, `status`, `--dir` and `--reasoning`; add required `--root <repository-directory>`
to all three subcommands. The caller supplies its intended repository context independently of
`--dir`. Resolve/verify that context using Git, then validate `--dir` as the expected existing
direct runtime child of its `codeops/tmp/` root. Reject the root itself, deeper descendants,
another repository, unsafe ancestors and missing directories. Do not derive authority solely
from the candidate directory's spelling. Use 03-01's child-only `GIT_` filtering rule for
every validation query; do not trust inherited repository/index/configuration overrides. AR-10.

Keep schema 1 with `reasoning` and `setAt`, the existing level allowlist and atomic
same-directory replacement. Handle `mkstemp`, write, replace and cleanup failures consistently
with exit 2 and a concise diagnostic; write nothing outside the validated directory.
`clear` and `status` use the identical guard. No new JSON owner/session schema is introduced.

All skill examples call the helper as:

```bash
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_effort.py" set \
  --root "$REPO_ROOT" --dir "$CODEOPS_TMPDIR" --reasoning high
```

`REPO_ROOT` here is a local shell variable resolved from the active Git worktree using 03-01's
child-only Git environment rule, not a new plugin-exported environment contract. Do not derive
it with an inherited-environment `git rev-parse`. Never interpolate issue text into this command.

## Default policy and options

The following is the complete supporting-skill set. AR-3/10:

| Skill | Default policy |
|---|---|
| `make-requirements` | `high` |
| `make-plan` | `high` |
| `preflight` | `high`; `xhigh` with `--thorough` |
| `grill-me` | `high` |
| `exec-plan` | Current phase's declared reasoning suggestion |
| `retro-requirements` | `high` |
| `upgrade-plan` | `high` |

| Input before the first `--` | Meaning |
|---|---|
| No effort option | Apply the listed normal policy automatically |
| `--auto-effort` | Explicitly request that same policy; backward-compatible spelling |
| `--auto-effort=<level>` | Force one of `low`, `medium`, `high`, `xhigh`, `max` for the whole run, including phases without a suggestion and automatically composed child markers |
| `--no-auto-effort` | Contribution-only opt-out described below |
| Repeated or conflicting effort switches, invalid level/value form | Argument error before state mutation |
| Any matching token after `--` | Target content, not an effort option |

Update the existing instruction-based option blocks; do not create an executable parser framework.
Other skills retain reference-only recommendations and gain no default automatic effort.
Preserve provider mapping and the explicit-only canonical `max` rule.

## Lifecycle, opt-out and no-suggestion phases

On successful default/explicit activation, record the requested level through the Python helper.
The next applicable model request may use it; neither the helper nor the skill can claim an
applied model variant solely because writing succeeded. On write failure, announce unavailable
automatic effort and continue advise-only without an OS-temp fallback. AR-2/10.

`--no-auto-effort` neither sets nor clears shared state. It suppresses effort markers that this
run would automatically derive for child packets, including coverage/phase-derived selection.
Preserve independently explicit dispatch markers and routing choices. Do not add a “disable all
reasoning” command. AR-8.

Maintain a local record of whether this invocation successfully set automatic state. Completion
cleanup uses the existing clear behavior only for an invocation that activated it, including
default activation; an opted-out invocation must not clear state at entry or exit.
In default/bare phase-following mode, a phase without a suggestion must not invent a level or
carry this run's previous automatic phase level: clear this run's preceding contribution if it
made one, then inherit. An explicit `--auto-effort=<level>` takes precedence: retain that forced
level for the whole run, including no-suggestion phases and automatically composed child markers.

**Accepted limit:** effort state is still shared, not owned per session. A concurrent run can
change an opted-out run's effective effort; an activating run's existing unconditional completion
clear can remove a newer concurrent contribution. Do not describe those operations as
ownership-safe. Avoid simultaneous automatic-effort workflows in one runtime when predictable
effort selection is needed. No restoration stack or ownership-lock fix is included. AR-8/10.

## Notices and instruction propagation

- Announce “automatic effort requested” with its level; report a recorded request separately
  from actual application.
- Use the existing plugin capability line as evidence for `requested→applied` and mapping.
  Without that evidence, application is unknown/unavailable, not inferred.
- Disclose the contribution-only opt-out limit in option documentation and its notice.
- Correct the exact current RD-03 FR-13 opt-in clause; do not rewrite the historical requirements
  ambiguity register or completed plans.
- Align the seven skill blocks, execution packet/inline/wrap-up instructions, shared effort and
  quality references, `_shared/coverage-hunt.md`, routing reference and README. In the coverage
  packet/allocation contract, suppress automatically selected effort markers for opt-out while
  preserving independent explicit markers/routing. Extend existing content assertions; add no
  transport or marker mechanism. Update the changelog.

All requirements above trace to AR-2/3/8/10. Changing default activation is a user-facing
skill-contract change; the release owner must assess its breaking-change impact without
hand-editing `package.json`, lockfiles or schema stamps.
