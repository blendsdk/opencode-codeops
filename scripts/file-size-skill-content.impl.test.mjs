/**
 * Implementation tests for the `assess-file-size` skill content.
 *
 * The specification suite pins the prose contract. These cases close the drift between the skill
 * and the helper it tells an agent to run: every command and flag the skill names must exist in the
 * helper's own help output, the mandatory hygiene link must be present, and the early-stop and
 * planning-mode wording must stay in place.
 *
 * @module file-size-skill-content.impl.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { describe, it } from "node:test"
import { fileURLToPath } from "node:url"

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..")
const SCRIPT = join(ROOT, "scripts", "codeops_file_size.py")
const SKILL = join(ROOT, "skills", "assess-file-size", "SKILL.md")

/**
 * Read the judge skill.
 *
 * @returns {string} Skill content.
 */
function skill() {
  return readFileSync(SKILL, "utf8")
}

/**
 * Run one helper help command and return its combined output.
 *
 * @param {string[]} args - Arguments after the script path.
 * @returns {string} Combined standard output and error.
 */
function help(args) {
  const result = spawnSync("python3", [SCRIPT, ...args], { encoding: "utf8" })
  assert.equal(result.status, 0, `help failed: ${result.stderr}`)
  return `${result.stdout}\n${result.stderr}`
}

describe("helper drift", () => {
  it("should name only helper commands that exist", () => {
    const content = skill()
    const named = [...content.matchAll(/codeops_file_size\.py"?\s+(measure|changed|record)\b/g)].map((match) => match[1])
    assert.ok(named.includes("measure"))
    assert.ok(named.includes("record"))
    for (const command of new Set(named)) {
      const output = help([command, "--help"])
      assert.match(output, new RegExp(`usage: codeops_file_size\\.py ${command}`))
    }
  })

  it("should name only helper flags that exist", () => {
    const lines = skill().split("\n")
    const blocks = []
    lines.forEach((line, index) => {
      if (line.includes("codeops_file_size.py")) blocks.push(lines.slice(index, index + 8).join(" "))
    })
    const flags = new Set(blocks.flatMap((block) => block.match(/--[a-z][a-z-]*/g) ?? []))
    assert.ok(flags.has("--root"))
    assert.ok(flags.has("--create"))
    const output = [help(["--help"]), help(["measure", "--help"]), help(["changed", "--help"]), help(["record", "--help"])].join("\n")
    for (const flag of flags) {
      assert.ok(output.includes(flag), `the helper does not document ${flag}`)
    }
  })
})

describe("mandatory content", () => {
  it("should carry the workspace hygiene link", () => {
    assert.ok(skill().includes("_shared/workspace-hygiene.md"))
  })

  it("should keep the planning-mode record rule and the early stops", () => {
    const content = skill().replace(/\s+/g, " ")
    assert.match(content, /planning records keep-whole only/i)
    assert.match(content, /no split is recorded before the ruling/i)
    assert.match(content, /Excluded: <value>/)
    assert.match(content, /under-threshold`? → report the physical line count and the threshold/i)
  })
})
