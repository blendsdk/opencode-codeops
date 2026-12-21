/**
 * Implementation tests for the `/deliver` command helper.
 *
 * Covers whitespace, leading zeroes, multiline follow-up normalization,
 * explicit/invalid option precedence, exact reply text, and host failure
 * behavior.
 *
 * @module deliver-command.impl.test
 */

import assert from "node:assert/strict"
import { describe, it } from "node:test"

async function deliver() {
  return import("../bin/lib/deliver-command.mjs")
}

describe("deliver command implementation edges", () => {
  it("should trim and normalize whitespace and leading zeroes in references and follow-ups", async () => {
    const { parseDeliverArguments, buildDeliverPrompt } = await deliver()
    assert.deepEqual(parseDeliverArguments("  #0012   then\n  open\t a PR  "), {
      number: 12,
      followUp: "then open a PR",
      valid: true,
    })
    assert.equal(
      buildDeliverPrompt(parseDeliverArguments("  #0012   then\n  open\t a PR  ")),
      "using CodeOps deliver issue #12 then open a PR",
    )
    assert.deepEqual(parseDeliverArguments("12 then #13 follow-up"), {
      number: 12,
      followUp: "then #13 follow-up",
      valid: true,
    })
  })

  it("should reject multiple leading references before any follow-up token", async () => {
    const { parseDeliverArguments } = await deliver()
    for (const input of ["#12 #13", "12 13", "12 #13 then open a PR", "#012 0"]) {
      assert.equal(parseDeliverArguments(input).valid, false, input)
    }
  })

  it("should return the exact fixed reply text and swallow prompt failures", async () => {
    const { DELIVER_USAGE, buildDeliverPrompt, registerDeliverCommand } = await deliver()
    assert.equal(DELIVER_USAGE, "Usage: /deliver <#N|N> [follow-up] — one issue per run.")
    const reply = buildDeliverPrompt({ number: null, followUp: "", valid: false })
    assert.equal(
      reply,
      "The user ran `/deliver` with invalid input. Reply with exactly this line and do nothing else:\n\n" +
        "Usage: /deliver <#N|N> [follow-up] — one issue per run.",
    )
    let calls = 0
    const adds = []
    const ctx = {
      command: {
        transform: async (callback) => {
          await callback({ add: (entry) => adds.push(entry) })
        },
      },
      session: {
        prompt: async () => {
          calls += 1
          throw new Error("host failed")
        },
      },
    }
    assert.equal(await registerDeliverCommand(ctx), true)
    await adds[0].execute({ sessionID: "s", prompt: { text: "#12" }, delivery: "queue" })
    assert.equal(calls, 1, "the host prompt was attempted and its failure swallowed")
  })

  it("should submit exactly one prompt for a valid input and handle a missing text field", async () => {
    const { registerDeliverCommand } = await deliver()
    const adds = []
    const prompts = []
    const ctx = {
      command: { transform: async (callback) => { await callback({ add: (entry) => adds.push(entry) }) } },
      session: { prompt: async (input) => prompts.push(input) },
    }
    await registerDeliverCommand(ctx)
    await adds[0].execute({ sessionID: "s", prompt: {}, delivery: "queue" })
    assert.equal(prompts.length, 1)
    assert.match(prompts[0].text, /invalid input/)
    assert.equal(prompts[0].sessionID, "s")
    assert.equal(prompts[0].delivery, "queue")
  })
})
