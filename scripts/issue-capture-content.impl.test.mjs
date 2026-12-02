/**
 * Implementation tests for the shared issue-capture protocol.
 *
 * These cases cover internals and cross-file drift that the specification
 * suite deliberately leaves open: link targets, the command inventory, the
 * summary strings, the state vocabulary, the test-map registration, the
 * generated-install boundary, and the two structural bans (no security ledger
 * row and no display cap).
 *
 * The specification oracle lives in `issue-capture-content.spec.test.mjs`;
 * a failure here means the implementation drifted from it.
 *
 * @module issue-capture-content.impl.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { describe, it } from "node:test"
import { fileURLToPath } from "node:url"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const PROTOCOL = "_shared/issue-capture.md"
const TEST_MAP = "codeops/test-map/content.json"
const PYTHON = spawnSync("python3", ["-c", "import sys; print(sys.executable)"], {
  encoding: "utf8",
}).stdout.trim()

/**
 * Read a repository file as UTF-8.
 *
 * @param {string} relativePath - Path relative to the repository root.
 * @returns {string} The file contents.
 */
function read(relativePath) {
  return readFileSync(join(ROOT, relativePath), "utf8")
}

/**
 * Collapse Markdown wrapping so phrase checks ignore line breaks.
 *
 * @param {string} text - Markdown text.
 * @returns {string} One-line text.
 */
function flat(text) {
  return text.replace(/\s+/g, " ")
}

/**
 * Return the text of one top-level section, ignoring headings inside fenced
 * code blocks.
 *
 * A fenced Markdown example in the batch section contains its own `##`
 * heading, so a plain string search would end the section too early.
 *
 * @param {string} text - Markdown text.
 * @param {string} heading - The `## ` heading that starts the section.
 * @returns {string} The section text, or an empty string when absent.
 */
function section(text, heading) {
  const lines = text.split("\n")
  let start = -1
  let inFence = false
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    if (line.startsWith("```")) {
      inFence = !inFence
      continue
    }
    if (!inFence && line === heading) {
      start = index
      break
    }
  }
  if (start === -1) return ""
  let end = lines.length
  inFence = false
  for (let index = start + 1; index < lines.length; index += 1) {
    const line = lines[index]
    if (line.startsWith("```")) {
      inFence = !inFence
      continue
    }
    if (!inFence && line.startsWith("## ")) {
      end = index
      break
    }
  }
  return lines.slice(start, end).join("\n")
}

/**
 * Read the help text of one script or subcommand.
 *
 * @param {string} script - Repository-relative script path.
 * @param {string[]} args - Arguments that select the help page.
 * @returns {string} Standard output from the help call.
 */
function helpText(script, args) {
  const result = spawnSync(PYTHON, [join(ROOT, script), ...args, "--help"], {
    encoding: "utf8",
    timeout: 30000,
  })
  assert.equal(result.status, 0, `${script} ${args.join(" ")} --help must succeed`)
  return result.stdout
}

describe("link and section drift", () => {
  it("keeps every skill link resolvable and every section anchor present", () => {
    const protocol = read(PROTOCOL)
    for (const file of [
      "skills/exec-plan/SKILL.md",
      "skills/preflight/SKILL.md",
      "skills/assess-file-size/SKILL.md",
    ]) {
      const text = read(file)
      const targets = [...text.matchAll(/\]\(([^)]*issue-capture\.md)\)/g)].map((match) => match[1])
      assert.ok(targets.length > 0, `${file} must link the protocol`)
      for (const target of targets) {
        const resolved = resolve(dirname(join(ROOT, file)), target)
        assert.ok(existsSync(resolved), `${file} link ${target} must resolve`)
      }
    }
    for (const heading of [
      "## Capture gate",
      "## Qualification",
      "## Candidate model",
      "## Hand-off template",
      "## Fingerprint",
      "## Dedupe",
      "## Batch",
      "## Auto-create",
      "## Dashboard",
      "## Security",
      "## Summaries",
      "## State machine",
      "## Errors",
    ]) {
      assert.ok(protocol.includes(heading), `${PROTOCOL} must publish ${heading}`)
    }
  })

  it("keeps the tracked skill sources present and the generated install ignored", () => {
    for (const file of [
      "skills/exec-plan/execution-protocol.md",
      "skills/exec-plan/commit-modes.md",
    ]) {
      assert.ok(existsSync(join(ROOT, file)), `${file} must remain the tracked source`)
    }
    assert.match(read(".gitignore"), /^\.opencode\/$/m, "the generated install stays ignored")
  })
})

