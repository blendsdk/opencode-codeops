/**
 * Specification tests for `codeops_deliver_workspace.py restore`.
 *
 * Covers clean-tree branch restore and no-switch refusals for dirty trees or
 * missing branches.
 *
 * This is the specification oracle: a failing case means the helper is
 * wrong, never the test.
 *
 * @module codeops_deliver_workspace_restore.spec.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { after, describe, it } from "node:test"
import { fileURLToPath } from "node:url"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const HELPER = join(ROOT, "scripts", "codeops_deliver_workspace.py")
const TMP_BASE = process.env.CODEOPS_TMPDIR || tmpdir()
const repos = []

after(() => {
  while (repos.length > 0) rmSync(repos.pop(), { recursive: true, force: true })
})

function git(dir, args) {
  const result = spawnSync("git", args, { cwd: dir, encoding: "utf8" })
  assert.equal(result.status, 0, `git ${args.join(" ")}: ${result.stderr || result.stdout}`)
  return result.stdout.trim()
}

function initRepo() {
  const dir = mkdtempSync(join(TMP_BASE, "codeops-deliver-restore-"))
  repos.push(dir)
  git(dir, ["init", "-q", "-b", "main"])
  git(dir, ["config", "user.name", "Alice"])
  git(dir, ["config", "user.email", "alice@example.com"])
  writeFileSync(join(dir, "base.txt"), "base\n", "utf8")
  git(dir, ["add", "-A"])
  git(dir, ["commit", "-q", "-m", "base"])
  git(dir, ["branch", "work"])
  git(dir, ["checkout", "-q", "-b", "codeops/issue-12"])
  writeFileSync(join(dir, "branch.txt"), "branch\n", "utf8")
  git(dir, ["add", "-A"])
  git(dir, ["commit", "-q", "-m", "branch work"])
  return dir
}

function restore(dir, branch) {
  const result = spawnSync("python3", [HELPER, "restore", "--root", dir, "--branch", branch], {
    encoding: "utf8",
  })
  let json = null
  try {
    json = JSON.parse(result.stdout)
  } catch {
    json = null
  }
  return { ...result, json }
}

describe("ST-33 workspace restore", () => {
  it("should switch to the original branch on a clean tree", () => {
    const repo = initRepo()
    const result = restore(repo, "work")
    assert.equal(result.status, 0, result.stdout + result.stderr)
    assert.deepEqual(result.json, { ok: true, restored: true, branch: "work" })
    assert.equal(git(repo, ["rev-parse", "--abbrev-ref", "HEAD"]), "work")
  })

  it("should refuse a dirty tree without switching", () => {
    const repo = initRepo()
    writeFileSync(join(repo, "dirty.txt"), "dirty\n", "utf8")
    const head = git(repo, ["rev-parse", "HEAD"])
    const result = restore(repo, "work")
    assert.equal(result.status, 1)
    assert.equal(result.json.ok, false)
    assert.equal(result.json.code, "invalid-state")
    assert.equal(git(repo, ["rev-parse", "--abbrev-ref", "HEAD"]), "codeops/issue-12")
    assert.equal(git(repo, ["rev-parse", "HEAD"]), head)
  })

  it("should refuse a missing branch without switching", () => {
    const repo = initRepo()
    const head = git(repo, ["rev-parse", "HEAD"])
    const result = restore(repo, "missing-branch")
    assert.equal(result.status, 1)
    assert.equal(result.json.code, "invalid-state")
    assert.equal(git(repo, ["rev-parse", "--abbrev-ref", "HEAD"]), "codeops/issue-12")
    assert.equal(git(repo, ["rev-parse", "HEAD"]), head)
  })
})
