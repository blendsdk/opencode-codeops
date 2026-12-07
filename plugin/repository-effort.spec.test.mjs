/**
 * Repository-bound effort specifications through the real plugin hooks and Python CLI.
 * Only the OpenCode host/model boundary is fake; Git and scratch files are real.
 */
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import {
  existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync,
  rmSync, symlinkSync, writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { basename, dirname, join, resolve } from "node:path"
import { after, describe, it } from "node:test"
import { fileURLToPath } from "node:url"
import {
  appendEffortTrace, readSessionEffort, resolveEffort, sessionEffortPath, sessionEffortTracePath,
} from "../bin/lib/reasoning-effort.mjs"

/** Installed package resources must remain distinct from the consumer repository. */
const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
/** Owned fixture trees, removed even when an assertion fails. */
const fixtures = []
after(() => {
  for (const fixture of fixtures.splice(0)) rmSync(fixture, { recursive: true, force: true })
})

/** Allocate a fixture outside the source repository and return its canonical path. */
function fixture() {
  const dir = mkdtempSync(join(process.env.CODEOPS_TMPDIR || tmpdir(), "codeops-repository-effort-"))
  fixtures.push(dir)
  return realpathSync(dir)
}

/** Run Git in the explicit fixture directory without inherited repository/config redirects. */
function git(cwd, args) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)))
  const result = spawnSync("git", args, { cwd, env, encoding: "utf8", timeout: 10000 })
  assert.equal(result.status, 0, result.stderr)
  return result.stdout.trim()
}

/** Create a real, independent Git repository; no commits or user config are needed. */
function repository() {
  const root = fixture()
  git(root, ["init", "--quiet"])
  return root
}

/** Build two linked worktrees in one owned tree using repository-local commit identity. */
function linkedRepositories() {
  const base = fixture()
  const root = join(base, "main")
  const linked = join(base, "linked ü with spaces")
  mkdirSync(root)
  git(root, ["init", "--quiet"])
  git(root, ["-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid",
    "-c", "commit.gpgsign=false", "commit", "--quiet", "--allow-empty", "-m", "fixture"])
  git(root, ["worktree", "add", "--quiet", "--detach", linked])
  return [root, linked]
}

/** Temporarily alter only named environment keys and restore them after the test. */
function environment(t, values) {
  const before = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]))
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  t.after(() => {
    for (const [key, value] of Object.entries(before)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  })
}

/** Capture the external warning sink without suppressing restoration after failure. */
function warnings(t) {
  const lines = []
  for (const method of ["warn", "error"]) {
    const original = console[method]
    console[method] = (...args) => lines.push(args.map(String).join(" "))
    t.after(() => { console[method] = original })
  }
  return lines
}

/** Start the same imported plugin with a minimal real-host-shaped boundary. */
async function setup(t, directory, variants = ["low", "medium", "high", "xhigh", "max"]) {
  const hooks = { session: [], shell: [], tool: [] }
  const ctx = {
    location: { directory },
    app: { name: "fixture", version: "2.0.26", channel: "stable" },
    event: { subscribe: () => (async function* () {})() },
    session: { hook: async (name, callback) => { hooks.session.push([name, callback]) } },
    shell: { hook: async (name, callback) => { hooks.shell.push([name, callback]) } },
    tool: { hook: async (name, callback) => { hooks.tool.push([name, callback]) } },
    model: { list: async () => ({ data: [{
      providerID: "openai", id: "fixture-model",
      variants: variants.map((id) => ({ id, settings: { reasoningEffort: id } })),
    }] }) },
  }
  const plugin = (await import("../plugin/index.ts")).default
  const unload = await plugin.setup(ctx)
  let unloaded = false
  const cleanup = async () => {
    if (!unloaded) { unloaded = true; await unload() }
  }
  t.after(cleanup)
  return { hooks, cleanup }
}

