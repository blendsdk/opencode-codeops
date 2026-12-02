/**
 * Specification tests for the plugin's agent tool surface.
 *
 * These cases pin that the full plugin setup registers no Discovery tool, even
 * for a project whose config still enables Discovery, while the progress tool
 * keeps registering; and that the plugin entry carries no Discovery wiring.
 * The fixture isolates the home, temp, and data directories and the Discovery
 * port, so an implementation that still starts the page touches no real state
 * and leaves no listener once its cleanup runs.
 *
 * This is the specification oracle: a failing test means the implementation is
 * wrong, never the test.
 *
 * @module tool-surface.spec.test
 */

import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { createServer } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { after, describe, it } from "node:test"

/** Repository root: this file lives in `<root>/plugin/`. */
const ROOT = fileURLToPath(new URL("..", import.meta.url))

/** Fixture directories created by this suite; removed on exit. */
const fixtures = []

after(() => {
  while (fixtures.length > 0) {
    rmSync(fixtures.pop(), { recursive: true, force: true })
  }
})

/**
 * Create a throwaway project with a config that still enables Discovery.
 *
 * @returns {string} Absolute path to the project directory.
 */
function makeProject() {
  const dir = mkdtempSync(join(tmpdir(), "codeops-tool-surface-"))
  fixtures.push(dir)
  mkdirSync(join(dir, "codeops"))
  writeFileSync(
    join(dir, "codeops", "codeops.json"),
    JSON.stringify({
      schema: 1,
      mode: "strict",
      artifacts: { layout: "flat", root: "." },
      discovery: { enabled: true },
    })
  )
  return dir
}

/**
 * Find a port that is free right now, so a still-present listener never
 * collides with a real one.
 *
 * @returns {Promise<number>} A free TCP port on the loopback interface.
 */
async function freePort() {
  const server = createServer()
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  const { port } = server.address()
  await new Promise((resolve) => server.close(resolve))
  return port
}

/**
 * Build a fake server plugin context with a re-runnable capturing tool
 * transform; every tool name added by any transform run is recorded.
 *
 * @param {string} directory - Project directory reported by the context.
 * @returns {{ ctx: object, names: Set<string> }} The context and captured names.
 */
function makeContext(directory) {
  const names = new Set()
  const ctx = {
    location: { directory },
    app: { version: "2.0.26" },
    event: { subscribe: () => (async function* () {})() },
    session: { hook: async () => {} },
    shell: { hook: async () => {} },
    tool: {
      hook: async () => {},
      transform: async (callback) => {
        await callback({ add: (entry) => names.add(entry.name) })
      },
    },
    model: { list: async () => ({ data: [] }) },
  }
  return { ctx, names }
}

/**
 * Run a body with the given environment overrides, restoring every variable.
 *
 * @param {Record<string, string>} overrides - Variables to set for the body.
 * @param {() => Promise<void>} body - Work to run under the overrides.
 */
async function withEnv(overrides, body) {
  const previous = Object.fromEntries(Object.keys(overrides).map((key) => [key, process.env[key]]))
  Object.assign(process.env, overrides)
  try {
    await body()
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
}

describe("agent tool surface (ST-1)", () => {
  it("registers no codeops_discovery_* tool for a Discovery-enabled config", async () => {
    const project = makeProject()
    const env = {
      TMPDIR: project,
      HOME: project,
      CODEOPS_DATA_DIR: join(project, "data"),
      CODEOPS_DISCOVERY_PORT: String(await freePort()),
    }
    await withEnv(env, async () => {
      const { ctx, names } = makeContext(project)
      const plugin = (await import("../plugin/index.ts")).default
      const cleanup = await plugin.setup(ctx)
      try {
        const discovery = [...names].filter((name) => name.startsWith("codeops_discovery_"))
        assert.deepEqual(discovery, [], "no Discovery tool may register")
        assert.ok(names.has("codeops_progress"), "the progress tool must still register")
      } finally {
        if (typeof cleanup === "function") await cleanup()
      }
    })
  })
})

describe("plugin entry (ST-2)", () => {
  it("carries no Discovery import, wiring, or asset path", () => {
    const source = readFileSync(join(ROOT, "plugin", "index.ts"), "utf8")
    const mentions = source.split("\n").filter((line) => /discovery/i.test(line))
    assert.deepEqual(mentions, [], "plugin/index.ts must not mention Discovery")
  })
})