describe("command inventory", () => {
  it("names only adapter commands that the CLI exposes", () => {
    const protocol = read(PROTOCOL)
    const top = helpText("scripts/codeops_repo.py", [])
    const issue = helpText("scripts/codeops_repo.py", ["issue"])
    const config = helpText("scripts/codeops_config.py", [])

    const topLevel = new Set(
      top
        .split("\n")
        .map((line) => line.trim().split(/\s+/)[0])
        .filter(Boolean),
    )
    const issueCommands = new Set(
      issue
        .split("\n")
        .map((line) => line.trim().split(/\s+/)[0])
        .filter(Boolean),
    )
    const namedIssue = new Set(
      [...protocol.matchAll(/`issue ([a-z][a-z-]*)[^`]*`/g)].map((match) => match[1]),
    )
    for (const command of ["find", "get", "create", "comment", "update", "close", "list", "search", "ref"]) {
      assert.ok(namedIssue.has(command), `the protocol must name the issue ${command} command`)
    }
    for (const command of namedIssue) {
      assert.ok(issueCommands.has(command), `issue ${command} must exist in the adapter help`)
    }
    for (const command of ["issue", "label", "advisory", "detect", "scrub"]) {
      assert.ok(topLevel.has(command), `${command} must exist in the adapter help`)
    }
    for (const command of ["pin", "link"]) {
      assert.ok(issueCommands.has(command), `issue ${command} must exist in the adapter help`)
    }
    for (const command of ["read", "consent"]) {
      assert.ok(config.includes(command), `codeops_config.py must expose ${command}`)
    }
    assert.match(helpText("scripts/codeops_config.py", ["consent"]), /get/)
  })
})

describe("summary and state vocabulary", () => {
  const SUMMARY =
    "Issues: created #12, #15; commented #9; skipped 2; previously declined #7; held privately 1; failed 0; deferred 0"

  it("pins the fixed summary line once in the summaries section", () => {
    const summaries = section(read(PROTOCOL), "## Summaries")
    assert.notEqual(summaries, "", "the summaries section must exist")
    assert.equal(flat(summaries).split(SUMMARY).length - 1, 1, "the line must appear exactly once")
  })

  it("uses one state vocabulary in the candidate model and the state machine", () => {
    const protocol = read(PROTOCOL)
    const states = [
      "pending",
      "approved",
      "created #n",
      "commented #n",
      "declined",
      "deferred",
      "skipped",
      "failed",
    ]
    for (const state of states) {
      assert.ok(
        section(protocol, "## Candidate model").includes(`\`${state}\``),
        `the candidate model must name ${state}`,
      )
      assert.ok(
        section(protocol, "## State machine").includes(`\`${state}\``),
        `the state machine must name ${state}`,
      )
    }
    assert.match(section(protocol, "## Candidate model"), /created #match/)
    assert.match(section(protocol, "## State machine"), /created #match/)
  })
})

describe("map registration and structural bans", () => {
  it("registers both content suites in content.guidance", () => {
    const map = JSON.parse(read(TEST_MAP))
    const group = map.groups.find((entry) => entry.id === "content.guidance")
    assert.ok(group, "content.guidance must exist")
    for (const file of [
      "scripts/issue-capture-content.spec.test.mjs",
      "scripts/issue-capture-content.impl.test.mjs",
    ]) {
      assert.ok(group.run.command.includes(file), `content.guidance must run ${file}`)
    }
  })

  it("keeps security candidates row-less and the protocol uncapped", () => {
    const protocol = read(PROTOCOL)
    const rows = protocol.split("\n").filter((line) => /^\|\s*IC-\d+/.test(line))
    assert.ok(rows.length > 0, "the normal candidate table must exist")
    assert.ok(
      rows.every((row) => !/security/i.test(row)),
      "no security candidate may have a ledger row",
    )
    assert.match(flat(section(protocol, "## Security")), /no ledger row/)
    assert.match(flat(protocol), /There is no display cap/)
    assert.doesNotMatch(flat(protocol), /\b20-line cap\b|\bcap of 20\b/)
  })
})
