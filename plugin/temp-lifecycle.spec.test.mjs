/**
 * Specification tests for the scratch-directory lifecycle.
 *
 * The plugin exports one scratch directory (`$CODEOPS_TMPDIR`) per plugin
 * runtime, and every session served by that runtime shares it. Deleting the
 * directory when a plugin instance unloads destroys in-flight scratch files of
 * sessions that are still running, so the contract is: the plugin never
 * deletes the shared directory. Age alone cannot prove that another runtime is
 * inactive, so abandoned directories require owner-reviewed manual cleanup.
 *
 * This is the regression oracle for that contract: a failure here means the
 * repository reintroduced early deletion, never that the test is wrong.
 *
 * @module temp-lifecycle.spec.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import {
  existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, utimesSync, writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { describe, it } from "node:test"
import { fileURLToPath } from "node:url"

/** Package resources are independent of the consumer fixture repository. */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")

/**
 * Read a repository file as UTF-8 text.
 * @param {string} relativePath - Path relative to the repository root.
 * @returns {string} The file contents.
 */
function read(relativePath) {
  return readFileSync(join(ROOT, relativePath), "utf8")
}

describe("scratch-directory lifecycle", () => {
  it("keeps the plugin free of scratch-directory deletion", () => {
    const plugin = read("plugin/index.ts")
    assert.doesNotMatch(plugin, /removeSessionTmpDir/)
    assert.doesNotMatch(plugin, /cleanStaleTmpDirs/)
    assert.match(plugin, /controller\.abort\(\)/)
  })

  it("keeps the temp hygiene module free of exact-directory deletion", () => {
    assert.doesNotMatch(read("bin/lib/tmp-hygiene.mjs"), /removeSessionTmpDir/)
    assert.doesNotMatch(read("bin/lib/tmp-hygiene.d.mts"), /removeSessionTmpDir/)
  })

  it("should remove obsolete age-sweep APIs rather than keep a misleading cleanup entry point", () => {
    for (const path of ["bin/lib/tmp-hygiene.mjs", "bin/lib/tmp-hygiene.d.mts"]) {
      assert.doesNotMatch(read(path), /cleanStaleTmpDirs/, path)
    }
  })

  it("should preserve old foreign content, the current runtime and ignore metadata across setup and unload", async (t) => {
    // Fixture allocation is standalone tooling, not a fallback for plugin runtime scratch.
    const base = mkdtempSync(join(process.env.CODEOPS_TMPDIR || tmpdir(), "codeops-lifecycle-"))
    t.after(() => rmSync(base, { recursive: true, force: true }))
    const root = realpathSync(base)
    const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)))
    const initialized = spawnSync("git", ["init", "--quiet"], {
      cwd: root, env, encoding: "utf8", timeout: 10000,
    })
    assert.equal(initialized.status, 0, initialized.stderr)
    const scratch = join(root, "codeops", "tmp")
    const foreign = join(scratch, "foreign-runtime")
    mkdirSync(foreign, { recursive: true })
    const preserved = new Map([
      [join(scratch, ".gitignore"), "*\n"],
      [join(foreign, "active-session.log"), "another runtime still owns this\n"],
      [join(scratch, "unexpected-file"), "unknown activity\n"],
      [join(root, "user.txt"), "durable user content\n"],
    ])
    for (const [path, content] of preserved) writeFileSync(path, content)
    const old = new Date("2000-01-01T00:00:00Z")
    utimesSync(join(foreign, "active-session.log"), old, old)
    utimesSync(foreign, old, old)
    const shellHooks = []
    const plugin = (await import("./index.ts")).default
    const unload = await plugin.setup({
      location: { directory: root },
      app: { name: "fixture", version: "2.0.26", channel: "stable" },
      event: { subscribe: () => (async function* () {})() },
      session: { hook: async () => {} },
      shell: { hook: async (name, callback) => { shellHooks.push([name, callback]) } },
      tool: { hook: async () => {} },
      model: { list: async () => ({ data: [] }) },
    })
    let unloaded = false
    const cleanup = async () => {
      if (!unloaded) { unloaded = true; await unload() }
    }
    t.after(cleanup)
    const event = { command: "true", cwd: root, timeout: 1000, shell: "/bin/sh", env: {} }
    const hook = shellHooks.find(([name]) => name === "create.before")
    assert.ok(hook, "the runtime must export ready scratch through the shell hook")
    await hook[1](event)
    const runtime = event.env.CODEOPS_TMPDIR
    assert.equal(typeof runtime, "string")
    assert.equal(dirname(runtime), scratch)
    assert.equal(realpathSync(runtime), runtime, "fixture writes must not follow an unsafe runtime link")
    preserved.set(join(runtime, "in-flight.log"), "the shared runtime is still in use\n")
    writeFileSync(join(runtime, "in-flight.log"), preserved.get(join(runtime, "in-flight.log")))
    for (const [path, content] of preserved) assert.equal(readFileSync(path, "utf8"), content, path)
    await cleanup()
    assert.equal(existsSync(runtime), true, "unload must not remove the shared runtime directory")
    assert.equal(existsSync(foreign), true, "age is not proof of inactivity")
    for (const [path, content] of preserved) assert.equal(readFileSync(path, "utf8"), content, path)
  })

  it("should document owner-reviewed leftovers without automatic age-only or blanket recursive deletion", () => {
    for (const path of ["_shared/workspace-hygiene.md", "README.md"]) {
      const content = read(path).replace(/\s+/g, " ")
      assert.match(content, /(?:owner.review|manual cleanup|manually.{0,80}(?:review|clean))/i, path)
      for (const clause of content.split(/[.!?;]\s+/)) {
        if (/\b(?:not|never|no longer|without|stop|stops|stopped)\b/i.test(clause)) continue
        assert.doesNotMatch(clause, /(?:sweeps?|deletes?|removes?).{0,100}(?:abandoned|(?:older than|after)\s+(?:seven|7)\s+days)/i, path)
      }
      assert.doesNotMatch(content, /\brm\s+-(?:rf|fr)\s+(?:--\s+)?["']?(?:\$(?:CODEOPS_TMPDIR|\{CODEOPS_TMPDIR\})|[^\s`"']*codeops\/tmp(?:\/<runtime-id>)?)\/?["']?(?=\s|$|[;`])/, path)
    }
  })
})
