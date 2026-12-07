/**
 * Black-box source-selection contract, using opaque installer copies and real Python.
 * A broken package must fail before writing, rather than borrowing another package's inputs.
 * @module install-agent-root.spec.test
 */
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import {
  chmodSync, copyFileSync, lstatSync, mkdirSync, mkdtempSync, readFileSync,
  readdirSync, readlinkSync, renameSync, rmSync, symlinkSync, writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, relative, resolve } from "node:path"
import { describe, it } from "node:test"
import { fileURLToPath } from "node:url"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
/** Invocation shapes exercise the catalog and both independent specialist contracts. */
const KINDS = [
  { role: "executor", template: "plan-task-executor.md", args: ["--roles", "executor"] },
  ...["reviewer", "executor"].map((kind) => ({
    role: `source-${kind}`, template: `domain-specialist-${kind}.md`,
    args: ["--custom", `source-${kind}`], kind,
  })),
]

/** Write fixture bytes at an absolute path, creating only their owned parents. */
function put(path, content) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, content)
}

/**
 * Build independent source packages and output/CWD roots; register owned-tree cleanup.
 * The installer is copied without inspecting its implementation.
 * @param {object} t - Test context owning the fixture.
 * @param {string} localName - Optional path containing diagnostic escape characters.
 * @returns {object} Fixture paths used by subprocesses.
 */
function fixture(t, localName = "local A café") {
  const base = mkdtempSync(join(process.env.CODEOPS_TMPDIR || tmpdir(), "agent-root-spec-"))
  t.after(() => rmSync(base, { recursive: true, force: true }))
  const f = { base, a: join(base, localName), b: join(base, "environment B"), project: join(base, "output"), cwd: join(base, "unrelated") }
  for (const dir of [f.project, f.cwd]) mkdirSync(dir)
  for (const [pkg, marker] of [[f.a, "LOCAL_A_ONLY"], [f.b, "ENV_B_ONLY"]]) {
    mkdirSync(join(pkg, "scripts"), { recursive: true })
    copyFileSync(join(ROOT, "scripts", "install_agents.py"), join(pkg, "scripts", "install_agents.py"))
    for (const name of readdirSync(join(ROOT, "agent-templates"))) {
      put(join(pkg, "agent-templates", name), `${readFileSync(join(ROOT, "agent-templates", name), "utf8")}\n${marker}\n`)
    }
  }
  for (const { role, kind } of KINDS.filter((item) => item.kind)) {
    put(join(f.project, "codeops", "specialists", `${role}.md`), [
      "---", "schema: 1", `role: ${role}`, `kind: ${kind}`,
      "description: Checks package provenance.", "capability: Source selection",
      "scope: Installer inputs", "evidence: fixture.md:1 demonstrates package boundaries",
      "effort: high", "reasoning: xhigh", "hidden: false",
      "required-for: installer changes", "---", "", "Check the selected source.", "",
    ].join("\n"))
  }
  return f
}

/** Run a copied script with explicit output and conflicting environment; bound FIFO failures. */
function run(f, args = [], options = {}) {
  const env = { ...process.env, PYTHONDONTWRITEBYTECODE: "1", CODEOPS_PLUGIN_ROOT: f.b }
  if (options.noEnvironment) delete env.CODEOPS_PLUGIN_ROOT
  const result = spawnSync("python3", [
    options.script || join(f.a, "scripts", "install_agents.py"), "--project", options.project || f.project, ...args,
  ], { cwd: options.cwd || f.cwd, env, encoding: "utf8", timeout: 10000 })
  assert.ifError(result.error)
  assert.equal(result.signal, null, "installer must exit normally")
  return result
}

/**
 * Snapshot bytes, modes, directories and link text without following source links.
 * Permission-denied entries remain visible without needing to read their contents.
 * @returns {Array} Stable representation suitable for asserting no filesystem mutation.
 */
function snapshot(path) {
  const stat = lstatSync(path)
  const header = [stat.mode]
  if (stat.isSymbolicLink()) return [...header, readlinkSync(path)]
  try {
    if (stat.isDirectory()) return [...header, readdirSync(path).sort().map((name) => [name, snapshot(join(path, name))])]
    if (stat.isFile()) return [...header, readFileSync(path).toString("base64")]
  } catch (error) {
    if (error.code !== "EACCES") throw error
    return [...header, "permission denied"]
  }
  return [...header, "nonregular"]
}

/** Require exactly one single-line source notice, without fixing its prose or punctuation. */
function notice(result, pkg, source = "script package") {
  const lines = result.stderr.trim().split("\n")
  const notices = lines.filter((line) => line.includes("agent-templates") && line.includes(source))
  assert.equal(notices.length, 1, result.stderr)
  const decoded = notices[0].replace(/\\u([0-9a-f]{4})/gi, (_, code) => String.fromCharCode(parseInt(code, 16)))
  assert.ok(decoded.includes(join(pkg, "agent-templates").replaceAll("\n", "\\n")), result.stderr)
  assert.doesNotMatch(notices[0], /[\x00-\x1f\x7f]/)
  assert.doesNotMatch(result.stdout, /script package|environment fallback/)
}

