/**
 * The `/deliver` command: hand one tracker issue to the CodeOps deliver skill.
 *
 * The command normalizes an issue reference and optional follow-up text into
 * the exact trigger message understood by the deliver skill, or replies with
 * the fixed usage line for invalid input. Registration is feature-detected
 * and never throws.
 *
 * @module deliver-command
 */

/** Name of the slash command. */
export const DELIVER_COMMAND_NAME = "deliver"

/** Text shown in command lists. */
export const DELIVER_COMMAND_DESCRIPTION =
  "Deliver one tracker issue through CodeOps — plan, preflight, execute, verify (usage: /deliver #N [follow-up])"

/** The exact usage line shown for invalid input. */
export const DELIVER_USAGE = "Usage: /deliver <#N|N> [follow-up] — one issue per run."

const USAGE_REPLY =
  "The user ran `/deliver` with invalid input. Reply with exactly this line and do nothing else:\n\n" +
  DELIVER_USAGE

const LEADING_COMMAND_RE = /^\/deliver(?=\s|$)/
const ISSUE_REF_RE = /^#?([0-9]+)$/
const BARE_ISSUE_RE = /^#?[0-9]+$/

/**
 * Parse the text typed after `/deliver`.
 *
 * A leading `/deliver` token is dropped if present, the first token must be a
 * positive issue reference (`#N` or `N`), and a second bare issue reference
 * before any follow-up word rejects the input. Everything from the first
 * follow-up token onward is kept as normalized follow-up text.
 *
 * @param {string|undefined} text - The text typed after `/deliver`.
 * @returns {{ number: number|null, followUp: string, valid: boolean }} The parsed input.
 */
export function parseDeliverArguments(text) {
  const rest = String(text ?? "").trim().replace(LEADING_COMMAND_RE, "").trim()
  if (!rest) return { number: null, followUp: "", valid: false }
  const tokens = rest.split(/\s+/)
  const match = ISSUE_REF_RE.exec(tokens[0])
  if (!match) return { number: null, followUp: "", valid: false }
  const number = Number.parseInt(match[1], 10)
  if (!Number.isSafeInteger(number) || number <= 0) {
    return { number: null, followUp: "", valid: false }
  }
  if (tokens.length > 1 && BARE_ISSUE_RE.test(tokens[1])) {
    return { number: null, followUp: "", valid: false }
  }
  return { number, followUp: tokens.slice(1).join(" "), valid: true }
}

/**
 * Build the prompt text submitted for one `/deliver` invocation.
 *
 * @param {{ number: number|null, followUp: string, valid: boolean }} input - Parsed input.
 * @returns {string} The exact deliver request, or the fixed usage-only reply.
 */
export function buildDeliverPrompt(input) {
  const value = input ?? {}
  if (!value.valid || !Number.isSafeInteger(value.number) || value.number <= 0) {
    return USAGE_REPLY
  }
  const followUp = typeof value.followUp === "string" ? value.followUp.trim() : ""
  return `using CodeOps deliver issue #${value.number}${followUp ? ` ${followUp}` : ""}`
}

/**
 * Register `/deliver` on a server plugin context.
 *
 * @param {unknown} ctx - The plugin context.
 * @returns {Promise<boolean>} `false` when the host lacks the command or
 *   session-prompt API, or the registration failed; never throws.
 */
export async function registerDeliverCommand(ctx) {
  const context = /** @type {any} */ (ctx)
  if (typeof context?.command?.transform !== "function") return false
  if (typeof context?.session?.prompt !== "function") return false
  try {
    await context.command.transform((editor) =>
      editor.add({
        name: DELIVER_COMMAND_NAME,
        description: DELIVER_COMMAND_DESCRIPTION,
        async execute({ sessionID, prompt, delivery }) {
          try {
            const text = buildDeliverPrompt(parseDeliverArguments(prompt?.text))
            await context.session.prompt({ ...prompt, sessionID, text, delivery })
          } catch {
            // A failed submission must never break the host's command loop.
          }
        },
      })
    )
    return true
  } catch {
    return false
  }
}