/** Invoke the actual shell hook with the SDK's mutable create.before event shape. */
async function shell(hooks, cwd, inherited = {}) {
  const event = { command: "true", cwd, timeout: 1000, shell: "/bin/sh", env: { ...inherited } }
  const entry = hooks.shell.find(([name]) => name === "create.before")
  assert.ok(entry, "setup must register the shell creation hook")
  await entry[1](event)
  return event.env
}

/** Invoke each real context hook and return the request and its capability disclosures. */
async function request(hooks, sessionID = "ses_repository") {
  const event = {
    sessionID, agent: "build", model: { providerID: "openai", id: "fixture-model" },
    options: { fixtureOption: "preserve" }, system: [],
  }
  assert.ok(hooks.session.some(([name]) => name === "context"))
  for (const [name, callback] of hooks.session) if (name === "context") await callback(event)
  return {
    ...event,
    lines: event.system.filter((entry) => entry.type === "text" && entry.text.startsWith("CodeOps effort:"))
      .map((entry) => entry.text),
  }
}

/** Write through the actual public Python CLI, independently passing repository authority. */
function setEffort(root, dir, reasoning = "high") {
  const result = spawnSync("python3", [
    join(PACKAGE_ROOT, "scripts", "codeops_effort.py"), "set",
    "--root", root, "--dir", dir, "--reasoning", reasoning,
  ], { encoding: "utf8", timeout: 10000, env: { ...process.env } })
  assert.equal(result.status, 0, result.stderr)
}

/** Assert the exact direct-child location and real Git exclusion of every storage target. */
function assertBinding(root, dir) {
  assert.equal(typeof dir, "string", "the shell must expose ready scratch")
  assert.equal(dirname(dir), join(root, "codeops", "tmp"))
  assert.equal(realpathSync(dir), dir)
  for (const name of ["probe", "reasoning-effort.json", "reasoning-effort-trace.jsonl"]) {
    git(root, ["check-ignore", "--quiet", join(dir, name)])
  }
  return { repositoryRoot: root }
}

