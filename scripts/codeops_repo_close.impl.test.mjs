/**
 * Implementation tests for the issue relation, unlink, and close-proof edges of
 * `scripts/codeops_repo.py`.
 *
 * The specification suite pins the published close-check contract. These cases
 * add the fallback and failure edges around it: a child id resolved from the
 * issue read, an absent link that performs no work, compare outcomes, a foreign
 * pull-request base, branch-head discovery, an absent stored close reason, and
 * an unreadable issue. They drive the real adapter through its command line
 * against the shared fake CLI harness.
 *
 * @module codeops_repo_close.impl.test
 */

import assert from "node:assert/strict"
import { describe, it } from "node:test"

import {
  baseConfig,
  fail,
  forkFixture,
  githubGh,
  issueFixture,
  makeBin,
  makeRepo,
  ok,
  run,
  runFixture,
} from "./codeops_repo_fixtures.mjs"

/** Repository metadata whose default branch is readable. */
function repositoryInfo() {
  return {
    default_branch: "main",
    visibility: "private",
    permissions: { pull: true, push: true, triage: true },
  }
}

/** Workflow-run listing with exactly one successful run. */
function greenRuns() {
  return {
    total_count: 1,
    workflow_runs: [runFixture({ id: 1, name: "ci", conclusion: "success" })],
  }
}

/** Compare payload for one commit against the default branch. */
function compare(status, behindBy) {
  return ok({ status, behind_by: behindBy })
}

/** One merged pull request into the issue repository's default branch. */
function pullRequest(overrides = {}) {
  return {
    number: 42,
    state: "closed",
    merged: true,
    merged_at: "2026-11-20T10:00:00Z",
    merge_commit_sha: "9a2b3c4",
    base: { ref: "main", repo: { full_name: "org/proj" } },
    head: { sha: "4f1c2a9", ref: "feat/cache", repo: { full_name: "org/proj" } },
    ...overrides,
  }
}

/** Close-check fixtures without a repository section, on a feature branch. */
function closeFixture() {
  return makeRepo({
    remotes: {
      origin: "git@github.com:me/fork.git",
      upstream: "https://github.com/org/proj.git",
    },
    config: baseConfig(),
    branch: "feat/cache",
  })
}

/** Close-check fake state with a readable default branch and green checks. */
function closeGh(responses = {}) {
  return githubGh({
    "api:GET /repos/org/proj": ok(repositoryInfo()),
    "api:GET /repos/org/proj/issues/12": ok(issueFixture({ number: 12 })),
    "api:GET /repos/org/proj/pulls": ok([]),
    "api:GET /repos/org/proj/rules/branches/main": ok([]),
    "api:GET /repos/org/proj/actions/runs": ok(greenRuns()),
    ...responses,
  })
}

describe("unlink fallback edges", () => {
  it("should resolve the child id from the issue read when the listing omits it", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues/10": ok(issueFixture({ number: 10 })),
        "api:GET /repos/org/proj/issues/10/sub_issues": ok([{ number: 12 }]),
        "issue edit": fail("gh: HTTP 403: forbidden"),
        "api:GET /repos/org/proj/issues/12": ok(issueFixture({ number: 12, id: 777 })),
        "api:DELETE /repos/org/proj/issues/10/sub_issue": ok({}),
      }),
    })
    const result = run(fixture, bin, ["issue", "unlink", "--parent", "10", "--child", "12"])
    assert.equal(result.status, 0)
    assert.equal(result.json().result.changed, true)
    const removal = bin.ghLog().find((entry) => entry.key.startsWith("api:DELETE"))
    assert.ok(removal)
    assert.equal(JSON.parse(removal.stdin).sub_issue_id, 777)
  })

  it("should not read the child when the link is absent", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues/10": ok(issueFixture({ number: 10 })),
        "api:GET /repos/org/proj/issues/10/sub_issues": ok([]),
      }),
    })
    const result = run(fixture, bin, ["issue", "unlink", "--parent", "10", "--child", "12"])
    assert.equal(result.status, 0)
    assert.equal(result.json().result.changed, false)
    assert.equal(
      bin.ghLog().some((entry) => String(entry.request).includes("/issues/12")),
      false,
    )
    assert.equal(bin.ghLog().some((entry) => entry.key === "issue edit"), false)
  })
})

