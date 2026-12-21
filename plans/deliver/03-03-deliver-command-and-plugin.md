# Deliver Command and Plugin: deliver — Take a Tracker Issue Through CodeOps

> **Document**: 03-03-deliver-command-and-plugin.md
> **Parent**: [Index](00-index.md)

## Overview

Add `/deliver` beside `/enhance`. `bin/lib/deliver-command.mjs` parses and builds the submitted
request; `plugin/index.ts` registers it behind the same feature detection as `/enhance` and logs
one content-free warning when a host lacks the command API. Slash commands do not run under
`opencode run`; the command is the TUI convenience entry (FR-1, FR-12, AR-158). No new dependency.

## Architecture

### Current Architecture

`bin/lib/enhance-command.mjs` exports `ENHANCE_COMMAND_NAME`, `ENHANCE_COMMAND_DESCRIPTION`,
`parseEnhanceArguments`, `buildEnhancePrompt`, and `registerEnhanceCommand`, with a `.d.mts`
declaration. `plugin/index.ts:556-566` calls the register function in a guarded block and uses
`warnContentFree` on false/throw. The plugin test asserts the registered command names are
`["enhance"]` (`plugin/enhance-command.spec.test.mjs:233-234`).

### Proposed Changes

Create `bin/lib/deliver-command.mjs` and `bin/lib/deliver-command.d.mts` with the same shape:

```js
export const DELIVER_COMMAND_NAME = "deliver"
export const DELIVER_COMMAND_DESCRIPTION = "Deliver one tracker issue through CodeOps — plan, preflight, execute, verify (usage: /deliver #N [follow-up])"
export const DELIVER_USAGE = "Usage: /deliver <#N|N> [follow-up] — one issue per run."
export function parseDeliverArguments(text) // -> { number: number|null, followUp: string, valid: boolean }
export function buildDeliverPrompt(input) // -> exact request text or usage-only reply prompt
export function registerDeliverCommand(ctx) // -> Promise<boolean>, feature-detected, never throws
```

### Parsing precedence (FR-12)

1. Trim the argument text; drop a leading `/deliver` token if a host passes it along.
2. Split on whitespace into tokens. The first token must match `#?<positive integer>` after
   optional leading whitespace; `#N` and `N` both parse (`N > 0`); leading zeroes are accepted as
   numeric but the canonical submitted reference is `#N` without leading zeroes (e.g. `#012` →
   `#12`).
3. If the next token is also a bare issue reference (`#N` or all-digit `N`) before any follow-up
   word, reject as multiple leading references (e.g. `#12 #13`).
4. Once the first non-reference token appears, every remaining token including later `#N` mentions
   is the follow-up text, joined with single spaces between tokens (whitespace is normalized;
   punctuation and later `#N` mentions are preserved).
5. Reject (usage only) when: empty/whitespace argument; first token not a valid positive issue
   reference (e.g. `abc`, `#`, `0`, `-1`); or multiple leading references.

### Submission and usage reply

- Valid input submits exactly `using CodeOps deliver issue #N` when there is no follow-up, or
  `using CodeOps deliver issue #N <follow-up>` when there is one, trimmed with no trailing space.
  The submitted request keeps the invocation's `sessionID`, attachments/files, and delivery.
- Invalid input shows exactly the usage line through a usage-only reply prompt and submits no
  deliver request. The full reply prompt is the exact fixed literal:

  ```text
  The user ran `/deliver` with invalid input. Reply with exactly this line and do nothing else:

  Usage: /deliver <#N|N> [follow-up] — one issue per run.
  ```

  `buildDeliverPrompt({ number: null, followUp: "", valid: false })` returns that exact text; it
  must not contain a `using CodeOps deliver issue` request.

### Plugin registration

- Import `registerDeliverCommand` in `plugin/index.ts`; add a guarded block after the `/enhance`
  block that calls it, warns once with a content-free message when false
  (`"The /deliver command is unavailable in this OpenCode build."`), and on throw logs one
  content-free warning (`"Could not register the /deliver command."`).
- `registerDeliverCommand` returns `false` without throwing when `ctx.command.transform` or
  `ctx.session.prompt` is missing or when transform fails; it adds one command named `deliver`
  whose `execute` catches submission errors so the host command loop never breaks.
- Feature detection and registration order: `/enhance` remains registered first; `/deliver` is
  added after it. Update `plugin/enhance-command.spec.test.mjs` expected names to
  `["enhance", "deliver"]` (or filter by name while still asserting both are registered) without
  weakening its existing checks.

## Error Handling

| Error Case | Handling Strategy | AR Ref |
|---|---|---|
| Host lacks command or session prompt API | Return `false`; plugin logs one content-free warning; no throw | FR-12 / AR-158 |
| Command transform throws | Return `false`; plugin logs one content-free warning | FR-12 / AR-158 |
| Submission (`session.prompt`) throws | Swallow inside `execute`; host command loop continues | FR-12 / AR-158 |
| Empty / non-numeric / `0` / multiple leading refs | Exact usage-only reply with the fixed usage line; no deliver request | FR-12 / AR-158 |
| Follow-up contains later `#N` | Treated as follow-up text | FR-12 / AR-158 |
| Attachments/files passed | Preserved on the submitted prompt | FR-12 / AR-158 |

## Testing Requirements

`plugin/deliver-command.spec.test.mjs` (new) covers ST-37…ST-38: exact submissions for
`/deliver #12 then open a PR to develop`, `/deliver 12`, `/deliver #12 then fix #13`; exact fixed
reply literal for empty, `abc`, `0`, `#12 #13`, and no deliver request.
`plugin/deliver-command-registration.spec.test.mjs` (new) covers ST-39: registration guard false
cases; one described command; attachments/delivery preserved; execute never throws; plugin setup
registers both commands when the API exists and completes without it.
`plugin/deliver-command.impl.test.mjs` covers parser whitespace/leading-zero/multiline follow-up
edge cases and the exact reply text. Update the existing enhance plugin test for two commands.
