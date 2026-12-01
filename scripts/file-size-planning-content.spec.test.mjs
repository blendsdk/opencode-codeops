/**
 * Specification tests for the planning-side wiring of the file-size judge.
 *
 * These cases pin the standards wording, the make-plan trigger and split ruling, the plan template
 * and checklist, the preflight auditor rule, and the regenerated auditor agent. They read
 * repository files (or regenerate one agent in a scratch project) and never execute the planner.
 *
 * @module file-size-planning-content.spec.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { after, describe, it } from "node:test"
import { fileURLToPath } from "node:url"

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..")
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
 * Read a file with whitespace collapsed so assertions do not depend on wrapping.
 *
 * @param {string} relativePath - Path relative to the repository root.
 * @returns {string} Flattened content.
 */
function flat(relativePath) {
  return read(relativePath).replace(/\s+/g, " ")
}

describe("standards wording", () => {
  it("should make the compact standard treat size as a signal and name the judge", () => {
    const content = read("standards/coding-standards.md")
    assert.ok(content.includes("signal"))
    assert.ok(content.includes("assess-file-size"))
    assert.ok(content.includes("~700"))
    assert.ok(content.includes("~300"))
    assert.ok(content.includes("never for size alone"))
    assert.ok(content.includes("file-size assessment"))
    assert.ok(!content.includes("aim for 200–500"))
  })

  it("should make the full standard an assessment signal without a ceiling rule", () => {
    const content = read("standards/coding-standards-full.md")
    assert.ok(content.includes("signal"))
    assert.ok(content.includes("assess-file-size"))
    assert.ok(content.includes("~700"))
    assert.ok(content.includes("~300"))
    assert.ok(content.includes("~1,500"))
    assert.ok(!content.includes("aim for 200–500"))
    assert.ok(!content.includes("700 is the ceiling"))
    assert.ok(!content.includes("~200–300 lines max"))
  })
})

describe("make-plan wiring", () => {
  it("should replace the size-only architecture check and judge touched existing files", () => {
    const content = flat("skills/make-plan/SKILL.md")
    assert.ok(!content.includes("anything >700 lines? plan a split"))
    assert.ok(content.includes("assess-file-size"))
    assert.ok(content.includes("project maximum"))
    assert.ok(content.includes("Files the plan creates are not judged"))
    assert.match(content, /measured at phase end/i)
  })

  it("should route a planning-time split through a user ruling and a durable defer", () => {
    const content = flat("skills/make-plan/SKILL.md")
    assert.match(content, /Approve → split tasks/)
    assert.match(content, /Decline → collapse the user text/)
    assert.match(content, /Defer → the split is not performed/)
    assert.match(content, /200 characters/)
    assert.match(content, /complete reason/)
    assert.match(content, /record nothing/)
    assert.ok(content.includes("02-current-state.md"))
    assert.ok(content.includes("deferred"))
    assert.match(content, /skipped at phase end/i)
    assert.match(content, /no split is recorded before the ruling/i)
  })

  it("should add the verdict table to the current-state template", () => {
    const content = read("skills/make-plan/templates.md")
    assert.ok(content.includes("## File-size verdicts"))
    assert.ok(content.includes("| Path | Lines | Verdict | Reason / AR |"))
    assert.ok(content.includes("deferred"))
  })

  it("should require a split task to cite a verdict in the quality checklist", () => {
    const content = flat("skills/make-plan/quality-checklist.md")
    assert.match(content, /every split task cites a `split` verdict/i)
    assert.match(content, /project AGENTS\.md maximum/i)
  })
})

describe("preflight auditor rule", () => {
  it("should state that size alone is not a plan finding and splits need a verdict", () => {
    const content = flat("agent-templates/preflight-auditor.md")
    assert.ok(content.includes("File size alone is not a plan finding"))
    assert.match(content, /split task must cite a `split` verdict/i)
  })

  it("should keep the packaged auditor agent byte-identical to a pinned regeneration", () => {
    const base = mkdtempSync(join(process.env.CODEOPS_TMPDIR || tmpdir(), "file-size-planning-"))
    bases.push(base)
    const result = spawnSync("python3", [join(ROOT, "scripts", "install_agents.py"), "--project", base, "--roles", "preflight-auditor"], {
      encoding: "utf8",
      env: { ...process.env, CODEOPS_PLUGIN_ROOT: ROOT },
    })
    assert.equal(result.status, 0, result.stderr)
    const generated = readFileSync(join(base, ".opencode", "agents", "preflight-auditor.md"))
    assert.equal(generated.equals(readFileSync(join(ROOT, "agents", "preflight-auditor.md"))), true)
  })
})
