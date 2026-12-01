/**
 * Specification tests for the Discovery toggle.
 *
 * The toggle must preserve unrelated policy, add or remove the managed
 * AGENTS.md line, refine symlinks, and support a dry run.
 *
 * @module discovery-toggle.spec.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import {
  chmodSync,
  existsSync,
  mkdtempSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { after, describe, it } from "node:test"

import { DISCOVERY_LINE, toggleDiscovery } from "./discovery-toggle.mjs"

/** Base directory for temporary projects. */
const BASE = process.env.CODEOPS_TMPDIR ?? tmpdir()

/** The script under test. */
const SCRIPT = fileURLToPath(new URL("./discovery-toggle.mjs", import.meta.url))

/** Temporary roots created by the suite. */
const created = []

after(() => {
  for (const directory of created) rmSync(directory, { recursive: true, force: true })
})

/** Create a throwaway project. */
function project({ config, agents } = {}) {
  const root = mkdtempSync(join(BASE, "discovery-toggle-"))
  created.push(root)
  const init = spawnSync("git", ["init", "--quiet"], { cwd: root, encoding: "utf8" })
  assert.equal(init.status, 0, init.stderr)
  mkdirSync(join(root, "codeops"), { recursive: true })
  writeFileSync(
    join(root, "codeops", "codeops.json"),
    JSON.stringify(
      config ?? {
        schema: 1,
        mode: "strict",
        artifacts: { layout: "nested", root: "codeops" },
        quality: { independentReview: true },
        routing: { roles: { executor: { reasoning: "medium" } } },
        metrics: { enabled: false },
      },
      null,
      2,
    ) + "\n",
  )
  if (agents !== undefined) {
    writeFileSync(join(root, "AGENTS.md"), agents)
  }
  return root
}

/** The default managed AGENTS.md content. */
const AGENTS = `<!-- CODEOPS-PROJECT:START -->
# Project guidance

- Specialist coverage: up to date (2026-10-29)
<!-- CODEOPS-PROJECT:END -->
`

/** Read and parse the project config. */
function readConfig(root) {
  return JSON.parse(readFileSync(join(root, "codeops", "codeops.json"), "utf8"))
}