describe("close-proof edges", () => {
  it("should treat an identical compare with zero commits behind as contained", () => {
    const fixture = closeFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: closeGh({
        "api:GET /repos/org/proj/compare/4f1c2a9...main": compare("identical", 0),
      }),
    })
    const result = run(fixture, bin, ["close-check", "--issue", "12", "--commit", "4f1c2a9"])
      .json()
      .result
    assert.deepEqual(result.containment, [{ commit: "4f1c2a9", contained: true }])
    assert.equal(result.checks.commit, "4f1c2a9")
    assert.equal(result.green, true)
  })

  it("should refuse a merge proof whose commits are ahead but behind the branch", () => {
    const fixture = closeFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: closeGh({
        "api:GET /repos/org/proj/compare/4f1c2a9...main": compare("ahead", 1),
      }),
    })
    const result = run(fixture, bin, ["close-check", "--issue", "12", "--commit", "4f1c2a9"])
      .json()
      .result
    assert.deepEqual(result.containment, [{ commit: "4f1c2a9", contained: false }])
    assert.equal(result.green, false)
    assert.ok(result.reasons.length > 0)
  })

  it("should reject an explicit pull request based on a foreign repository", () => {
    const fixture = closeFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: closeGh({
        "api:GET /repos/org/proj/pulls/42": ok(
          pullRequest({ base: { ref: "main", repo: { full_name: "other/repo" } } }),
        ),
      }),
    })
    const envelope = run(fixture, bin, ["close-check", "--issue", "12", "--pr", "42"]).json()
    assert.equal(envelope.result.pr, null)
    assert.equal(envelope.result.green, false)
    assert.ok(envelope.warnings.some((warning) => warning.includes("does not target")))
  })

  it("should discover a merged pull request from the pushed branch head", () => {
    const fixture = closeFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: closeGh({
        "api:GET /repos/org/proj/pulls": ok([pullRequest()]),
      }),
    })
    const result = run(fixture, bin, [
      "close-check", "--issue", "12", "--branch", "feat/cache",
    ]).json().result
    assert.equal(result.pr.number, 42)
    assert.equal(result.green, true)
    const discovery = bin
      .ghLog()
      .find((entry) => String(entry.request).includes("/pulls?"))
    assert.ok(discovery)
    assert.match(String(discovery.request), /head=me%3Afeat%2Fcache/)
  })

  it("should evaluate required checks against the issue repository's default branch", () => {
    const fixture = closeFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: closeGh({
        "api:GET /repos/org/proj/pulls/42": ok(pullRequest()),
        "api:GET /repos/org/proj/rules/branches/main": ok([
          {
            type: "required_status_checks",
            parameters: { required_status_checks: [{ context: "ci" }] },
          },
        ]),
        "api:GET /repos/org/proj/commits/9a2b3c4/check-runs": ok({
          total_count: 1,
          check_runs: [
            {
              id: 1,
              name: "ci",
              status: "completed",
              conclusion: "success",
              html_url: "https://example.test/checks/1",
              head_sha: "9a2b3c4",
            },
          ],
        }),
        "api:GET /repos/org/proj/commits/9a2b3c4/status": ok({ statuses: [] }),
      }),
    })
    const result = run(fixture, bin, ["close-check", "--issue", "12", "--pr", "42"]).json().result
    assert.equal(result.checks.required, "rules")
    assert.equal(result.checks.state, "success")
    assert.equal(result.green, true)
    assert.equal(
      bin.ghLog().some((entry) => String(entry.request).includes("/rules/branches/feat")),
      false,
    )
  })

  it("should preserve an absent stored close reason", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues/7": ok(
          issueFixture({ number: 7, state: "closed", state_reason: null }),
        ),
      }),
    })
    const result = run(fixture, bin, ["issue", "close", "7", "--reason", "completed"]).json()
      .result
    assert.equal(result.issue.state, "closed")
    assert.equal(result.issue.stateReason, null)
    assert.equal(result.changed, false)
    assert.equal(result.comment, null)
  })

  it("should report an unreadable issue as an error envelope", () => {
    const fixture = closeFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: closeGh() })
    const result = run(fixture, bin, ["close-check", "--issue", "99"])
    assert.equal(result.status, 1)
    assert.equal(result.json().ok, false)
    assert.equal(result.json().error.code, "not-found")
  })
})

