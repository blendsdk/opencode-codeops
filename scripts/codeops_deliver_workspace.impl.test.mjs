/**
 * Implementation tests for `codeops_deliver_workspace.py`.
 *
 * Covers detached checkouts, missing objects, author quote/newline identity,
 * refusal/no-switch guarantees, and no-mutation read commands.
 *
 * @module codeops_deliver_workspace.impl.test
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

function initRepo(name = "Alice", email = "alice@example.com") {
  const dir = mkdtempSync(join(TMP_BASE, "codeops-deliver-workspace-impl-"))
  repos.push(dir)
  git(dir, ["init", "-q", "-b", "main"])
  git(dir, ["config", "user.name", name])
  git(dir, ["config", "user.email", email])
  writeFileSync(join(dir, "base.txt"), "base\n", "utf8")
  git(dir, ["add", "-A"])
  git(dir, ["commit", "-q", "-m", "base"])
  return { dir, base: git(dir, ["rev-parse", "HEAD"]) }
}

function runHelper(args) {
  const result = spawnSync("python3", [HELPER, ...args], { encoding: "utf8" })
  let json = null
  try {
    json = JSON.parse(result.stdout)
  } catch {
    json = null
  }
  return { ...result, json }
}

function check(repo, overrides = {}) {
  const args = [
    "check", "--root", repo.dir, "--issue", String(overrides.issue ?? 12),
    "--branch", overrides.branch ?? "codeops/issue-12",
    "--base", overrides.base ?? "develop",
    "--base-tip", overrides.baseTip ?? repo.base,
    "--remote-exists", String(overrides.remoteExists ?? 0),
  ]
  if (overrides.remoteTip !== undefined) args.push("--remote-tip", overrides.remoteTip)
  if (overrides.remoteRef !== undefined) args.push("--remote-ref", overrides.remoteRef)
  return runHelper(args)
}

function commitOnBranch(repo, branch, name, author = null) {
  git(repo.dir, ["checkout", "-q", "-b", branch])
  writeFileSync(join(repo.dir, name), `${name}\n`, "utf8")
  git(repo.dir, ["add", "-A"])
  if (author) {
    git(repo.dir, ["-c", `user.name=${author[0]}`, "-c", `user.email=${author[1]}`, "commit", "-q", "-m", name])
  } else {
    git(repo.dir, ["commit", "-q", "-m", name])
  }
  const sha = git(repo.dir, ["rev-parse", "HEAD"])
  git(repo.dir, ["checkout", "-q", "main"])
  return sha
}

describe("workspace helper implementation edges", () => {
  it("should resolve target refs with a detached HEAD and restore cleanly", () => {
    const repo = initRepo()
    const tip = commitOnBranch(repo, "codeops/issue-12", "branch.txt")
    git(repo.dir, ["checkout", "-q", "--detach", "main"])
    const result = check(repo)
    assert.equal(result.json.action, "checkout-local")
    assert.equal(result.json.originalBranch, null)
    assert.equal(result.json.restoreOriginal, false)
    assert.deepEqual(result.json.commits, [tip])
    assert.equal(git(repo.dir, ["rev-parse", "--abbrev-ref", "HEAD"]), "HEAD")

    const restored = runHelper(["restore", "--root", repo.dir, "--branch", "main"])
    assert.equal(restored.status, 0, restored.stdout + restored.stderr)
    assert.deepEqual(restored.json, { ok: true, restored: true, branch: "main" })
    assert.equal(git(repo.dir, ["rev-parse", "--abbrev-ref", "HEAD"]), "main")
  })

  it("should refuse missing or mismatched remote objects and keep commits refusals closed", () => {
    const repo = initRepo()
    const mismatch = check(repo, {
      remoteExists: 1, remoteRef: "refs/heads/main", remoteTip: "a".repeat(40),
    })
    assert.equal(mismatch.status, 0)
    assert.equal(mismatch.json.action, "stop")
    assert.equal(mismatch.json.reason, "branch-unavailable")

    const invalidSyntax = runHelper([
      "commits", "--root", repo.dir, "--base-tip", repo.base, "--ref", "../bad",
    ])
    assert.equal(invalidSyntax.status, 1)
    assert.equal(invalidSyntax.json.code, "invalid-input")

    const missingBase = runHelper([
      "commits", "--root", repo.dir, "--base-tip", "f".repeat(40), "--ref", "refs/heads/main",
    ])
    assert.equal(missingBase.status, 1)
    assert.equal(missingBase.json.code, "base-unavailable")

    const missingRef = runHelper([
      "commits", "--root", repo.dir, "--base-tip", repo.base, "--ref", "refs/heads/missing",
    ])
    assert.equal(missingRef.status, 1)
    assert.equal(missingRef.json.code, "branch-unavailable")
  })

  it("should compare quoted and newline-bearing author identities exactly", () => {
    const name = 'Alice "A" O\'Brien\n'
    const repo = initRepo(name, "alice@example.com")
    commitOnBranch(repo, "codeops/issue-12", "own.txt", [name, "alice@example.com"])
    const own = check(repo)
    assert.equal(own.json.action, "checkout-local")
    assert.deepEqual(own.json.foreignCommits, [])

    const other = initRepo('Alice "A"\nLine', "alice@example.com")
    const foreignSha = commitOnBranch(other, "codeops/issue-12", "foreign.txt", ["Alice \"A\"", "alice@example.com"])
    const foreign = check(other)
    assert.equal(foreign.json.reason, "foreign-author")
    assert.deepEqual(foreign.json.foreignCommits, [foreignSha])
  })

  it("should never mutate branches or worktree during check and commits", () => {
    const repo = initRepo()
    commitOnBranch(repo, "codeops/issue-12", "branch.txt")
    const headBefore = git(repo.dir, ["rev-parse", "HEAD"])
    const branchesBefore = git(repo.dir, ["branch", "--list"])
    check(repo)
    runHelper(["commits", "--root", repo.dir, "--base-tip", repo.base, "--ref", "refs/heads/codeops/issue-12"])
    assert.equal(git(repo.dir, ["rev-parse", "HEAD"]), headBefore)
    assert.equal(git(repo.dir, ["branch", "--list"]), branchesBefore)
    assert.equal(git(repo.dir, ["status", "--porcelain"]), "")
  })
})
