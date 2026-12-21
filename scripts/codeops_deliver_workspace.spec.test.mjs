/**
 * Specification tests for `codeops_deliver_workspace.py check` and `commits`.
 *
 * Drives the real helper against temporary Git repositories: action
 * classification, branch relations, base movement, dirty ownership, author
 * identity, and oldest-first commit ranges.
 *
 * This is the specification oracle: a failing case means the helper is
 * wrong, never the test.
 *
 * @module codeops_deliver_workspace.spec.test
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

function initRepo({ baseAuthor = ["Alice", "alice@example.com"], branch = "main" } = {}) {
  const dir = mkdtempSync(join(TMP_BASE, "codeops-deliver-workspace-"))
  repos.push(dir)
  git(dir, ["init", "-q", "-b", branch])
  git(dir, ["config", "user.name", "Alice"])
  git(dir, ["config", "user.email", "alice@example.com"])
  writeFileSync(join(dir, "base.txt"), "base\n", "utf8")
  git(dir, ["add", "-A"])
  git(dir, ["-c", `user.name=${baseAuthor[0]}`, "-c", `user.email=${baseAuthor[1]}`, "commit", "-q", "-m", "base"])
  return { dir, base: git(dir, ["rev-parse", "HEAD"]) }
}

function commit(repo, name, content = `${name}\n`, author = ["Alice", "alice@example.com"]) {
  writeFileSync(join(repo.dir, name), content, "utf8")
  git(repo.dir, ["add", "-A"])
  git(repo.dir, ["-c", `user.name=${author[0]}`, "-c", `user.email=${author[1]}`, "commit", "-q", "-m", name])
  return git(repo.dir, ["rev-parse", "HEAD"])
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

function commits(repo, ref, baseTip = repo.base) {
  return runHelper(["commits", "--root", repo.dir, "--base-tip", baseTip, "--ref", ref])
}

function makeRemoteRef(repo, ref, sha) {
  git(repo.dir, ["update-ref", ref, sha])
}

function branchAt(repo, name, sha) {
  git(repo.dir, ["branch", name, sha])
}

function branchCommit(repo, branch, author) {
  git(repo.dir, ["checkout", "-q", "-b", branch])
  const sha = commit(repo, `${branch.replaceAll("/", "-")}.txt`, "x\n", author)
  git(repo.dir, ["checkout", "-q", "main"])
  return sha
}

describe("ST-28/29 workspace actions, target refs, and commits", () => {
  it("should classify create, checkout-local, reuse, and checkout-remote actions", () => {
    const fresh = initRepo()
    const created = check(fresh)
    assert.equal(created.status, 0, created.stdout)
    assert.equal(created.json.action, "create")
    assert.equal(created.json.reason, null)
    assert.equal(created.json.localExists, false)
    assert.equal(created.json.baseMoved, false)
    assert.equal(created.json.originalBranch, "main")
    assert.equal(created.json.restoreOriginal, true)
    assert.deepEqual(created.json.commits, [])

    const localOnly = initRepo()
    branchAt(localOnly, "codeops/issue-12", localOnly.base)
    const checkoutLocal = check(localOnly)
    assert.equal(checkoutLocal.json.action, "checkout-local")
    assert.equal(checkoutLocal.json.localExists, true)
    git(localOnly.dir, ["checkout", "-q", "codeops/issue-12"])
    const reuse = check(localOnly)
    assert.equal(reuse.json.action, "reuse")
    assert.equal(reuse.json.originalBranch, "codeops/issue-12")
    assert.equal(reuse.json.restoreOriginal, false)

    const remoteOnly = initRepo()
    const tip = branchCommit(remoteOnly, "tmp-remote", ["Alice", "alice@example.com"])
    makeRemoteRef(remoteOnly, "refs/codeops/deliver/12", tip)
    const checkoutRemote = check(remoteOnly, {
      remoteExists: 1,
      remoteTip: tip,
      remoteRef: "refs/codeops/deliver/12",
    })
    assert.equal(checkoutRemote.json.action, "checkout-remote")
    assert.equal(checkoutRemote.json.remoteExists, true)
    assert.deepEqual(checkoutRemote.json.commits, [tip])
  })

  it("should classify equal, local-ahead, behind, and diverged branches using target refs", () => {
    const equal = initRepo()
    const tip = branchCommit(equal, "codeops/issue-12")
    makeRemoteRef(equal, "refs/codeops/deliver/12", tip)
    const equalResult = check(equal, { remoteExists: 1, remoteTip: tip, remoteRef: "refs/codeops/deliver/12" })
    assert.equal(equalResult.json.action, "checkout-local")

    const ahead = initRepo()
    const earlier = branchCommit(ahead, "codeops/issue-12")
    git(ahead.dir, ["checkout", "-q", "codeops/issue-12"])
    const later = commit(ahead, "ahead.txt")
    git(ahead.dir, ["checkout", "-q", "main"])
    makeRemoteRef(ahead, "refs/codeops/deliver/12", earlier)
    const aheadResult = check(ahead, { remoteExists: 1, remoteTip: earlier, remoteRef: "refs/codeops/deliver/12" })
    assert.equal(aheadResult.json.action, "checkout-local")
    assert.deepEqual(aheadResult.json.commits, [earlier, later])

    const behind = initRepo()
    branchAt(behind, "codeops/issue-12", behind.base)
    git(behind.dir, ["checkout", "-q", "-b", "tmp", "codeops/issue-12"])
    const remoteTip = commit(behind, "remote.txt")
    git(behind.dir, ["checkout", "-q", "main"])
    makeRemoteRef(behind, "refs/codeops/deliver/12", remoteTip)
    const behindResult = check(behind, { remoteExists: 1, remoteTip, remoteRef: "refs/codeops/deliver/12" })
    assert.equal(behindResult.json.action, "stop")
    assert.equal(behindResult.json.reason, "branch-behind-remote")

    const diverged = initRepo()
    branchCommit(diverged, "codeops/issue-12")
    git(diverged.dir, ["checkout", "-q", "-b", "tmp"])
    const remoteDiverged = commit(diverged, "remote.txt")
    git(diverged.dir, ["checkout", "-q", "main"])
    makeRemoteRef(diverged, "refs/codeops/deliver/12", remoteDiverged)
    const divergedResult = check(diverged, { remoteExists: 1, remoteTip: remoteDiverged, remoteRef: "refs/codeops/deliver/12" })
    assert.equal(divergedResult.json.action, "stop")
    assert.equal(divergedResult.json.reason, "branch-diverged")
  })

  it("should list oldest-first merge-base..ref commits from check and the commits subcommand", () => {
    const repo = initRepo()
    git(repo.dir, ["checkout", "-q", "-b", "codeops/issue-12"])
    const first = commit(repo, "first.txt")
    const second = commit(repo, "ledger.txt")
    git(repo.dir, ["checkout", "-q", "main"])
    const listed = commits(repo, "refs/heads/codeops/issue-12")
    assert.equal(listed.status, 0, listed.stdout + listed.stderr)
    assert.deepEqual(listed.json, { ok: true, commits: [first, second] })
    const checked = check(repo)
    assert.deepEqual(checked.json.commits, [first, second])
    assert.equal(checked.json.action, "checkout-local")
  })
})

describe("ST-30/31/32 base, dirty tree, and author checks", () => {
  it("should report base-unavailable, branch-unavailable, and baseMoved", () => {
    const missingBase = initRepo()
    const missing = check(missingBase, { baseTip: "f".repeat(40) })
    assert.equal(missing.status, 0, missing.stdout)
    assert.equal(missing.json.action, "stop")
    assert.equal(missing.json.reason, "base-unavailable")

    const missingRemote = initRepo()
    const noRemote = check(missingRemote, { remoteExists: 1, remoteRef: "refs/codeops/deliver/12" })
    assert.equal(noRemote.json.reason, "branch-unavailable")
    const wrongTip = check(missingRemote, {
      remoteExists: 1, remoteRef: "refs/codeops/deliver/12", remoteTip: "a".repeat(40),
    })
    assert.equal(wrongTip.json.reason, "branch-unavailable")

    const moved = initRepo()
    const tip = branchCommit(moved, "codeops/issue-12", ["Alice", "alice@example.com"])
    const newBase = commit(moved, "base-advance.txt", "new\n", ["Alice", "alice@example.com"])
    const existing = check(moved, { baseTip: newBase })
    assert.equal(existing.json.action, "checkout-local")
    assert.equal(existing.json.baseMoved, true)
    assert.deepEqual(existing.json.commits, [tip])
    assert.equal(git(moved.dir, ["rev-parse", "codeops/issue-12"]), tip)
  })

  it("should classify dirty ownership and clean detached checkouts", () => {
    const own = initRepo()
    branchAt(own, "codeops/issue-12", own.base)
    git(own.dir, ["checkout", "-q", "codeops/issue-12"])
    writeFileSync(join(own.dir, "base.txt"), "dirty\n", "utf8")
    const ownResult = check(own)
    assert.equal(ownResult.json.action, "reuse")
    assert.equal(ownResult.json.dirty, true)
    assert.equal(ownResult.json.dirtyOwner, "own")
    assert.equal(ownResult.json.restoreOriginal, false)

    const otherIssue = initRepo()
    branchAt(otherIssue, "codeops/issue-7", otherIssue.base)
    git(otherIssue.dir, ["checkout", "-q", "codeops/issue-7"])
    writeFileSync(join(otherIssue.dir, "base.txt"), "dirty\n", "utf8")
    const otherResult = check(otherIssue)
    assert.equal(otherResult.json.action, "stop")
    assert.equal(otherResult.json.reason, "dirty-tree-other")
    assert.equal(otherResult.json.dirtyOwner, "other")
    assert.equal(otherResult.json.dirtyBranch, "codeops/issue-7")
    assert.equal(otherResult.json.dirtyIssue, 7)

    const mainDirty = initRepo()
    writeFileSync(join(mainDirty.dir, "base.txt"), "dirty\n", "utf8")
    const mainResult = check(mainDirty)
    assert.equal(mainResult.json.action, "stop")
    assert.equal(mainResult.json.reason, "dirty-tree")
    assert.equal(mainResult.json.restoreOriginal, false)

    const detached = initRepo()
    git(detached.dir, ["checkout", "-q", "--detach", "HEAD"])
    const cleanDetached = check(detached)
    assert.equal(cleanDetached.json.action, "create")
    assert.equal(cleanDetached.json.originalBranch, null)
    assert.equal(cleanDetached.json.restoreOriginal, false)
    writeFileSync(join(detached.dir, "dirty.txt"), "dirty\n", "utf8")
    const dirtyDetached = check(detached)
    assert.equal(dirtyDetached.json.reason, "dirty-tree")
    assert.equal(dirtyDetached.json.originalBranch, null)
  })

  it("should enforce exact author identity over the target range only", () => {
    const matching = initRepo({ baseAuthor: ["Base", "base@example.com"] })
    branchCommit(matching, "codeops/issue-12", ["Alice", "alice@example.com"])
    const ok = check(matching)
    assert.equal(ok.json.action, "checkout-local")
    assert.deepEqual(ok.json.foreignCommits, [])

    const wrongName = initRepo()
    const badNameCommit = branchCommit(wrongName, "codeops/issue-12", ["Bob", "alice@example.com"])
    const nameResult = check(wrongName)
    assert.equal(nameResult.json.action, "stop")
    assert.equal(nameResult.json.reason, "foreign-author")
    assert.deepEqual(nameResult.json.foreignCommits, [badNameCommit])

    const wrongEmail = initRepo()
    const badEmailCommit = branchCommit(wrongEmail, "codeops/issue-12", ["Alice", "other@example.com"])
    const emailResult = check(wrongEmail)
    assert.equal(emailResult.json.reason, "foreign-author")
    assert.deepEqual(emailResult.json.foreignCommits, [badEmailCommit])

    const missingConfig = initRepo()
    branchCommit(missingConfig, "codeops/issue-12", ["Alice", "alice@example.com"])
    git(missingConfig.dir, ["config", "--unset", "user.name"])
    const configResult = check(missingConfig)
    assert.equal(configResult.json.reason, "foreign-author")
    assert.equal(configResult.json.foreignCommits.length, 1)

    const foreignOriginal = initRepo({ baseAuthor: ["Base", "base@example.com"] })
    commit(foreignOriginal, "main-foreign.txt", "x\n", ["Other", "other@example.com"])
    branchAt(foreignOriginal, "codeops/issue-12", foreignOriginal.base)
    const baseOnly = check(foreignOriginal)
    assert.equal(baseOnly.json.action, "checkout-local")
    assert.deepEqual(baseOnly.json.foreignCommits, [])

    const createNoConfig = initRepo()
    git(createNoConfig.dir, ["config", "--unset", "user.name"])
    git(createNoConfig.dir, ["config", "--unset", "user.email"])
    assert.equal(check(createNoConfig).json.action, "create")
  })
})
