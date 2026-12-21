/**
 * Specification tests for `branch get`.
 *
 * Covers issue and push repository selection, branch-specific push remote
 * resolution, URL-encoded slash names, 404 absence, closed provider errors,
 * ref validation, and malformed responses.
 *
 * This is the specification oracle: a failing case means the adapter is
 * wrong, never the test.
 *
 * @module codeops_repo_branch.spec.test
 */

import assert from "node:assert/strict"
import { describe, it } from "node:test"

import {
  fail,
  forkFixture,
  githubGh,
  makeBin,
  ok,
  run,
} from "./codeops_repo_fixtures.mjs"

const TIP = "a".repeat(40)
const BRANCH_PATH = "/repos/org/proj/branches/codeops%2Fissue-12"
const FORK_BRANCH_PATH = "/repos/me/fork/branches/codeops%2Fissue-12"

describe("ST-3 branch get repository selection", () => {
  it("should read a slash branch from the issue repository and return its tip", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        [`api:GET ${BRANCH_PATH}`]: ok({ name: "codeops/issue-12", commit: { sha: TIP } }),
      }),
    })
    const result = run(fixture, bin, [
      "branch", "get", "codeops/issue-12", "--repository", "issue",
    ])
    assert.equal(result.status, 0, result.stdout)
    assert.deepEqual(result.json().result, {
      repository: "org/proj",
      branch: "codeops/issue-12",
      exists: true,
      sha: TIP,
    })
    const paths = bin.ghLog().filter((entry) => entry.argv[0] === "api").map((entry) => entry.argv[1])
    assert.ok(paths.includes(BRANCH_PATH))
  })

  it("should default to the issue repository when --repository is omitted", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        [`api:GET ${BRANCH_PATH}`]: ok({ commit: { sha: TIP } }),
      }),
    })
    const result = run(fixture, bin, ["branch", "get", "codeops/issue-12"])
    assert.equal(result.status, 0, result.stdout)
    assert.equal(result.json().result.repository, "org/proj")
  })

  it("should resolve the push repository for the named branch in Git order", () => {
    const pushDefaultWins = forkFixture({
      gitConfig: {
        "branch.codeops/issue-12.remote": "origin",
        "remote.pushDefault": "upstream",
      },
    })
    const first = makeBin({
      gitState: pushDefaultWins.gitState,
      ghState: githubGh({
        [`api:GET ${BRANCH_PATH}`]: ok({ commit: { sha: TIP } }),
      }),
    })
    const selected = run(pushDefaultWins, first, [
      "branch", "get", "codeops/issue-12", "--repository", "push",
    ])
    assert.equal(selected.status, 0, selected.stdout)
    assert.deepEqual(selected.json().result, {
      repository: "org/proj",
      branch: "codeops/issue-12",
      exists: true,
      sha: TIP,
    })

    const branchPushRemoteWins = forkFixture({
      gitConfig: {
        "branch.codeops/issue-12.pushRemote": "origin",
        "remote.pushDefault": "upstream",
      },
    })
    const second = makeBin({
      gitState: branchPushRemoteWins.gitState,
      ghState: githubGh({
        [`api:GET ${FORK_BRANCH_PATH}`]: ok({ commit: { sha: TIP } }),
      }),
    })
    const fork = run(branchPushRemoteWins, second, [
      "branch", "get", "codeops/issue-12", "--repository", "push",
    ])
    assert.equal(fork.status, 0, fork.stdout)
    assert.equal(fork.json().result.repository, "me/fork")
  })
})

describe("ST-4 branch get errors", () => {
  it("should return exists:false for a 404 response", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        [`api:GET ${BRANCH_PATH}`]: fail("gh: Not Found (HTTP 404)"),
      }),
    })
    const result = run(fixture, bin, ["branch", "get", "codeops/issue-12"])
    assert.equal(result.status, 0, result.stdout)
    assert.deepEqual(result.json().result, {
      repository: "org/proj",
      branch: "codeops/issue-12",
      exists: false,
      sha: "",
    })
  })

  it("should propagate permission-denied and map a read timeout to cli-error", () => {
    const fixture = forkFixture()
    const deniedBin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        [`api:GET ${BRANCH_PATH}`]: fail("gh: HTTP 403: forbidden"),
      }),
    })
    const denied = run(fixture, deniedBin, ["branch", "get", "codeops/issue-12"])
    assert.equal(denied.status, 1)
    assert.equal(denied.json().error.code, "permission-denied")

    const slowBin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        [`api:GET ${BRANCH_PATH}`]: { delay: 3, json: { commit: { sha: TIP } } },
      }),
    })
    const timeout = run(
      fixture,
      slowBin,
      ["--test-clock", "branch", "get", "codeops/issue-12"],
      { env: { CODEOPS_REPO_TEST_TIMEOUT: "1.0" } },
    )
    assert.equal(timeout.status, 1)
    assert.equal(timeout.json().error.code, "cli-error")
  })

  it("should reject an invalid branch name before any provider call", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const result = run(fixture, bin, ["branch", "get", "bad:ref"])
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "invalid-input")
    assert.equal(bin.ghLog().filter((entry) => entry.argv[0] === "api").length, 0)
  })
})

describe("ST-16 malformed branch responses", () => {
  it("should reject a missing commit or an invalid SHA with cli-error", () => {
    const fixture = forkFixture()
    for (const response of [
      ok({ name: "codeops/issue-12" }),
      ok({ commit: { sha: "not-a-sha" } }),
      ok(["not", "an", "object"]),
    ]) {
      const bin = makeBin({
        gitState: fixture.gitState,
        ghState: githubGh({ [`api:GET ${BRANCH_PATH}`]: response }),
      })
      const result = run(fixture, bin, ["branch", "get", "codeops/issue-12"])
      assert.equal(result.status, 1)
      assert.equal(result.json().ok, false)
      assert.equal(result.json().error.code, "cli-error")
      assert.equal(result.json().result, null)
    }
  })
})
