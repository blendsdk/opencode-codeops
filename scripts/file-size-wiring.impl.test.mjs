/**
 * Implementation tests for the planning and execution wiring of the file-size judge.
 *
 * These cases cover the cross-file properties a reader cannot see from one document: the helper
 * commands a workflow names really exist, generated agents start at byte 0 with frontmatter, a
 * pinned regeneration is byte-identical to the committed agent, and the planning defer survives in
 * the durable plan state. They may use knowledge of the implementation.
 *
 * @module file-size-wiring.impl.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { after, describe, it } from "node:test"
import { fileURLToPath } from "node:url"

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..")
const SCRIPT = join(ROOT, "scripts", "codeops_file_size.py")
const bases = []

after(() => {
  for (const base of bases) rmSync(base, { recursive: true, force: true })
})

/**
 * Read a repository file as UTF-8.
 *
 * @param {string} relativePath - Path relative to the repository root.
 * @returns {string} File content.
 */
function read(relativePath) {
  return readFileSync(join(ROOT, relativePath), "utf8")
}

/**
 * Run the helper's top-level help.
 *
 * @returns {string} Combined help output.
 */
function helperHelp() {
  const result = spawnSync("python3", [SCRIPT, "--help"], { encoding: "utf8" })
  assert.equal(result.status, 0, result.stderr)
  return result.stdout
}

/**
 * Regenerate one catalog agent in a scratch project with the checkout template root.
 *
 * @param {string} role - Catalog role.
 * @returns {Buffer} Generated agent bytes.
 */
function regenerate(role) {
  const base = mkdtempSync(join(process.env.CODEOPS_TMPDIR || tmpdir(), "file-size-wiring-"))
  bases.push(base)
  const result = spawnSync("python3", [join(ROOT, "scripts", "install_agents.py"), "--project", base, "--roles", role], {
    encoding: "utf8",
    env: { ...process.env, CODEOPS_PLUGIN_ROOT: ROOT },
  })
  assert.equal(result.status, 0, result.stderr)
  return readFileSync(join(base, ".opencode", "agents", `${role}.md`))
}

describe("workflow helper references", () => {
  it("should name only helper commands the planner can run", () => {
    const content = read("skills/make-plan/SKILL.md")
    assert.ok(content.includes("measure"))
    const help = helperHelp()
    for (const command of ["measure", "changed", "record"]) {
      assert.ok(help.includes(command), `the helper does not expose ${command}`)
    }
  })
})

describe("generated agents", () => {
  it("should start the preflight auditor at byte 0 with frontmatter", () => {
    const content = readFileSync(join(ROOT, "agents", "preflight-auditor.md"))
    assert.equal(content.subarray(0, 4).toString("utf8"), "---\n")
  })

  it("should keep the preflight auditor byte-identical to a pinned regeneration", () => {
    const generated = regenerate("preflight-auditor")
    assert.equal(generated.equals(readFileSync(join(ROOT, "agents", "preflight-auditor.md"))), true)
  })
})

describe("planning defer", () => {
  it("should keep the durable defer in the planner and the current-state template", () => {
    const plan = read("skills/make-plan/SKILL.md").replace(/\s+/g, " ")
    const template = read("skills/make-plan/templates.md")
    assert.match(plan, /deferred/i)
    assert.match(plan, /02-current-state\.md/)
    assert.match(plan, /skipped at phase end/i)
    assert.ok(template.includes("## File-size verdicts"))
    assert.ok(template.includes("deferred"))
  })
})
