/**
 * Implementation tests for the `setup-repo` skill content.
 *
 * The specification suite pins the flow. These cases keep the skill honest
 * against the programs it drives: every command and flag it names exists in
 * the adapter or config helper, and the helper keeps one validator rather than
 * growing a second, divergent copy.
 *
 * @module setup-repo-content.impl.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { describe, it } from "node:test"
import { fileURLToPath } from "node:url"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const SKILL = join(ROOT, "skills", "setup-repo", "SKILL.md")
const ADAPTER = join(ROOT, "scripts", "codeops_repo.py")
const HELPER = join(ROOT, "scripts", "codeops_config.py")
const PYTHON = spawnSync("python3", ["-c", "import sys; print(sys.executable)"], {
  encoding: "utf8",
}).stdout.trim()

/**
 * Run `--help` for one command path.
 *
 * @param {string} script - Script path.
 * @param {string[]} path - Command and subcommand names.
 * @returns {string} The help text.
 */
function help(script, path) {
  const result = spawnSync(PYTHON, [script, ...path, "--help"], { encoding: "utf8" })
  assert.equal(result.status, 0, `--help failed for ${path.join(" ")}: ${result.stderr}`)
  return result.stdout + result.stderr
}

describe("setup-repo skill command inventory", () => {
  it("names only adapter and helper commands that exist", () => {
    const text = readFileSync(SKILL, "utf8")
    for (const path of [
      ["detect"],
      ["doctor"],
      ["label", "list"],
      ["label", "create"],
    ]) {
      help(ADAPTER, path)
      assert.ok(text.includes(path.join(" ")), `the skill must name ${path.join(" ")}`)
    }
    for (const path of [
      ["read"],
      ["write-repo"],
      ["consent", "get"],
      ["consent", "set"],
    ]) {
      help(HELPER, path)
      assert.ok(text.includes(path.join(" ")), `the skill must name ${path.join(" ")}`)
    }
  })

  it("only names flags that a command actually accepts", () => {
    const text = readFileSync(SKILL, "utf8")
    const named = new Set([...text.matchAll(/--[a-z][a-z-]+/g)].map((match) => match[0]))
    const outputs = [
      help(ADAPTER, ["detect"]),
      help(ADAPTER, ["doctor"]),
      help(ADAPTER, ["label", "list"]),
      help(ADAPTER, ["label", "create"]),
      help(HELPER, ["read"]),
      help(HELPER, ["write-repo"]),
      help(HELPER, ["write-config"]),
      help(HELPER, ["consent", "get"]),
      help(HELPER, ["consent", "set"]),
    ].join("\n")
    for (const flag of named) {
      assert.ok(outputs.includes(flag), `the skill names ${flag}, but no command accepts it`)
    }
  })
})

describe("setup-repo helper reuse", () => {
  it("imports the shared validator and defines no second one", () => {
    const source = readFileSync(HELPER, "utf8")
    assert.match(source, /from codeops_repo import [^\n]*load_config[^\n]*validate_config/)
    assert.doesNotMatch(source, /def validate_config/)
    assert.doesNotMatch(source, /def _validate_schema/)
  })
})
