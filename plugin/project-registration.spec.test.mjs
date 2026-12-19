/**
 * Specification tests for project registration when OpenCode opens a folder.
 *
 * The plugin loads in every directory, so registration must be selective,
 * quiet, and harmless: only a CodeOps project root is added, an existing entry
 * is not rewritten, and a damaged registry never breaks a session.
 * @module project-registration.spec.test
 */
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import {
  existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { after, describe, it } from "node:test"

/** Owned fixture trees, removed even when an assertion fails. */
const fixtures = []
after(() => {
  for (const fixture of fixtures.splice(0)) rmSync(fixture, { recursive: true, force: true })
})

/** Allocate a fixture outside any repository and return its canonical path. */
function fixture(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  fixtures.push(dir)
  return realpathSync.native(dir)
}

/** Run Git in a fixture without inherited repository redirects. */
function git(cwd, args) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)))
  const result = spawnSync("git", args, { cwd, env, encoding: "utf8", timeout: 10000 })
  assert.equal(result.status, 0, result.stderr)
}

/** A Git repository that is a CodeOps project through `codeops/codeops.json`. */
function configuredRepository() {
  const root = fixture("codeops-registration-")
  git(root, ["init", "--quiet"])
  mkdirSync(join(root, "codeops"))
  writeFileSync(join(root, "codeops", "codeops.json"), "{}\n")
  mkdirSync(join(root, "src"))
  return root
}

/** Point the home directory at a fixture for one test. */
function useHome(t) {
  const home = fixture("codeops-registration-home-")
  const before = process.env.HOME
  process.env.HOME = home
  t.after(() => {
    if (before === undefined) delete process.env.HOME
    else process.env.HOME = before
  })
  return home
}

/** Registry file inside a home. */
function registryFile(home) {
  return join(home, ".codeops", "project-registry.json")
}

/** Start the imported plugin with a minimal real-host-shaped boundary, then let deferred work run. */
async function open(t, directory) {
  const ctx = {
    location: { directory },
    app: { name: "fixture", version: "2.0.26", channel: "stable" },
    event: { subscribe: () => (async function* () {})() },
    session: { hook: async () => {} },
    shell: { hook: async () => {} },
    tool: { hook: async () => {} },
    model: { list: async () => ({ data: [] }) },
  }
  const plugin = (await import("../plugin/index.ts")).default
  const unload = await plugin.setup(ctx)
  t.after(async () => { await unload() })
  await new Promise((resolve) => setImmediate(resolve))
  await new Promise((resolve) => setImmediate(resolve))
}

describe("opening a folder registers CodeOps projects only", () => {
  it("registers the project root when a subfolder of a CodeOps project is opened", async (t) => {
    const home = useHome(t)
    const root = configuredRepository()
    await open(t, join(root, "src"))
    const projects = JSON.parse(readFileSync(registryFile(home), "utf8")).projects
    assert.deepEqual(projects.map((entry) => entry.path), [root])
  })

  it("does not register a plain repository or a folder outside Git", async (t) => {
    const home = useHome(t)
    const plain = fixture("codeops-registration-plain-")
    git(plain, ["init", "--quiet"])
    mkdirSync(join(plain, ".opencode"))
    await open(t, plain)
    await open(t, fixture("codeops-registration-loose-"))
    assert.equal(existsSync(registryFile(home)), false)
  })

  it("leaves an existing entry untouched", async (t) => {
    const home = useHome(t)
    const root = configuredRepository()
    mkdirSync(join(home, ".codeops"))
    const content = JSON.stringify({ schema: 1, projects: [{ path: root, registeredAt: "x", lastSeen: "x" }] })
    writeFileSync(registryFile(home), content)
    const before = statSync(registryFile(home)).mtimeMs
    await open(t, root)
    assert.equal(readFileSync(registryFile(home), "utf8"), content)
    assert.equal(statSync(registryFile(home)).mtimeMs, before)
  })

  it("ignores a damaged registry without failing the session", async (t) => {
    const home = useHome(t)
    const root = configuredRepository()
    mkdirSync(join(home, ".codeops"))
    writeFileSync(registryFile(home), "{not json")
    const lines = []
    const original = console.warn
    console.warn = (...args) => lines.push(args.join(" "))
    t.after(() => { console.warn = original })
    await open(t, root)
    assert.equal(readFileSync(registryFile(home), "utf8"), "{not json")
    assert.ok(!lines.some((line) => /registry/i.test(line)), lines.join("\n"))
  })
})