describe("close-proof hardening", () => {
  it("should accept a merged association that omits the merged boolean", () => {
    const fixture = closeFixture()
    const association = pullRequest()
    delete association.merged
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: closeGh({
        "api:GET /repos/org/proj/commits/4f1c2a9/pulls": ok([association]),
        "api:GET /repos/org/proj/compare/4f1c2a9...main": compare("diverged", 1),
      }),
    })
    const result = run(fixture, bin, ["close-check", "--issue", "12", "--commit", "4f1c2a9"])
      .json()
      .result
    assert.equal(result.pr.merged, true)
    assert.equal(result.green, true)
  })

  it("should prefer a merged pull request in a branch listing", () => {
    const fixture = closeFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: closeGh({
        "api:GET /repos/org/proj/pulls": ok([
          pullRequest({ number: 41, merged: false, merged_at: null, merge_commit_sha: null }),
          pullRequest(),
        ]),
      }),
    })
    const result = run(fixture, bin, [
      "close-check", "--issue", "12", "--branch", "feat/cache",
    ]).json().result
    assert.equal(result.pr.number, 42)
    assert.equal(result.green, true)
  })

  it("should reject a merge into a branch other than the default", () => {
    const fixture = closeFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: closeGh({
        "api:GET /repos/org/proj/pulls/42": ok(
          pullRequest({ base: { ref: "release/1.x", repo: { full_name: "org/proj" } } }),
        ),
      }),
    })
    const result = run(fixture, bin, ["close-check", "--issue", "12", "--pr", "42"]).json().result
    assert.equal(result.green, false)
    assert.ok(result.reasons.some((reason) => reason.includes("release/1.x")))
  })

  it("should not warn when an ordinary issue has no parent", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues/7": ok(issueFixture({ number: 7 })),
        "api:GET /repos/org/proj/issues/7/comments": ok([]),
        "api:GET /repos/org/proj/issues/7/parent": fail("gh: Not Found (HTTP 404)"),
        "api:GET /repos/org/proj/issues/7/dependencies/blocked_by": ok([]),
        "api:GET /repos/org/proj/issues/7/dependencies/blocking": ok([]),
      }),
    })
    const body = run(fixture, bin, ["issue", "get", "7"]).json()
    assert.equal(body.result.issue.parent, null)
    assert.deepEqual(body.warnings, [])
  })

  it("should treat a malformed relation listing as unavailable", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues/7": ok(issueFixture({ number: 7 })),
        "api:GET /repos/org/proj/issues/7/comments": ok([]),
        "api:GET /repos/org/proj/issues/7/parent": fail("gh: Not Found (HTTP 404)"),
        "api:GET /repos/org/proj/issues/7/dependencies/blocked_by": ok([{ number: "5" }]),
        "api:GET /repos/org/proj/issues/7/dependencies/blocking": ok([]),
      }),
    })
    const body = run(fixture, bin, ["issue", "get", "7"]).json()
    assert.equal(body.result.issue.blockedBy, null)
    assert.ok(body.warnings.some((warning) => warning.includes("malformed")))
  })

  it("should fail closed when one branch-rule source is unreadable", () => {
    const fixture = closeFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: closeGh({
        "api:GET /repos/org/proj/compare/4f1c2a9...main": compare("ahead", 0),
        "api:GET /repos/org/proj/rules/branches/main": fail("gh: HTTP 403: forbidden"),
      }),
    })
    const result = run(fixture, bin, ["close-check", "--issue", "12", "--commit", "4f1c2a9"])
      .json()
      .result
    assert.equal(result.checks.required, "unknown")
    assert.equal(result.checks.green, false)
    assert.equal(result.green, false)
  })

  it("should fail closed when a partially readable rule source supplies contexts", () => {
    const fixture = closeFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: closeGh({
        "api:GET /repos/org/proj/compare/4f1c2a9...main": compare("ahead", 0),
        "api:GET /repos/org/proj/rules/branches/main": fail("gh: HTTP 403: forbidden"),
        "api:GET /repos/org/proj/branches/main/protection": ok({
          required_status_checks: { contexts: ["lint"] },
        }),
      }),
    })
    const result = run(fixture, bin, ["close-check", "--issue", "12", "--commit", "4f1c2a9"])
      .json()
      .result
    assert.equal(result.checks.required, "unknown")
    assert.equal(result.green, false)
  })

  it("should rank a default-branch merge above a release-branch merge", () => {
    const fixture = closeFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: closeGh({
        "api:GET /repos/org/proj/pulls": ok([
          pullRequest({ number: 41, base: { ref: "release/1.x", repo: { full_name: "org/proj" } } }),
          pullRequest({ number: 42 }),
        ]),
      }),
    })
    const result = run(fixture, bin, [
      "close-check", "--issue", "12", "--branch", "feat/cache",
    ]).json().result
    assert.equal(result.pr.number, 42)
    assert.equal(result.green, true)
  })

  it("should reject a branch name used as a commit", () => {
    const fixture = closeFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: closeGh() })
    const result = run(fixture, bin, ["close-check", "--issue", "12", "--commit", "main"])
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "invalid-input")
  })
})