describe("repository-bound plugin effort", () => {
  it("should read exactly the Python-written shell binding and disclose requested versus applied", async (t) => {
    environment(t, { CODEOPS_EFFORT_TRACE: undefined })
    const root = repository()
    const nested = join(root, "nested ü with spaces")
    mkdirSync(nested)
    const { hooks } = await setup(t, nested)
    const env = await shell(hooks, nested)
    assert.equal(env.CODEOPS_PLUGIN_ROOT, PACKAGE_ROOT)
    const context = assertBinding(root, env.CODEOPS_TMPDIR)
    setEffort(root, env.CODEOPS_TMPDIR)
    const state = join(env.CODEOPS_TMPDIR, "reasoning-effort.json")
    assert.equal(sessionEffortPath(basename(env.CODEOPS_TMPDIR), context), state)
    assert.equal(readSessionEffort(basename(env.CODEOPS_TMPDIR), context), "high")
    assert.equal(JSON.parse(readFileSync(state, "utf8")).reasoning, "high")
    const event = await request(hooks)
    assert.equal(event.options.reasoningEffort, "high")
    assert.equal(event.options.fixtureOption, "preserve")
    assert.equal(event.lines.length, 1)
    assert.match(event.lines[0], /requested=high; applied=high; mapping=exact/)
    assert.equal(existsSync(join(env.CODEOPS_TMPDIR, "reasoning-effort-trace.jsonl")), false)
  })

  for (const linked of [false, true]) {
    it(`should isolate two same-module setups in ${linked ? "linked worktrees" : "separate repositories"} and preserve scratch on unload`, async (t) => {
      const [a, b] = linked ? linkedRepositories() : [repository(), repository()]
      const first = await setup(t, a)
      const second = await setup(t, b)
      const one = (await shell(first.hooks, a)).CODEOPS_TMPDIR
      const two = (await shell(second.hooks, b)).CODEOPS_TMPDIR
      assertBinding(a, one)
      assertBinding(b, two)
      assert.notEqual(basename(one), basename(two), "runtime identity belongs to setup, not the module")
      setEffort(a, one, "high")
      assert.deepEqual((await request(second.hooks)).options, { fixtureOption: "preserve" })
      setEffort(b, two, "low")
      assert.equal((await request(first.hooks, "ses_first")).options.reasoningEffort, "high")
      assert.equal((await request(second.hooks, "ses_second")).options.reasoningEffort, "low")
      const before = [one, two].map((dir) => readFileSync(join(dir, "reasoning-effort.json")))
      await first.cleanup()
      await second.cleanup()
      for (const [index, dir] of [one, two].entries()) {
        assert.deepEqual(readFileSync(join(dir, "reasoning-effort.json")), before[index])
      }
    })
  }

  it("should retain nested shell bindings but clear and warn for foreign repositories and worktrees", async (t) => {
    const [root, linked] = linkedRepositories()
    const foreign = repository()
    const nested = join(root, "nested")
    mkdirSync(nested)
    const logs = warnings(t)
    const { hooks } = await setup(t, root)
    const own = (await shell(hooks, root)).CODEOPS_TMPDIR
    setEffort(root, own)
    assert.equal((await shell(hooks, nested, { CODEOPS_TMPDIR: own })).CODEOPS_TMPDIR, own)
    for (const cwd of [foreign, linked]) {
      const before = logs.length
      const rejected = await shell(hooks, cwd, { CODEOPS_TMPDIR: own })
      assert.ok(!rejected.CODEOPS_TMPDIR, "foreign shells must not retain an inherited writer binding")
      assert.equal(rejected.CODEOPS_PLUGIN_ROOT, PACKAGE_ROOT)
      assert.ok(logs.length > before, "a foreign worktree must produce a bounded warning")
      assert.ok(logs.slice(before).every((line) => line.length < 2048 && !/Error:.*\n\s+at /.test(line)))
      await shell(hooks, cwd, { CODEOPS_TMPDIR: own })
      assert.equal(logs.length, before + 1, "repeat failures for one root must not repeat warnings")
      assert.equal(existsSync(join(cwd, "codeops", "tmp")), false, "do not redirect only the writer")
    }
    assert.equal((await request(hooks)).options.reasoningEffort, "high")
    assert.equal((await shell(hooks, root)).CODEOPS_TMPDIR, own)
  })

  it("should reject malformed, oversized and non-regular state without altering request options", async (t) => {
    const root = repository()
    const { hooks } = await setup(t, root)
    const dir = (await shell(hooks, root)).CODEOPS_TMPDIR
    const context = assertBinding(root, dir)
    const state = join(dir, "reasoning-effort.json")
    for (const content of [
      "{", JSON.stringify({ schema: 2, reasoning: "high", setAt: "now" }),
      JSON.stringify({ schema: 1, reasoning: "extreme", setAt: "now" }),
      JSON.stringify({ schema: 1, reasoning: "high", setAt: "2026-01-01T00:00:00Z" })
        + " ".repeat(2 * 1024 * 1024),
    ]) {
      writeFileSync(state, content)
      assert.equal(readSessionEffort(basename(dir), context), undefined)
      assert.deepEqual((await request(hooks)).options, { fixtureOption: "preserve" })
    }
    rmSync(state)
    mkdirSync(state)
    assert.equal(readSessionEffort(basename(dir), context), undefined)
    assert.deepEqual((await request(hooks)).options, { fixtureOption: "preserve" })
    rmSync(state, { recursive: true })
    const outside = join(fixture(), "outside-state")
    const bytes = JSON.stringify({ schema: 1, reasoning: "high", setAt: "2026-01-01T00:00:00Z" })
    writeFileSync(outside, bytes)
    symlinkSync(outside, state)
    assert.equal(readSessionEffort(basename(dir), context), undefined)
    assert.deepEqual((await request(hooks)).options, { fixtureOption: "preserve" })
    assert.equal(readFileSync(outside, "utf8"), bytes)
  })

  it("should trace only in the same validated binding and never follow a trace symlink", async (t) => {
    environment(t, { CODEOPS_EFFORT_TRACE: "1" })
    const root = repository()
    const { hooks } = await setup(t, root)
    const dir = (await shell(hooks, root)).CODEOPS_TMPDIR
    const context = assertBinding(root, dir)
    setEffort(root, dir)
    await request(hooks)
    const trace = sessionEffortTracePath(basename(dir), context)
    assert.equal(trace, join(dir, "reasoning-effort-trace.jsonl"))
    const entries = readFileSync(trace, "utf8").trim().split("\n").map((line) => JSON.parse(line))
    assert.ok(entries.length > 0)
    const outside = join(fixture(), "outside-trace")
    writeFileSync(outside, "outside must survive\n")
    rmSync(trace)
    symlinkSync(outside, trace)
    assert.equal(appendEffortTrace(basename(dir), entries[0], context), false)
    await request(hooks, "ses_unsafe_trace")
    assert.equal(readFileSync(outside, "utf8"), "outside must survive\n")
  })

  // Initial storage failure must clear inherited writers, warn, and preserve output-only requests.
  it("should clear inherited foreign scratch and continue without fallback when codeops is initially a file", async (t) => {
    const root = repository()
    const collision = join(root, "codeops")
    const collisionBytes = "existing user file must survive\n"
    writeFileSync(collision, collisionBytes)
    const foreign = repository()
    const foreignDir = join(foreign, "codeops", "tmp", "foreign-runtime")
    mkdirSync(foreignDir, { recursive: true })
    writeFileSync(join(foreign, "codeops", "tmp", ".gitignore"), "*\n")
    setEffort(foreign, foreignDir, "high")
    const foreignState = join(foreignDir, "reasoning-effort.json")
    const stateBefore = readFileSync(foreignState)
    const foreignTrace = join(foreignDir, "reasoning-effort-trace.jsonl")
    const traceBytes = "foreign trace must survive unchanged\n"
    writeFileSync(foreignTrace, traceBytes)
    const osTemp = fixture()
    environment(t, { CODEOPS_TMPDIR: foreignDir, CODEOPS_EFFORT_TRACE: "1", TMPDIR: osTemp })
    const logs = warnings(t)
    const { hooks, cleanup } = await setup(t, root)
    const env = await shell(hooks, root, { CODEOPS_TMPDIR: foreignDir })
    assert.ok(!env.CODEOPS_TMPDIR, "an unavailable initial binding must clear the inherited writer")
    assert.equal(env.CODEOPS_PLUGIN_ROOT, PACKAGE_ROOT)
    assert.ok(logs.some((line) => /scratch|CODEOPS_TMPDIR|temp(?:orary)?|unavailable/i.test(line)),
      "initial scratch unavailability must produce an explicit warning")
    const event = await request(hooks, "ses_initial_unavailable")
    assert.deepEqual(event.options, { fixtureOption: "preserve" })
    assert.deepEqual(event.lines, [], "readable foreign state must not activate effort")
    await cleanup()
    assert.equal(readFileSync(collision, "utf8"), collisionBytes)
    assert.deepEqual(readFileSync(foreignState), stateBefore)
    assert.equal(readFileSync(foreignTrace, "utf8"), traceBytes)
    assert.deepEqual(readdirSync(foreignDir).sort(), ["reasoning-effort-trace.jsonl", "reasoning-effort.json"])
    assert.deepEqual(readdirSync(osTemp), [], "neither state nor trace may fall back to OS temp")
  })

  it("should disable readable old state and trace when scratch becomes tracked", async (t) => {
    environment(t, { CODEOPS_EFFORT_TRACE: "1" })
    const logs = warnings(t)
    const root = repository()
    const { hooks } = await setup(t, root)
    const dir = (await shell(hooks, root)).CODEOPS_TMPDIR
    setEffort(root, dir)
    await request(hooks, "ses_ready")
    const state = readFileSync(join(dir, "reasoning-effort.json"))
    const trace = join(dir, "reasoning-effort-trace.jsonl")
    const traceBefore = readFileSync(trace, "utf8")
    const entry = JSON.parse(traceBefore.trim().split("\n")[0])
    git(root, ["add", "--force", join(dir, "reasoning-effort.json")])
    const before = logs.length
    const rejected = await shell(hooks, root, { CODEOPS_TMPDIR: dir })
    assert.ok(!rejected.CODEOPS_TMPDIR)
    assert.ok(logs.length > before)
    assert.deepEqual((await request(hooks)).options, { fixtureOption: "preserve" })
    assert.equal(readSessionEffort(basename(dir), { repositoryRoot: root }), undefined)
    assert.equal(appendEffortTrace(basename(dir), entry, { repositoryRoot: root }), false)
    assert.deepEqual(readFileSync(join(dir, "reasoning-effort.json")), state)
    assert.equal(readFileSync(trace, "utf8"), traceBefore)
  })

  it("should prefer an explicit marker over runtime state and fail open for unavailable variants", async (t) => {
    assert.equal(resolveEffort({ session: "high", routing: "low" }), "high")
    assert.equal(resolveEffort({ routing: "low" }), "low")
    const root = repository()
    const { hooks } = await setup(t, root)
    const dir = (await shell(hooks, root)).CODEOPS_TMPDIR
    setEffort(root, dir, "high")
    const prompt = hooks.session.find(([name]) => name === "prompt")
    assert.ok(prompt)
    await prompt[1]({ sessionID: "ses_explicit", messageID: "msg_marker",
      prompt: { text: "[codeops-effort: low]" } })
    assert.equal((await request(hooks, "ses_explicit")).options.reasoningEffort, "low")
    assert.equal((await request(hooks, "ses_runtime")).options.reasoningEffort, "high")
    const unavailable = await setup(t, root, [])
    const otherDir = (await shell(unavailable.hooks, root)).CODEOPS_TMPDIR
    setEffort(root, otherDir)
    const event = await request(unavailable.hooks)
    assert.deepEqual(event.options, { fixtureOption: "preserve" })
    assert.match(event.lines.join("\n"), /requested=high; applied=unavailable; mapping=fail-open/)
  })

  it("should leave owned legacy OS-temp state unread, uncopied and undeleted with no usable binding", async (t) => {
    const legacy = fixture()
    environment(t, { TMPDIR: legacy, CODEOPS_EFFORT_TRACE: "1" })
    const root = repository()
    const { hooks, cleanup } = await setup(t, root)
    const dir = (await shell(hooks, root)).CODEOPS_TMPDIR
    const old = join(legacy, "opencode", "codeops", basename(dir))
    mkdirSync(old, { recursive: true })
    const bytes = JSON.stringify({ schema: 1, reasoning: "max", setAt: "2026-01-01T00:00:00Z" })
    writeFileSync(join(old, "reasoning-effort.json"), bytes)
    assert.deepEqual((await request(hooks, "ses_no_state")).options, { fixtureOption: "preserve" })
    assert.equal(existsSync(join(dir, "reasoning-effort.json")), false)
    assert.equal(readSessionEffort(basename(dir)), undefined, "missing context must not activate legacy state")
    assert.equal(appendEffortTrace(basename(dir), {}), false)
    const blocker = join(dir, "tracked-blocker")
    writeFileSync(blocker, "tracked scratch must not be used\n")
    git(root, ["add", "--force", blocker])
    assert.deepEqual((await request(hooks, "ses_unusable")).options, { fixtureOption: "preserve" })
    assert.ok(!(await shell(hooks, root, { CODEOPS_TMPDIR: old })).CODEOPS_TMPDIR)
    await cleanup()
    assert.equal(readFileSync(join(old, "reasoning-effort.json"), "utf8"), bytes)
    assert.deepEqual(readdirSync(old), ["reasoning-effort.json"])
  })
})
