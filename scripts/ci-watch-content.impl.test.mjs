/**
 * Implementation tests for the CI-watch protocol edges.
 *
 * The specification suite pins the behavior. These cases pin the structural
 * invariants that make the seven-state ledger and its summary qualifiers
 * unambiguous, and check that every cross-reference resolves.
 *
 * @module ci-watch-content.impl.test
 */

import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { describe, it } from "node:test"
import { fileURLToPath } from "node:url"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const PROTOCOL = "ci-watch.md"

/** Read one repository-relative file. */
function read(relativePath) {
  return readFileSync(join(ROOT, relativePath), "utf8")
}

/** Collapse Markdown whitespace. */
function flat(value) {
  return value.replace(/\s+/g, " ").trim()
}

/** Return the fenced block that starts with the given heading marker. */
function fencedBlock(text, marker) {
  const start = text.indexOf(marker)
  assert.notEqual(start, -1, `missing fenced block marker: ${marker}`)
  const open = text.indexOf("```", start)
  const close = text.indexOf("```", open + 3)
  assert.notEqual(open, -1, `missing opening fence after: ${marker}`)
  assert.notEqual(close, -1, `missing closing fence after: ${marker}`)
  return text.slice(open + 3, close).trim()
}

describe("CI-watch ledger grammar", () => {
  it("keeps exactly the seven published states", () => {
    const protocol = flat(read(`_shared/${PROTOCOL}`))
    const states = [
      "watching",
      "green",
      "red (ours)",
      "red (unrelated)",
      "red (infrastructure)",
      "timed out",
      "no CI",
    ]
    const sentence = protocol.match(/`watching`, `green`[^.]*\./)?.[0]
    assert.ok(sentence, "missing the state list")
    const names = [...sentence.matchAll(/`([^`]+)`/g)].map((match) => match[1])
    assert.deepEqual(names, states)
    assert.equal(protocol.includes("red (uncertain)"), false, "uncertain must be a qualifier")
    assert.equal(protocol.includes("`unwatched`"), false, "unwatched must not be a state")
  })

  it("keeps the ledger table to the four published columns", () => {
    const protocol = read(`_shared/${PROTOCOL}`)
    const header = protocol
      .split("\n")
      .find((line) => line.trim().startsWith("| Commit |"))
    assert.equal(header.trim(), "| Commit | Phase | Started | State |")
    const cells = header.split("|").filter((cell) => cell.trim())
    assert.equal(cells.length, 4)
    const table = protocol.slice(protocol.indexOf(header), protocol.indexOf("\n```", protocol.indexOf(header)))
    assert.equal(table.includes("Repository"), false)
    assert.equal(table.includes("Detail"), false)
  })

  it("keeps the summary qualifiers outside the state list", () => {
    const protocol = flat(read(`_shared/${PROTOCOL}`))
    assert.match(protocol, /`not triggered`, `required checks unknown`, and an uncertain attribution are summary qualifiers, not states/)
    assert.match(protocol, /A fix commit gets its own `green` row/)
    assert.match(protocol, /red \(ours\) → fixed in <sha>/)
  })
})

describe("CI-watch cross-references", () => {
  it("links every owner document from the exec-plan and issues skills", () => {
    for (const [file, target] of [
      ["skills/exec-plan/SKILL.md", "../../_shared/ci-watch.md"],
      ["skills/exec-plan/execution-protocol.md", "../../_shared/ci-watch.md"],
      ["skills/exec-plan/commit-modes.md", "../../_shared/ci-watch.md"],
      ["skills/issues/SKILL.md", "../../_shared/ci-watch.md"],
      ["skills/issues/SKILL.md", "../../_shared/issue-capture.md"],
    ]) {
      const text = read(file)
      assert.ok(text.includes(target), `${file} must link ${target}`)
      const resolved = resolve(dirname(join(ROOT, file)), target)
      assert.equal(existsSync(resolved), true, `${file} link does not resolve: ${target}`)
    }
  })

  it("does not leave a second protocol owner", () => {
    const protocol = read(`_shared/${PROTOCOL}`)
    assert.match(protocol, /Referenced by/, "the shared protocol must name its consumers")
    assert.equal(protocol.includes("skills/exec-plan/SKILL.md"), true)
    assert.equal(protocol.includes("skills/issues/SKILL.md"), true)
  })

  it("keeps the full log out of context and out of the repository", () => {
    const protocol = read(`_shared/${PROTOCOL}`)
    assert.match(protocol, /never read the full log into context/)
    assert.match(protocol, /Delete it after attribution/)
    assert.match(protocol, /json\.tmp/)
    assert.match(protocol, /rename it to/)
    assert.equal(protocol.includes("cat $CODEOPS_TMPDIR"), false)
  })
})
