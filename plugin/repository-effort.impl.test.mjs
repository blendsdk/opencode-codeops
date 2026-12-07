/**
 * Setup identity, directory-replacement and private trace hardening for the real plugin.
 * Only the external host/model surface is supplied by the test.
 * @module repository-effort.impl.test
 */
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import {
  mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, it } from "node:test"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")

/** Allocate a real Git worktree with per-test cleanup and neutral fixture Git configuration. */
function repository(t) {
  const root = mkdtempSync(join(process.env.CODEOPS_TMPDIR || tmpdir(), "repository-effort-impl-"))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)))
  assert.equal(spawnSync("git", ["init", "--quiet"], { cwd: root, env }).status, 0)
  return root
}

/** Bind the actual plugin to one directory and expose only its public hooks to probes. */
async function setup(t, root) {
  const hooks = { session: [], shell: [], tool: [] }
  const ctx = {
    location: { directory: root },
    app: { version: "2.0.26" },
    event: { subscribe: () => (async function* () {})() },
    session: { hook: async (name, callback) => { hooks.session.push([name, callback]) } },
    shell: { hook: async (name, callback) => { hooks.shell.push([name, callback]) } },
    tool: { hook: async (name, callback) => { hooks.tool.push([name, callback]) } },
    model: { list: async () => ({ data: [{
      providerID: "openai", id: "fixture", variants: [{ id: "high", settings: { reasoningEffort: "high" } }],
    }] }) },
  }
  const plugin = (await import("./index.ts")).default
  t.after(await plugin.setup(ctx))
  return hooks
}

/** Run every context hook with an otherwise unchanged request. */
async function request(hooks) {
  const event = { sessionID: "ses_probe", agent: "build", model: { providerID: "openai", id: "fixture" },
    system: [], options: { preserve: true } }
  for (const [name, callback] of hooks.session) if (name === "context") await callback(event)
  return event.options
}

/** Get the actual shell export, including its inherited-binding clearing behavior. */
async function binding(hooks, root, inherited) {
  const event = { command: "true", cwd: root, timeout: 1000, shell: "/bin/sh",
    env: { CODEOPS_TMPDIR: inherited } }
  await hooks.shell.find(([name]) => name === "create.before")[1](event)
  return event.env.CODEOPS_TMPDIR
}

/** Write valid state through the real independently rooted Python CLI. */
function set(root, dir) {
  const result = spawnSync("python3", [join(ROOT, "scripts", "codeops_effort.py"), "set",
    "--root", root, "--dir", dir, "--reasoning", "high"], { encoding: "utf8", timeout: 10000 })
  assert.equal(result.status, 0, result.stderr)
}

describe("plugin repository binding hardening", () => {
  it("keeps same-repository setup instances distinct without sharing their effort files", async (t) => {
    const root = repository(t)
    const first = await setup(t, root)
    const second = await setup(t, root)
    const one = await binding(first, root)
    const two = await binding(second, root)
    assert.notEqual(one, two)
    set(root, one)
    assert.equal((await request(first)).reasoningEffort, "high")
    assert.deepEqual(await request(second), { preserve: true })
  })

  it("refuses a replaced runtime directory rather than reading or overwriting its foreign contents", async (t) => {
    const root = repository(t)
    const hooks = await setup(t, root)
    const dir = await binding(hooks, root)
    set(root, dir)
    const oldBytes = readFileSync(join(dir, "reasoning-effort.json"))
    const retired = join(dirname(dir), "retired-owned-directory")
    renameSync(dir, retired)
    mkdirSync(dir)
    const foreign = '{"schema":1,"reasoning":"high","setAt":"foreign"}\n'
    writeFileSync(join(dir, "reasoning-effort.json"), foreign)
    assert.deepEqual(await request(hooks), { preserve: true })
    assert.equal(await binding(hooks, root, dir), undefined)
    assert.equal(readFileSync(join(dir, "reasoning-effort.json"), "utf8"), foreign)
    assert.deepEqual(readFileSync(join(retired, "reasoning-effort.json")), oldBytes)
  })

  it("creates private trace files without altering unrelated runtime content", async (t) => {
    const previous = process.env.CODEOPS_EFFORT_TRACE
    process.env.CODEOPS_EFFORT_TRACE = "1"
    t.after(() => {
      if (previous === undefined) delete process.env.CODEOPS_EFFORT_TRACE
      else process.env.CODEOPS_EFFORT_TRACE = previous
    })
    const root = repository(t)
    const hooks = await setup(t, root)
    const dir = await binding(hooks, root)
    writeFileSync(join(dir, "unrelated"), "owned by another in-flight operation\n")
    set(root, dir)
    await request(hooks)
    assert.equal(statSync(join(dir, "reasoning-effort-trace.jsonl")).mode & 0o777, 0o600)
    assert.equal(readFileSync(join(dir, "unrelated"), "utf8"), "owned by another in-flight operation\n")
  })
})
