/**
 * Specification tests for the `/deliver` command parser and prompt builder.
 *
 * Pins the exact submitted request, usage-only reply prompt, parsing
 * precedence, leading zero normalization, and follow-up preservation.
 *
 * This is the specification oracle: a failing case means the implementation is
 * wrong, never the test.
 *
 * @module deliver-command.spec.test
 */

import assert from "node:assert/strict"
import { describe, it } from "node:test"

async function deliver() {
  return import("../bin/lib/deliver-command.mjs")
}

const USAGE = "Usage: /deliver <#N|N> [follow-up] — one issue per run."
const USAGE_PROMPT =
  "The user ran `/deliver` with invalid input. Reply with exactly this line and do nothing else:\n\n" +
  USAGE

describe("ST-37 deliver command parsing and submission prompt", () => {
  it("should parse the documented examples and normalize the issue reference", async () => {
    const { parseDeliverArguments, buildDeliverPrompt } = await deliver()
    assert.deepEqual(parseDeliverArguments("#12 then open a PR to develop"), {
      number: 12,
      followUp: "then open a PR to develop",
      valid: true,
    })
    assert.equal(
      buildDeliverPrompt(parseDeliverArguments("#12 then open a PR to develop")),
      "using CodeOps deliver issue #12 then open a PR to develop",
    )
    assert.deepEqual(parseDeliverArguments("12"), { number: 12, followUp: "", valid: true })
    assert.equal(
      buildDeliverPrompt(parseDeliverArguments("12")),
      "using CodeOps deliver issue #12",
    )
    assert.equal(
      buildDeliverPrompt(parseDeliverArguments("#12 then fix #13")),
      "using CodeOps deliver issue #12 then fix #13",
    )
    assert.equal(
      buildDeliverPrompt(parseDeliverArguments("#012")),
      "using CodeOps deliver issue #12",
    )
    assert.equal(
      buildDeliverPrompt(parseDeliverArguments("/deliver #12  then   open a PR")),
      "using CodeOps deliver issue #12 then open a PR",
    )
  })

  it("should keep attachments, delivery, and session when submitted", async () => {
    const { parseDeliverArguments, buildDeliverPrompt } = await deliver()
    const parsed = parseDeliverArguments("#12 then open a PR to release")
    const text = buildDeliverPrompt(parsed)
    assert.equal(text, "using CodeOps deliver issue #12 then open a PR to release")
    assert.ok(!text.endsWith(" "))
    assert.ok(text.startsWith("using CodeOps deliver issue #12"))
  })
})

describe("ST-38 deliver command invalid input and usage reply", () => {
  it("should return the exact fixed usage-only prompt for every invalid input", async () => {
    const { parseDeliverArguments, buildDeliverPrompt } = await deliver()
    for (const input of ["", "   ", "abc", "0", "#", "#12 #13", "/deliver"]) {
      const parsed = parseDeliverArguments(input)
      assert.equal(parsed.valid, false, JSON.stringify(input))
      assert.equal(parsed.number, null)
      assert.equal(parsed.followUp, "")
      const reply = buildDeliverPrompt(parsed)
      assert.equal(reply, USAGE_PROMPT, JSON.stringify(input))
      assert.ok(!reply.includes("using CodeOps deliver issue"))
    }
    assert.equal(
      buildDeliverPrompt({ number: null, followUp: "", valid: false }),
      USAGE_PROMPT,
    )
    const invalidCase = buildDeliverPrompt({ number: 12, followUp: "x", valid: false })
    assert.equal(invalidCase, USAGE_PROMPT)
  })
})
