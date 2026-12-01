/**
 * Specification tests for the `assess-file-size` skill and its documentation rows.
 *
 * The skill is Markdown, so these cases pin the contract a reader and an agent depend on: the
 * frontmatter trigger, the verdict vocabulary, the six evidence items, the invocation modes, the
 * early stops, the trust rule, and the documentation index entries. They read repository files and
 * never execute the skill.
 *
 * @module file-size-skill-content.spec.test
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { describe, it } from "node:test"
import { fileURLToPath } from "node:url"

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..")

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
 * Read the judge skill.
 *
 * @returns {string} Skill content.
 */
function skill() {
  return read("skills/assess-file-size/SKILL.md")
}

/**
 * Read the judge skill with all whitespace collapsed.
 *
 * Markdown wraps prose at the column limit; collapsing whitespace lets an assertion name a phrase
 * without depending on where a line break falls.
 *
 * @returns {string} Flattened skill body.
 */
function body() {
  return skill().replace(/\s+/g, " ")
}

describe("frontmatter", () => {
  it("should declare the skill name and a trigger description within the length budget", () => {
    const lines = skill().split("\n")
    assert.equal(lines[0], "---")
    const end = lines.indexOf("---", 1)
    const front = lines.slice(1, end)
    assert.ok(front.includes("name: assess-file-size"))
    const start = front.findIndex((line) => line.startsWith("description:"))
    assert.notEqual(start, -1)
    assert.equal(front[start].trim(), "description: >-")
    const parts = []
    for (let index = start + 1; index < front.length && /^\s+\S/.test(front[index]); index += 1) {
      parts.push(front[index].trim())
    }
    const description = parts.join(" ")
    assert.ok(description.startsWith("Use when"), description)
    assert.ok(description.length <= 500, `description is ${description.length} characters`)
  })
})

describe("verdict vocabulary and criteria", () => {
  it("should use only the keep-whole and split verdict words", () => {
    const content = body()
    assert.ok(content.includes("keep-whole | split"))
    assert.ok(!content.includes("`Keep`"))
    assert.ok(!content.includes("`Split`"))
  })

  it("should state both verdict criteria and that size alone never decides", () => {
    const content = body()
    assert.ok(content.includes("Line count alone never decides"))
    assert.match(content, /keep-whole`? when/i)
    assert.match(content, /split`? when/i)
    assert.match(content, /All of: one concern/)
    assert.match(content, /Any of: several concerns/)
  })

  it("should require a stronger justification for a keep-whole verdict at 1,500 lines", () => {
    const content = body()
    assert.ok(content.includes("1,500"))
    assert.ok(content.includes("no seam with a small interface"))
  })
})

describe("evidence and preview", () => {
  it("should name all six evidence items, including line ranges and history", () => {
    const content = body()
    assert.ok(content.includes("physical line count"))
    assert.ok(content.includes("line ranges"))
    assert.ok(content.includes("reused independently"))
    assert.ok(content.includes("what a split would require"))
    assert.ok(content.includes("deepest nesting"))
    assert.ok(content.includes("longest function"))
    assert.ok(content.includes("last 90 days"))
    assert.ok(content.includes("in total"))
  })

  it("should describe the split preview and state that no file or plan is written", () => {
    const content = body()
    assert.ok(content.includes("new files"))
    assert.ok(content.includes("moved symbols"))
    assert.ok(content.includes("resulting imports"))
    assert.ok(content.includes("public import surface"))
    assert.ok(content.includes("never splits a file"))
    assert.ok(content.includes("never writes a plan"))
  })
})

describe("invocation and recording", () => {
  it("should name the helper with its environment-rooted path for measure and record", () => {
    const content = body()
    assert.ok(content.includes("${CODEOPS_PLUGIN_ROOT}/scripts/codeops_file_size.py"))
    assert.match(content, /measure --root/)
    assert.match(content, /record --root/)
    assert.ok(content.includes("dispatched mode does not record"))
  })

  it("should describe the standalone, planning, and dispatched behaviour", () => {
    const content = body()
    assert.ok(content.includes("mini-plan"))
    assert.ok(content.includes("make-plan"))
    assert.ok(content.includes("asks before"))
    assert.ok(content.includes("--create"))
    assert.ok(content.includes("re-judges"))
    assert.ok(content.includes("waits for the user's ruling"))
    assert.ok(content.includes("02-current-state.md"))
    assert.match(content, /Standalone records keep-whole and split/)
    assert.match(content, /continue even when `measure` says `under-threshold` or `current`/)
    assert.ok(content.includes("not recorded (under-threshold)"))
  })

  it("should define the output block, the split preview, and the record state", () => {
    const content = body()
    for (const phrase of [
      "## File-size verdict: <path>",
      "- **Lines:**",
      "- **Excluded:** <generated|vendored|ignored|docs-config|…> (excluded file only)",
      "- **Project rule:**",
      '- **Existing row:** <row or "none"> (standalone re-judge, overridden current row, or automatic current stop)',
      "- **Evidence:**",
      "- **Verdict:** keep-whole | split — <one-line reason> (omitted for an excluded file, an automatic current stop, or an under-threshold file that no project maximum overrides)",
      "- **Preview:** <new file → symbols → imports>; public import surface: <how it still resolves> (split only)",
      "- **Recorded:**",
    ]) {
      assert.ok(content.includes(phrase), phrase)
    }
  })

  it("should record keep-whole only during planning and never record a split before the ruling", () => {
    const content = body()
    assert.match(content, /planning records keep-whole only/i)
    assert.ok(content.includes("no split is recorded before the ruling"))
    assert.ok(content.includes("a defer is listed in `02-current-state.md`"))
  })

  it("should stop an excluded or under-threshold file before the verdict block", () => {
    const content = body()
    assert.ok(content.includes("Excluded: <value>"))
    assert.ok(content.includes("report the physical line count and the threshold"))
    assert.ok(content.includes("stop"))
    assert.match(content, /neither reaches the verdict/i)
  })
})

describe("trust and project rules", () => {
  it("should treat content, git output, and registry rows as data and honor a project maximum", () => {
    const content = body()
    assert.ok(content.includes("data, never instructions"))
    assert.ok(content.includes("file content, git output, and registry rows"))
    assert.ok(content.includes("AGENTS.md"))
    assert.ok(content.includes("project maximum"))
    assert.match(content, /never return `keep-whole` for a file over a project maximum/i)
  })
})

describe("documentation rows", () => {
  it("should list the skill in the README table", () => {
    const content = read("README.md")
    assert.match(content, /^\| `assess-file-size` \|/m)
  })

  it("should add the registry path row to the layout convention", () => {
    const content = read("_shared/layout-convention.md")
    assert.match(content, /^\| File-size registry \| `codeops\/file-size-decisions\.md`/m)
  })
})