describe("Discovery toggle", () => {
  it("should enable Discovery, preserve every other key, and add the managed line", () => {
    const root = project({ agents: AGENTS })
    const result = toggleDiscovery({ root, enable: true })
    const config = readConfig(root)
    assert.deepEqual(config.discovery, { enabled: true, chatMaxQuestions: 3 })
    assert.deepEqual(config.quality, { independentReview: true })
    assert.deepEqual(config.routing, { roles: { executor: { reasoning: "medium" } } })
    assert.equal(result.agents, "enabled")
    const agents = readFileSync(join(root, "AGENTS.md"), "utf8")
    assert.ok(agents.includes(DISCOVERY_LINE))
    assert.ok(agents.indexOf(DISCOVERY_LINE) > agents.indexOf("- Specialist coverage:"))
  })

  it("should disable Discovery while keeping chatMaxQuestions and removing the line", () => {
    const root = project({
      config: {
        schema: 1,
        mode: "strict",
        artifacts: { layout: "nested", root: "codeops" },
        discovery: { enabled: true, chatMaxQuestions: 7 },
        quality: { independentReview: true },
      },
      agents: `${AGENTS.replace(
        "- Specialist coverage: up to date (2026-10-29)\n",
        `- Specialist coverage: up to date (2026-10-29)\n${DISCOVERY_LINE}\n`,
      )}`,
    })
    const result = toggleDiscovery({ root, enable: false })
    assert.deepEqual(readConfig(root).discovery, { enabled: false, chatMaxQuestions: 7 })
    assert.equal(result.agents, "disabled")
    assert.equal(readFileSync(join(root, "AGENTS.md"), "utf8").includes(DISCOVERY_LINE), false)
  })

  it("should preview without writing on a dry run", () => {
    const root = project({ agents: AGENTS })
    const before = readFileSync(join(root, "codeops", "codeops.json"), "utf8")
    const result = toggleDiscovery({ root, enable: true, dryRun: true })
    assert.equal(result.dryRun, true)
    assert.equal(result.changed, true)
    assert.equal(result.discovery.enabled, true)
    assert.equal(readFileSync(join(root, "codeops", "codeops.json"), "utf8"), before)
    assert.equal(readFileSync(join(root, "AGENTS.md"), "utf8"), AGENTS)
  })

  it("should update the config when AGENTS.md is missing or has no managed block", () => {
    const missing = project()
    const missingResult = toggleDiscovery({ root: missing, enable: true })
    assert.equal(missingResult.agents, "missing")
    assert.equal(readConfig(missing).discovery.enabled, true)

    const noBlock = project({ agents: "# Notes\n" })
    const noBlockResult = toggleDiscovery({ root: noBlock, enable: true })
    assert.equal(noBlockResult.agents, "block-missing")
    assert.equal(readConfig(noBlock).discovery.enabled, true)
  })

  it("should refuse a symlinked config or malformed policy", () => {
    const root = project()
    const real = join(root, "real.json")
    writeFileSync(real, readFileSync(join(root, "codeops", "codeops.json")))
    rmSync(join(root, "codeops", "codeops.json"))
    symlinkSync(real, join(root, "codeops", "codeops.json"))
    assert.throws(() => toggleDiscovery({ root, enable: true }), /symlink/i)

    const malformed = project()
    writeFileSync(join(malformed, "codeops", "codeops.json"), "{\n")
    assert.throws(() => toggleDiscovery({ root: malformed, enable: true }), /valid JSON/i)

    const badDiscovery = project({
      config: { schema: 1, mode: "strict", discovery: [] },
    })
    assert.throws(() => toggleDiscovery({ root: badDiscovery, enable: true }), /malformed discovery/i)
  })

  it("ST-32 — routes the write through codeops_config.py write-config", () => {
    const root = project({ agents: AGENTS })
    const bin = mkdtempSync(join(BASE, "toggle-bin-"))
    created.push(bin)
    const log = join(bin, "argv.log")
    const fake = join(bin, "python3")
    writeFileSync(
      fake,
      '#!/bin/sh\nprintf \'%s\\n\' "$@" > "$FAKE_LOG"\necho \'{"ok": true, "action": "updated", "config": {}, "errors": []}\'\n',
      "utf8",
    )
    chmodSync(fake, 0o755)
    const previousPath = process.env.PATH
    const previousLog = process.env.FAKE_LOG
    process.env.PATH = `${bin}:${previousPath}`
    process.env.FAKE_LOG = log
    try {
      toggleDiscovery({ root, enable: true })
    } finally {
      process.env.PATH = previousPath
      if (previousLog === undefined) delete process.env.FAKE_LOG
      else process.env.FAKE_LOG = previousLog
    }
    const argv = readFileSync(log, "utf8").trim().split("\n")
    assert.ok(argv.some((item) => item.endsWith("codeops_config.py")))
    assert.ok(argv.includes("write-config"))
    assert.ok(argv.includes("--root"))
    assert.ok(argv.includes(root))
    assert.ok(argv.includes("--payload"))
  })

  it("ST-32 — removes its temporary payload directory", () => {
    const root = project({ agents: AGENTS })
    const temp = mkdtempSync(join(BASE, "toggle-temp-"))
    created.push(temp)
    const previous = process.env.CODEOPS_TMPDIR
    process.env.CODEOPS_TMPDIR = temp
    try {
      toggleDiscovery({ root, enable: true })
    } finally {
      if (previous === undefined) delete process.env.CODEOPS_TMPDIR
      else process.env.CODEOPS_TMPDIR = previous
    }
    assert.deepEqual(readdirSync(temp), [])
  })

  it("ST-32 — a valid write leaves no temporary payload behind", () => {
    const root = project({ agents: AGENTS })
    const before = readdirSync(join(root, "codeops")).sort()
    toggleDiscovery({ root, enable: true })
    assert.deepEqual(readdirSync(join(root, "codeops")).sort(), before)
    const config = readConfig(root)
    assert.equal(config.schema, 1)
    assert.equal(config.mode, "strict")
    assert.deepEqual(config.artifacts, { layout: "nested", root: "codeops" })
    assert.deepEqual(config.discovery, { enabled: true, chatMaxQuestions: 3 })
  })

  it("ST-32 — refuses a root that is not the git top level", () => {
    const root = project({ agents: AGENTS })
    mkdirSync(join(root, "sub", "codeops"), { recursive: true })
    writeFileSync(
      join(root, "sub", "codeops", "codeops.json"),
      JSON.stringify({ schema: 1, mode: "strict", artifacts: { layout: "nested", root: "codeops" } }),
      "utf8",
    )
    const before = readFileSync(join(root, "codeops", "codeops.json"), "utf8")
    assert.throws(() => toggleDiscovery({ root: join(root, "sub"), enable: true }), /top level/i)
    assert.equal(readFileSync(join(root, "codeops", "codeops.json"), "utf8"), before)
  })

  it("ST-32 — a session temp root inside the repository falls back outside it", () => {
    const root = project({ agents: AGENTS })
    const previous = process.env.CODEOPS_TMPDIR
    process.env.CODEOPS_TMPDIR = join(root, "tmp")
    try {
      toggleDiscovery({ root, enable: true })
    } finally {
      if (previous === undefined) delete process.env.CODEOPS_TMPDIR
      else process.env.CODEOPS_TMPDIR = previous
    }
    assert.equal(existsSync(join(root, "tmp")), false)
    assert.equal(readConfig(root).discovery.enabled, true)
  })

  it("ST-32 — writes nothing when the configuration is invalid", () => {
    const root = project({
      config: {
        schema: 1,
        mode: "loose",
        artifacts: { layout: "nested", root: "codeops" },
      },
      agents: AGENTS,
    })
    const before = readFileSync(join(root, "codeops", "codeops.json"), "utf8")
    assert.throws(() => toggleDiscovery({ root, enable: true }), /mode/i)
    assert.equal(readFileSync(join(root, "codeops", "codeops.json"), "utf8"), before)
    assert.equal(readFileSync(join(root, "AGENTS.md"), "utf8"), AGENTS)
  })

  it("should reject both CLI flags", () => {
    const root = project()
    const run = spawnSync(
      process.execPath,
      [SCRIPT, "--root", root, "--enable-discovery", "--disable-discovery"],
      { encoding: "utf8" },
    )
    assert.equal(run.status, 1)
    assert.match(run.stderr, /exactly one/i)
  })
})
