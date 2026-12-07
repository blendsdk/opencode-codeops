# Reasoning effort (shared contract)

> **CodeOps Artifact Schema**: 1

CodeOps subagents normally inherit the parent session's model variant, so a top-tier parent
would pay top-tier reasoning cost for every child dispatch. Adaptive reasoning effort lets an
explicit source pick a level per dispatch or per skill run. This document is the shipped
contract consumed by the plugin and the skills. It is advisory by design and never a gate.

## Levels

| Level | Meaning | Typical work |
| ----- | ------- | ------------ |
| `low` | Mechanical, fully specified, deterministic verification | Docs and formatting edits, renames, config updates |
| `medium` | Ordinary bounded feature work with known patterns | Standard implementation phases, recon, single-file reviews |
| `high` | Correctness- or security-sensitive, cross-cutting, or planning/review work | Requirements, planning, correctness/security review, ambiguous implementation |
| `xhigh` | Adversarial or high-risk analysis | Thorough preflight, complex or sensitive phases, challenger |
| `max` | Explicit critical only | Explicit user request; never a default |

The five levels are the complete suggestion vocabulary. `xhigh` is the default ceiling for
adversarial and high-risk work; `max` is explicit-only. The one exception is the verified DeepSeek
mapping `xhigh→max`.

A level is applied through the model's own variant options. Runtime variants are authoritative:
an exact canonical variant wins. When the model does not expose the request, a small verified
provider table supplies the alias:

| Provider | Verified mapping |
| -------- | ---------------- |
| `openai`, `anthropic` | identity for `low`, `medium`, `high`, `xhigh`, `max` |
| `deepseek` | `medium→high`, `xhigh→max`, `none→none` |

Otherwise the nearest exposed canonical variant applies only when it is at most one step away.
A nearest `max` is never selected for a lower request, and `none` stays exact-match only: mapping
it to a reasoning level would enable reasoning the caller disabled. Every other case fails open —
the request is unchanged and the disclosure reports `mapping=fail-open`. `default` is never a
level. Routing policy is project configuration, not a suggestion:
`routing.roles.<agent>.reasoning` may name any value from the provider enum (`none`, `minimal`,
`low`, `medium`, `high`, `xhigh`, `max`).

The deepseek flash model in this environment exposes `low`, `high`, and `max`, so a `medium`
suggestion resolves to `high` there. Confirm the active model's set by enabling
`CODEOPS_EFFORT_TRACE=1` and reading `variantLevels` on an apply line.

## Marker grammar

A dispatch marker is one standalone line in a dispatch message:

```text
[codeops-effort: <level>]
```

- The whole trimmed line must match `^\[codeops-effort:\s*(low|medium|high|xhigh|max)\]\s*$`.
- The level is exactly lower-case. Unknown or malformed markers are ignored, never errors.
- Only user-role text parts of a message are scanned; tool output, diffs, and quoted documents
  are never scanned.
- The first valid marker in message order wins; additional markers are ignored.
- The marker is deliberately distinct from the human-readable plan line
  `> **Reasoning**: ...`, so a quoted plan line can never act as a machine directive.

For quality-agent packets the marker follows the dispatch header; for packet kinds without a
header it is the first line. `exec-plan` owns the composition rule.

A captured marker is remembered for the whole session: every request in that session uses it
until a newer marker replaces it or the session ends. This is what keeps the marker effective
when the host passes a later user message to the request hook.

## Precedence

The most specific source wins:

```text
dispatch marker  >  session auto-effort  >  routing.roles[<agent>].reasoning  >  inherit parent variant
```

| Source | Scope | Owner |
| ------ | ----- | ----- |
| Dispatch marker | One child dispatch | `exec-plan` composes it from the phase suggestion or the run's forced level |
| Session auto-effort | Runtime-shared state requested by one skill run | Default activation or `--auto-effort` through `scripts/codeops_effort.py` |
| Routing role default | Project policy for one agent name | `codeops/codeops.json` → `routing.roles.<agent>.reasoning` |
| Inherit | Everything else | The child keeps the parent model and variant |

## Disclosure

When the resolved level or mapping changes, the plugin injects one content-free line:

```text
CodeOps effort: model=<provider>/<id>; variants=<a,b,c>; context=<limit>; requested=<level>; applied=<variant|unavailable>; mapping=<exact|alias|nearest|fail-open>
```

Identifiers are sanitized and length-capped. The line is deduplicated per session, contains no
prompt or file content, and is cleared when the session ends. Artifacts (the coverage map, the
preflight report, and the exec-plan summary) state `Effort: <requested>→<applied> (<mapping>)` and
the independence status. When no level is active, omit the effort field — never invent `default`.

Routing lookup applies only when the dispatching agent's name has an explicit `routing.roles`
entry. There are no built-in catalog defaults, hand-authored agents are untouched, and
generated specialists keep their embedded value unless the project adds a routing entry.

## Skill recommendation table

The seven supporting skills apply this normal policy by default and with a bare `--auto-effort`:

| Skill | Recommended level | Notes |
| ----- | ----------------- | ----- |
| `make-requirements` | `high` | Structured discovery and gap expansion |
| `make-plan` | `high` | Decomposition plus the Zero-Ambiguity Gate |
| `preflight` | `high`; `xhigh` with `--thorough` | Adversarial multi-dimension audit |
| `grill-me` | `high` | Branch-by-branch disambiguation |
| `exec-plan` | current phase's `Reasoning:` level | Bare flag follows the phase; `=<level>` forces a constant |
| `retro-requirements` | `high` | Nine-phase archaeology |
| `upgrade-plan` | `high` | Content gate plus structural migration |

