/**
 * Specification tests for `/deliver` plugin registration.
 *
 * Covers feature-detected guards, one described command, attachment/session
 * preservation, execute error swallowing, and plugin setup wiring beside
 * `/enhance`.
 *
 * This is the specification oracle: a failing case means the implementation is
 * wrong, never the test.
 *
 * @module deliver-command-registration.spec.test
 */

import assert from "node:assert/strict"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { after, describe, it } from "node:test"

const fixtures = []

after(() => {
  while (fixtures.length > 0) rmSync(fixtures.pop(), { recursive: true, force: true })
})

async function deliver() {
  return import("../bin/lib/deliver-command.mjs")
}

function commandContext(options = {}) {
  const adds = []
  const prompts = []
  const ctx = {
    command: {
      transform: async (callback) => {
        if (options.transformFail) throw new Error("no editor")
        await callback({ add: (entry) => adds.push(entry) })
      },
    },
    session: {
      prompt: async (input) => {
        if (options.promptFail) throw new Error("prompt failed")
        prompts.push(input)
      },
    },
  }
  return { ctx, adds, prompts }
}

describe("ST-39 deliver command registration", () => {
  it("should return false without throwing when the host APIs are missing or transform fails", async () => {
    const { registerDeliverCommand } = await deliver()
    const prompt = async () => {}
    assert.equal(await registerDeliverCommand({}), false)
    assert.equal(await registerDeliverCommand({ command: {}, session: { prompt } }), false)
    assert.equal(
      await registerDeliverCommand({ command: { transform: async () => {} }, session: {} }),
      false,
    )
    assert.equal(
      await registerDeliverCommand({
        command: { transform: async () => { throw new Error("no editor") } },
        session: { prompt },
      }),
      false,
    )
  })

  it("should register one described deliver command, preserve prompt fields, never throw, and reply for invalid input", async () => {
    const { registerDeliverCommand } = await deliver()
    const { ctx, adds, prompts } = commandContext()
    assert.equal(await registerDeliverCommand(ctx), true)
    assert.equal(adds.length, 1)
    assert.equal(adds[0].name, "deliver")
    assert.match(adds[0].description, /deliver/i)
    const files = [{ uri: "file:///w/notes.md", name: "notes.md" }]
    await adds[0].execute({
      sessionID: "s1",
      prompt: { text: "#12 then open a PR to develop", files },
      delivery: "queue",
    })
    assert.deepEqual(prompts[0], {
      text: "using CodeOps deliver issue #12 then open a PR to develop",
      files,
      sessionID: "s1",
      delivery: "queue",
    })

    await adds[0].execute({ sessionID: "s1", prompt: { text: "abc" }, delivery: "steer" })
    assert.match(prompts[1].text, /^The user ran `\/deliver` with invalid input\./)
    assert.match(prompts[1].text, /Usage: \/deliver <#N\|N> \[follow-up\] — one issue per run\./)
    assert.equal(prompts[1].sessionID, "s1")
    assert.equal(prompts[1].delivery, "steer")

    const failing = commandContext({ promptFail: true })
    assert.equal(await registerDeliverCommand(failing.ctx), true)
    await failing.adds[0].execute({ sessionID: "s1", prompt: { text: "#12" }, delivery: "queue" })
  })

  it("should register both commands in plugin setup when supported and complete without the API", async () => {
    const base = mkdtempSync(join(tmpdir(), "codeops-deliver-registration-"))
    fixtures.push(base)
    const previousTmpdir = process.env.TMPDIR
    const previousHome = process.env.HOME
    process.env.TMPDIR = base
    process.env.HOME = base
    const warnings = []
    const originalWarn = console.warn
    console.warn = (...args) => warnings.push(args.join(" "))
    try {
      const plugin = (await import("../plugin/index.ts")).default
      const adds = []
      const ctx = {
        location: { directory: base },
        app: { version: "2.0.26" },
        event: { subscribe: () => (async function* () {})() },
        session: { hook: async () => {}, prompt: async () => {} },
        shell: { hook: async () => {} },
        tool: { hook: async () => {} },
        model: { list: async () => ({ data: [] }) },
        command: {
          transform: async (callback) => {
            await callback({ add: (entry) => adds.push(entry) })
          },
        },
      }
      const cleanup = await plugin.setup(ctx)
      assert.deepEqual(adds.map((entry) => entry.name), ["enhance", "deliver"])
      await cleanup()

      const noCommands = { ...ctx }
      delete noCommands.command
      const cleanupWithout = await plugin.setup(noCommands)
      assert.equal(typeof cleanupWithout, "function")
      await cleanupWithout()
      assert.ok(warnings.some((line) => line.includes("/deliver command is unavailable")))
    } finally {
      console.warn = originalWarn
      if (previousTmpdir === undefined) delete process.env.TMPDIR
      else process.env.TMPDIR = previousTmpdir
      if (previousHome === undefined) delete process.env.HOME
      else process.env.HOME = previousHome
    }
  })
})
