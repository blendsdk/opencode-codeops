/**
 * Specification tests for the removal of the local Discovery page (RD-12).
 *
 * These cases pin what must be gone — the page, its runtime, its build and
 * dependencies, its flags, its config key, and every shipped reference to them —
 * and, paired with each absence, what must remain: chat question rounds, the
 * requirements/planning Discovery methodology, and the release note.
 *
 * This is the specification oracle: a failing test means the implementation is
 * wrong, never the test.
 *
 * @module page-removal-content.spec.test
 */

import assert from "node:assert/strict"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, it } from "node:test"

/** Repository root: this file lives in `<root>/scripts/`. */
const ROOT = new URL("..", import.meta.url).pathname

/** The dev dependencies only the Discovery page used. */
const UI_PACKAGES = [
  "@fluentui/react-components",
  "@fluentui/react-icons",
  "@griffel/react",
  "@types/react",
  "@types/react-dom",
  "esbuild",
  "react",
  "react-dom",
]

/**
 * Read a repository file as UTF-8.
 *
 * @param {string} relativePath - Path from the repository root.
 * @returns {string} File contents.
 */
function read(relativePath) {
  return readFileSync(join(ROOT, relativePath), "utf8")
}

/**
 * List the entries of a repository directory whose names start with a prefix.
 *
 * @param {string} directory - Directory from the repository root.
 * @param {string} prefix - Required name prefix.
 * @returns {string[]} Matching entry names.
 */
function entriesStartingWith(directory, prefix) {
  return readdirSync(join(ROOT, directory)).filter((name) => name.startsWith(prefix))
}

describe("runtime and page files (ST-5)", () => {
  it("leaves no page, runtime module, build script, runtime test, or map group", () => {
    for (const path of [
      "discovery-ui",
      "scripts/build-discovery-ui.mjs",
      "codeops/test-map/discovery-ui.json",
    ]) {
      assert.equal(existsSync(join(ROOT, path)), false, `${path} must not exist`)
    }
    assert.deepEqual(entriesStartingWith("bin/lib", "discovery-"), [])
    assert.deepEqual(entriesStartingWith("bin", "discovery-"), [])
    assert.deepEqual(entriesStartingWith("plugin", "discovery-"), [])
    assert.deepEqual(entriesStartingWith("scripts", "discovery-ui"), [])
  })
})

describe("package manifest (ST-4)", () => {
  it("has no Discovery build, prepack, typecheck project, or files entry", () => {
    const manifest = JSON.parse(read("package.json"))
    assert.equal(manifest.scripts["build:discovery"], undefined)
    assert.equal(manifest.scripts.prepack, undefined)
    assert.equal(manifest.scripts.typecheck, "tsc --noEmit")
    assert.deepEqual(
      manifest.files.filter((entry) => entry.includes("discovery-ui")),
      []
    )
  })

  it("has no UI-only dependency in the manifest or the lockfile root", () => {
    const manifest = JSON.parse(read("package.json"))
    const lockRoot = JSON.parse(read("package-lock.json")).packages[""]
    for (const source of [manifest, lockRoot]) {
      for (const field of ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"]) {
        const names = Object.keys(source[field] ?? {})
        for (const name of UI_PACKAGES) {
          assert.ok(!names.includes(name), `${name} must not be in ${field}`)
        }
      }
    }
  })
})