Reference-only recommendations: `setup-codeops` and `setup-routing` use `high`;
`techdocs`, `analyze-project`, `clean-comments` and `outcome-review` use `medium`;
`roadmap`, `git-commit` and `issues` use `low`. They gain no automatic activation or effort flags.

Skills that accept `--auto-effort` are `make-requirements`, `make-plan`, `preflight`,
`grill-me`, `exec-plan`, `retro-requirements`, and `upgrade-plan`. Other skills document their
recommended levels for reference only and do not implement the flag.

## Plan suggestion derivation

`make-plan` derives an advisory level for every phase and every task mini-plan from signals it
already records:

| Signal | Suggested level |
| ------ | --------------- |
| Phase carries a complexity escalation approval, or a complex/adversarial tag | `xhigh` |
| Phase carries a security, financial-integrity, concurrency, performance-critical, compiler-semantics, or migration lens/risk tag | `high` |
| Docs/config/rename-only phase with deterministic verification | `low` |
| Any other non-trivial phase | `medium` |

Canonical `max` is never derived: it requires an explicit user choice. The runtime applies the
verified provider table and the one-step rule above, so the five levels remain valid suggestions
on every reasoning-capable model; an unmappable level fails open.

The line is written as `> **Reasoning**: <level> — <one-line reason>`. It is a suggestion: the
user may edit or delete it, and `exec-plan` never blocks on it. A plan without the line keeps
the inherited behavior.

## Auto-effort option

Automatic effort is on by default for exactly the seven supporting skills above.
Parse at most one exact standalone effort option before the first `--` sentinel, and remove it
before resolving targets, paths or modes. Repeated or conflicting switches, empty assignments,
invalid levels and invalid value forms (including `--no-auto-effort=<value>`) are argument
errors before any set, clear or other state mutation. Tokens at or after `--` are target content,
not effort options. This is an instruction contract, not an executable Markdown parser.

| Flag | Behavior |
| ---- | -------- |
| *(absent)* | Apply the skill's normal automatic policy; `exec-plan` follows each phase's suggestion |
| `--auto-effort` | Same normal policy; backward-compatible explicit enable |
| `--auto-effort=<level>` | Force the named level for the whole run; reject values outside the five-level set (`low`, `medium`, `high`, `xhigh`, `max`) |
| `--no-auto-effort` | Contribution-only opt-out: neither set nor clear shared state at entry or exit |

Example: `--auto-effort=xhigh` forces the adversarial level for the run; `--auto-effort=max` is
an explicit critical-only choice.

Semantics:

1. Announce `Automatic effort requested: <level>`. Record the request separately from actual
   application; successful helper output proves recording, not an applied model variant.
   Only the plugin's `CodeOps effort:` capability line establishes requested→applied mapping.
   Without capability evidence, actual application is unknown/unavailable; do not infer it.
2. Derive local `REPO_ROOT` using the child-only Git environment filter in
   [workspace-hygiene.md](workspace-hygiene.md), section `Repository context for effort commands`.
   With a ready binding, call
   `python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_effort.py" set --root "$REPO_ROOT" --dir "$CODEOPS_TMPDIR" --reasoning <level>`.
   Track successful activation in a local invocation record; do not infer it from existing state.
3. Only if this invocation successfully set state, clear at completion before the summary with
   `python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_effort.py" clear --root "$REPO_ROOT" --dir "$CODEOPS_TMPDIR"`.
   Report a failed clear rather than claiming cleanup succeeded.
4. An opted-out run neither sets nor clears at entry or exit. Suppress automatically derived
   child dispatch markers and the header's automatic `effort=` field, including phase/coverage
   allocation. Preserve independently explicit markers and routing choices. Announce
   `Automatic effort disabled for this run's contributions; shared concurrent state can still influence effective effort.`
5. Fail-open: when scratch, root discovery or the helper fails, announce automatic effort
   unavailable, continue advise-only, and use no OS-temp fallback. Do not mark activation
   successful. This does not disable independently explicit markers or routing.
6. Never a gate: effort affects cost and latency only. No readiness check, verification step,
   reviewer requirement, or finding gate may read it.

For `exec-plan`, default/bare phase-following mode uses the current phase's declared reasoning
suggestion. In a phase without a suggestion, clear this run's preceding contribution if it
successfully made one, then inherit; do not invent a level. The forced whole-run
`--auto-effort=<level>` takes precedence: retain that level in no-suggestion phases and all
automatically composed child markers. Do not clear the forced request at phase boundaries.

**Accepted shared-state limit:** state remains runtime-shared and last-writer-wins, not
session-isolated or ownership-safe. Concurrent state can influence an opted-out run's effort.
An activating run's existing unconditional completion clear can remove a newer concurrent
contribution. Avoid simultaneous automatic-effort workflows in one runtime when predictable
selection is needed. No restoration stack, ownership schema or locking is included.

## Optional tracing

Set `CODEOPS_EFFORT_TRACE=1` (or `true`) in the environment that starts OpenCode to record what
the plugin does. One content-free JSON line is appended per marker capture and per request to
`reasoning-effort-trace.jsonl` inside the runtime's scratch directory. Lines carry only a
timestamp, session id, event name, message id, agent name, level, source, chosen variant,
mapping source, and applied flag — never prompt text or file content. The trace lives with the rest of the runtime
scratch. Preserve shared runtime storage; remove only owned trace artifacts when safe, and
leave crash residue for owner-reviewed manual cleanup. Tracing is off by default and never affects a request.

## Suggestion-only guarantee

| Allowed | Forbidden |
| ------- | --------- |
| Printing a suggested level and its reason | Blocking a run because a level is missing or unsupported |
| Requesting a level through the normal automatic policy, an explicit flag, marker or routing entry | Overriding an explicit user plan edit with a derived default |
| Reporting the applied level and its source | Treating effort as an acceptance, review, or security control |