/** Assert actionable, traceback-free failure and preservation of the entire owned fixture. */
function rejected(f, args, pkg = f.a) {
  const before = snapshot(f.base)
  const result = run(f, args)
  assert.notEqual(result.status, 0, result.stdout)
  assert.match(result.stderr, /agent-templates|template/i)
  assert.doesNotMatch(result.stderr + result.stdout, /Traceback/)
  if (pkg) notice(result, pkg)
  assert.deepEqual(snapshot(f.base), before, "failure must not create directories or partially update outputs")
}

/** Validate generated bytes and distinguish the selected source from its conflicting peer. */
function output(f, role, marker = "LOCAL_A_ONLY") {
  const bytes = readFileSync(join(f.project, ".opencode", "agents", `${role}.md`), "utf8")
  assert.ok(bytes.startsWith("---\n"), "generated bytes must begin with frontmatter")
  assert.ok(bytes.includes(marker), "selected package sentinel must reach output")
  assert.ok(!bytes.includes(marker === "LOCAL_A_ONLY" ? "ENV_B_ONLY" : "LOCAL_A_ONLY"))
  return bytes
}

describe("installer template provenance", () => {
  for (const item of KINDS) {
    it(`should use only the script package for ${item.role} despite a conflicting environment`, (t) => {
      const f = fixture(t)
      const sources = [snapshot(f.a), snapshot(f.b)]
      const result = run(f, item.args)
      assert.equal(result.status, 0, result.stderr)
      notice(result, f.a)
      output(f, item.role)
      assert.deepEqual([snapshot(f.a), snapshot(f.b)], sources)
    })
  }
  it("should disclose fallback only when local templates are absent, and fail cleanly with neither source", (t) => {
    const f = fixture(t)
    rmSync(join(f.a, "agent-templates"), { recursive: true })
    const sources = [snapshot(f.a), snapshot(f.b)]
    for (const item of KINDS) {
      const result = run(f, item.args)
      assert.equal(result.status, 0, result.stderr)
      notice(result, f.b, "environment fallback")
      output(f, item.role, "ENV_B_ONLY")
    }
    assert.deepEqual([snapshot(f.a), snapshot(f.b)], sources)
    rmSync(join(f.b, "agent-templates"), { recursive: true })
    rejected(f, KINDS[0].args, null)
    const empty = join(f.base, "fresh-output")
    const before = snapshot(f.base)
    const missing = run(f, KINDS[0].args, { project: empty, noEnvironment: true })
    assert.notEqual(missing.status, 0)
    assert.match(missing.stderr, /template/i)
    assert.doesNotMatch(missing.stderr, /Traceback/)
    assert.deepEqual(snapshot(f.base), before)
  })
  for (const fault of ["file", "dangling link", "escaping link", "unreadable directory"]) {
    it(`should reject a present local template directory that is a ${fault} without fallback`, (t) => {
      if (fault === "unreadable directory" && process.getuid?.() === 0) return t.skip("root can bypass mode-000 directory permissions")
      const f = fixture(t)
      const dir = join(f.a, "agent-templates")
      if (fault === "unreadable directory") {
        chmodSync(dir, 0)
      } else {
        rmSync(dir, { recursive: true })
        if (fault === "file") put(dir, "not a directory")
        else symlinkSync(fault === "dangling link" ? join(f.a, "missing") : join(f.b, "agent-templates"), dir)
      }
      try {
        rejected(f, KINDS[0].args)
      } finally {
        if (fault === "unreadable directory") chmodSync(dir, 0o755)
      }
    })
  }

  for (const item of KINDS) {
    for (const fault of ["missing", "directory", "dangling link", "escaping link", "unreadable", "invalid UTF-8", "FIFO"]) {
      it(`should preflight ${item.role}'s ${fault} required input before any output`, (t) => {
        if (fault === "unreadable" && process.getuid?.() === 0) return t.skip("root can bypass mode-000 file permissions")
        const f = fixture(t)
        const path = join(f.a, "agent-templates", item.template)
        rmSync(path)
        if (fault === "directory") mkdirSync(path)
        if (fault === "dangling link") symlinkSync(join(f.a, "missing.md"), path)
        if (fault === "escaping link") symlinkSync(join(f.b, "agent-templates", item.template), path)
        if (fault === "invalid UTF-8") put(path, Buffer.from([0xff, 0xfe]))
        if (fault === "unreadable") {
          put(path, "unreadable input")
          chmodSync(path, 0)
        }
        if (fault === "FIFO") {
          const made = spawnSync("python3", ["-c", "import os,sys; os.mkfifo(sys.argv[1])", path], { encoding: "utf8" })
          assert.equal(made.status, 0, made.stderr)
        }
        rejected(f, item.args)
      })
    }
  }

  it("should preflight every required catalog input before overwriting an earlier role", (t) => {
    const f = fixture(t)
    assert.equal(run(f, KINDS[0].args).status, 0)
    put(join(f.a, "agent-templates", "plan-task-executor.md"), "changed source\n")
    rmSync(join(f.a, "agent-templates", "spec-test-author.md"))
    rejected(f, [])
    for (const flag of ["--dry-run", "--check"]) rejected(f, [flag])
  })
  for (const invocation of ["absolute", "relative", "symlink"]) {
    it(`should select the actual script package through an ${invocation} invocation and internal links`, (t) => {
      const f = fixture(t)
      const dir = join(f.a, "agent-templates")
      renameSync(dir, join(f.a, "internal-templates"))
      symlinkSync("internal-templates", dir)
      const file = join(f.a, "internal-templates", KINDS[0].template)
      renameSync(file, join(f.a, "executor-input.md"))
      symlinkSync("../executor-input.md", file)
      const realScript = join(f.a, "scripts", "install_agents.py")
      const linked = join(f.b, "scripts", "linked.py")
      symlinkSync(realScript, linked)
      const script = invocation === "relative" ? relative(f.cwd, realScript) : invocation === "symlink" ? linked : realScript
      const sources = [snapshot(f.a), snapshot(f.b)]
      const result = run(f, KINDS[0].args, { script })
      assert.equal(result.status, 0, result.stderr)
      notice(result, f.a)
      output(f, "executor")
      assert.deepEqual([snapshot(f.a), snapshot(f.b)], sources)
    })
  }
  for (const item of KINDS) {
    it(`should require only ${item.role}'s own template for generation and dry-run`, (t) => {
      const f = fixture(t)
      for (const name of readdirSync(join(f.a, "agent-templates"))) {
        if (name !== item.template) rmSync(join(f.a, "agent-templates", name))
      }
      put(join(f.a, "agent-templates", item.kind ? KINDS[0].template : KINDS[1].template), Buffer.from([0xff]))
      const before = snapshot(f.base)
      const dry = run(f, ["--dry-run", ...item.args])
      assert.equal(dry.status, 0, dry.stderr)
      notice(dry, f.a)
      assert.deepEqual(snapshot(f.base), before)
      assert.equal(run(f, item.args).status, 0)
      output(f, item.role)
    })
  }

  it("should keep check, dry-run and repeat generation source-consistent, nonmutating and deterministic", (t) => {
    const f = fixture(t)
    const sources = [snapshot(f.a), snapshot(f.b)]
    assert.equal(run(f).status, 0)
    for (const item of KINDS.slice(1)) assert.equal(run(f, item.args).status, 0)
    assert.equal(run(f, ["--sync-agents-md"]).status, 0)
    const before = snapshot(f.base)
    for (const args of [["--check"], ["--dry-run"], ...KINDS.slice(1).map((item) => ["--dry-run", ...item.args])]) {
      const result = run(f, args)
      assert.equal(result.status, 0, result.stdout + result.stderr)
      notice(result, f.a)
      assert.deepEqual(snapshot(f.base), before)
    }
    assert.equal(run(f).status, 0)
    for (const item of KINDS) {
      assert.equal(run(f, item.args).status, 0)
      output(f, item.role)
    }
    assert.deepEqual(snapshot(f.base), before)
    assert.deepEqual([snapshot(f.a), snapshot(f.b)], sources)
    for (const item of KINDS) {
      const path = join(f.a, "agent-templates", item.template)
      put(path, `${readFileSync(path, "utf8")}\nreal local drift\n`)
    }
    const drifted = snapshot(f.base)
    const check = run(f, ["--check"])
    assert.notEqual(check.status, 0)
    notice(check, f.a)
    for (const item of KINDS) assert.ok(check.stdout.includes(`STALE: ${item.role}`), check.stdout)
    assert.deepEqual(snapshot(f.base), drifted)
  })

  it("should escape source-path newlines into one stderr notice", (t) => {
    const f = fixture(t, "local\nnotice")
    const result = run(f, KINDS[0].args)
    assert.equal(result.status, 0, result.stderr)
    notice(result, f.a)
    assert.equal(result.stderr.trim().split("\n").length, 1, result.stderr)
    output(f, "executor")
  })

  it("should not require templates for help, index synchronization or specialist removal", (t) => {
    const f = fixture(t)
    assert.equal(run(f, KINDS[1].args).status, 0)
    for (const pkg of [f.a, f.b]) rmSync(join(pkg, "agent-templates"), { recursive: true })
    for (const args of [["--help"], ["--sync-agents-md"], ["--remove-custom", "source-reviewer", "--yes"]]) {
      const result = run(f, args)
      assert.equal(result.status, 0, result.stderr)
      assert.doesNotMatch(result.stderr, /script package|environment fallback/)
    }
  })
})
