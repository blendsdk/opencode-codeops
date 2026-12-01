/**
 * Specification tests for skill descriptions.
 *
 * OpenCode advertises each skill to the model by its frontmatter description
 * alone, so a description must say when to use the skill, not summarize what
 * it does. These guards pin the trigger form and the length budget. A failure
 * here means a shipped description lost its trigger shape — never that the
 * test is wrong.
 *
 * @module skill-descriptions.spec.test
 */

import assert from "node:assert/strict"
import { readFileSync, readdirSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { it } from "node:test"
import { fileURLToPath } from "node:url"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")

/**
 * Read a repository file as UTF-8.
 *
 * @param relativePath - Path relative to the repository root
 * @returns The file content
 */
function read(relativePath) {
  return readFileSync(join(ROOT, relativePath), "utf8")
}

/**
 * Read and fold a skill's `description:` frontmatter value.
 *
 * An inline plain value is taken as-is; a `>-` block has its indented lines
 * trimmed and joined with single spaces. Any other shape is reported.
 *
 * @param skill - Skill directory name under `skills/`
 * @returns The folded value and its shape (`inline`, `folded`, or the unsupported indicator)
 */
function description(skill) {
  const lines = read(`skills/${skill}/SKILL.md`).split("\n")
  assert.equal(lines[0], "---", `${skill} must start with frontmatter`)
  const end = lines.indexOf("---", 1)
  const front = lines.slice(1, end)
  const at = front.findIndex((line) => line.startsWith("description:"))
  assert.notEqual(at, -1, `${skill} must have a description`)
  const raw = front[at].slice("description:".length).trim()
  if (raw === ">-") {
    const parts = []
    for (let index = at + 1; index < front.length && /^\s+\S/.test(front[index]); index += 1) {
      parts.push(front[index].trim())
    }
    return { value: parts.join(" "), shape: "folded" }
  }
  if (/^[>|"']/.test(raw)) return { value: raw, shape: raw.slice(0, 2) }
  if (at + 1 < front.length && /^\s+\S/.test(front[at + 1])) return { value: raw, shape: "multiline-plain" }
  return { value: raw, shape: "inline" }
}

/** Every shipped skill directory. */
const SKILLS = readdirSync(join(ROOT, "skills"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort()

it("SD-1 — every skill description is a trigger that starts with 'Use when'", () => {
  for (const skill of SKILLS) {
    const { value, shape } = description(skill)
    assert.ok(shape === "inline" || shape === "folded", `${skill}: description must be inline or >- (got ${shape})`)
    if (shape === "inline") {
      assert.ok(!value.includes(": ") && !value.includes(" #"), `${skill}: inline description must not contain ": " or " #"`)
    }
    assert.ok(value.startsWith("Use when"), `${skill}: description must start with "Use when"`)
  }
})

it("SD-2 — every skill description is at most 500 characters", () => {
  for (const skill of SKILLS) {
    const { value } = description(skill)
    assert.ok(value.length <= 500, `${skill}: description is ${value.length} characters`)
  }
})
