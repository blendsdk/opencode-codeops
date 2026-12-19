/**
 * Implementation tests for the project registry helpers.
 *
 * These cover the internals the specification leaves open: path containment
 * by whole segments, how a missing folder is told apart from an unreachable
 * one, write failures that must leave no temporary files, and unreadable
 * folders during a scan.
 *
 * @module project-registry.impl.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, it } from "node:test"

import { contains, folderState, scanFolders, updateRegistry } from "./lib/project-registry.mjs"

/** Temporary directories created by a test, removed after each test. */
const created = []

afterEach(() => {
  while (created.length > 0) {
    const dir = created.pop()
    spawnSync("chmod", ["-R", "u+rwx", dir])
    rmSync(dir, { recursive: true, force: true })
  }
})

/** Creates a throwaway directory and returns its canonical path. */
function tempDir(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  created.push(dir)
  return realpathSync.native(dir)
}

/** True when permission bits restrict this process (not root, not Windows). */
const permissionsApply = process.platform !== "win32" && process.getuid?.() !== 0

describe("path containment", () => {
  it("matches whole path segments only", () => {
    assert.equal(contains("/a/foo", "/a/foo"), true)
    assert.equal(contains("/a/foo", "/a/foo/bar"), true)
    assert.equal(contains("/a/foo/", "/a/foo/bar"), true)
    assert.equal(contains("/a/foo", "/a/foobar"), false)
    assert.equal(contains("/a/foo", "/a"), false)
  })
})

describe("folder state", () => {
  it("treats a missing path and a path below a file as missing", () => {
    const base = tempDir("registry-impl-")
    writeFileSync(join(base, "file"), "x")
    assert.equal(folderState(join(base, "nope")), "missing")
    assert.equal(folderState(join(base, "file", "child")), "missing")
    assert.equal(folderState(base), "present")
  })

  it("keeps a folder it cannot reach", { skip: !permissionsApply }, () => {
    const base = tempDir("registry-impl-")
    const locked = join(base, "locked")
    mkdirSync(join(locked, "inner"), { recursive: true })
    chmodSync(locked, 0o000)
    assert.equal(folderState(join(locked, "inner")), "unreachable:EACCES")
  })
})

describe("registry writes", () => {
  it("reports a failed write and leaves no temporary file", { skip: !permissionsApply }, () => {
    const home = tempDir("registry-impl-home-")
    mkdirSync(join(home, ".codeops"), { mode: 0o700 })
    chmodSync(join(home, ".codeops"), 0o500)
    const result = updateRegistry(home, (registry) => ({
      ...registry,
      projects: [{ path: "/x", registeredAt: "t", lastSeen: "t" }],
    }))
    assert.equal(result.ok, false)
    chmodSync(join(home, ".codeops"), 0o700)
    assert.deepEqual(readdirSync(join(home, ".codeops")), [])
  })
})

describe("folder scan", () => {
  it("counts unreadable folders and keeps scanning", { skip: !permissionsApply }, () => {
    const scan = tempDir("registry-impl-scan-")
    mkdirSync(join(scan, "locked"))
    mkdirSync(join(scan, "open"))
    chmodSync(join(scan, "locked"), 0o000)
    const result = scanFolders([scan])
    assert.equal(result.unreadable, 1)
    assert.deepEqual(result.projects, [])
  })
})
