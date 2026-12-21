/**
 * Close-proof specification tests for `scripts/codeops_repo.py`.
 *
 * These cases pin four behaviors: the provider-neutral relation reads on an
 * issue, the sub-issue unlink with its removal fallback, the read-only close
 * check that proves a merge and its required checks, and the close result for
 * an issue that is already closed.
 *
 * The tests drive the real adapter through its command line against the fake
 * `gh` and `git` executables from `codeops_repo_fixtures.mjs`.
 *
 * This is the specification oracle: a failing case means the adapter is
 * wrong, never the test.
 *
 * @module codeops_repo_close.spec.test
 */

import assert from "node:assert/strict"
import { describe, it } from "node:test"

import {
  baseConfig,
  commentFixture,
  fail,
  forkFixture,
  githubGh,
  issueFixture,
  makeBin,
  makeRepo,
  ok,
  operationMarker,
  run,
  runFixture,
  writePayload,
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
function comparePayload(status, behindBy) {
  return ok({ status, behind_by: behindBy })
}

/** One merged pull request into the issue repository's default branch. */
function prFixture(overrides = {}) {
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

/**
 * Fake `gh` state for a close-check run.
 *
 * The default branch is readable, the open issue exists, the default-branch
 * rules are empty (so every triggered run counts), and the merge commit has a
 * successful run. A case overrides the keys it needs.
 */
function closeCheckGh(responses = {}) {
  return githubGh({
    "api:GET /repos/org/proj": ok(repositoryInfo()),
    "api:GET /repos/org/proj/issues/12": ok(issueFixture({ number: 12, state: "open" })),
    "api:GET /repos/org/proj/pulls": ok([]),
    "api:GET /repos/org/proj/rules/branches/main": ok([]),
    "api:GET /repos/org/proj/actions/runs": ok(greenRuns()),
    ...responses,
  })
}

/**
 * Close-check fixture without a `repo` section.
 *
 * The current branch is deliberately different from the issue repository's
 * default branch, so the required-check evaluation must use the default branch.
 */
function closeCheckFixture(branch = "feat/cache") {
  return makeRepo({
    remotes: {
      origin: "git@github.com:me/fork.git",
      upstream: "https://github.com/org/proj.git",
    },
    config: baseConfig(),
    branch,
  })
}

describe("issue relation reads", () => {
  it("should expose the parent, blocked-by, blocking, and sub-issue summary", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues/7": ok(
          issueFixture({ number: 7, sub_issues_summary: { total: 2, completed: 1 } }),
        ),
        "api:GET /repos/org/proj/issues/7/comments": ok([]),
        "api:GET /repos/org/proj/issues/7/parent": ok({
          number: 3,
          title: "Parent issue",
          state: "open",
        }),
        "api:GET /repos/org/proj/issues/7/dependencies/blocked_by": ok([
          { number: 5, title: "Blocking work", state: "open" },
        ]),
        "api:GET /repos/org/proj/issues/7/dependencies/blocking": ok([
          { number: 9, title: "Dependent work", state: "open" },
        ]),
      }),
    })

    const result = run(fixture, bin, ["issue", "get", "7"])
    assert.equal(result.status, 0)
    const issue = result.json().result.issue
    assert.deepEqual(issue.parent, { number: 3, title: "Parent issue" })
    assert.deepEqual(issue.blockedBy, [{ number: 5, title: "Blocking work" }])
    assert.deepEqual(issue.blocking, [{ number: 9, title: "Dependent work" }])
    assert.deepEqual(issue.subIssues, { total: 2, completed: 1 })
  })

  it("should return null relations plus a warning when the relation endpoints are unreadable", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues/7": ok(issueFixture({ number: 7 })),
        "api:GET /repos/org/proj/issues/7/comments": ok([]),
        "api:GET /repos/org/proj/issues/7/parent": fail("gh: Not Found (HTTP 404)"),
        "api:GET /repos/org/proj/issues/7/dependencies/blocked_by": fail("gh: HTTP 403: forbidden"),
        "api:GET /repos/org/proj/issues/7/dependencies/blocking": fail("gh: Not Found (HTTP 404)"),
      }),
    })

    const result = run(fixture, bin, ["issue", "get", "7"])
    assert.equal(result.status, 0)
    const body = result.json()
    assert.equal(body.result.issue.parent, null)
    assert.equal(body.result.issue.blockedBy, null)
    assert.equal(body.result.issue.blocking, null)
    assert.ok(body.warnings.length > 0, "an unreadable relation must warn")
  })
})

describe("sub-issue unlink", () => {
  it("should remove a listed child once and treat a repeat as a no-op", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues/10": ok(issueFixture({ number: 10 })),
        "api:GET /repos/org/proj/issues/10/sub_issues": [
          ok([{ number: 12, id: 5000 }]),
          ok([]),
        ],
      }),
    })

    const first = run(fixture, bin, ["issue", "unlink", "--parent", "10", "--child", "12"])
    assert.equal(first.status, 0)
    assert.deepEqual(first.json().result, {
      issue: { number: 10, state: "open", stateReason: null },
      changed: true,
    })
    const removals = bin
      .ghLog()
      .filter((entry) => entry.key === "issue edit" && entry.argv.includes("--remove-sub-issue"))
    assert.equal(removals.length, 1)
    assert.equal(removals[0].argv[removals[0].argv.indexOf("--remove-sub-issue") + 1], "12")

    const second = run(fixture, bin, ["issue", "unlink", "--parent", "10", "--child", "12"])
    assert.equal(second.status, 0)
    assert.deepEqual(second.json().result, {
      issue: { number: 10, state: "open", stateReason: null },
      changed: false,
    })
    assert.equal(
      bin.ghLog().filter((entry) => entry.key === "issue edit" && entry.argv.includes("--remove-sub-issue"))
        .length,
      1,
      "the repeat unlink must not mutate again",
    )
  })
})

describe("link and unlink failure handling", () => {
  it("should report a failed link as an error envelope", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues/10": ok(issueFixture({ number: 10 })),
        "api:GET /repos/org/proj/issues/10/sub_issues": ok([]),
        "issue edit": fail("gh: HTTP 403: forbidden"),
      }),
    })

    const result = run(fixture, bin, ["issue", "link", "--parent", "10", "--child", "12"])
    assert.notEqual(result.status, 0)
    const body = result.json()
    assert.equal(body.ok, false)
    assert.equal(typeof body.error, "object")
    assert.ok(body.error.message.length > 0)
  })

  it("should fall back to the delete endpoint when the edit removal fails", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues/10": ok(issueFixture({ number: 10 })),
        "api:GET /repos/org/proj/issues/10/sub_issues": ok([{ number: 12, id: 5000 }]),
        "api:GET /repos/org/proj/issues/12": ok(issueFixture({ number: 12, id: 5000 })),
        "issue edit": fail("gh: HTTP 403: forbidden"),
        "api:DELETE /repos/org/proj/issues/10/sub_issue": ok({}),
      }),
    })

    const result = run(fixture, bin, ["issue", "unlink", "--parent", "10", "--child", "12"])
    assert.equal(result.status, 0)
    assert.deepEqual(result.json().result, {
      issue: { number: 10, state: "open", stateReason: null },
      changed: true,
    })
    const deletion = bin.ghLog().find((entry) => entry.key === "api:DELETE /repos/org/proj/issues/10/sub_issue")
    assert.ok(deletion, "the fallback must call the delete endpoint")
    assert.deepEqual(JSON.parse(deletion.stdin), { sub_issue_id: 5000 })
  })

  it("should fail when both removal paths fail", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues/10": ok(issueFixture({ number: 10 })),
        "api:GET /repos/org/proj/issues/10/sub_issues": ok([{ number: 12, id: 5000 }]),
        "api:GET /repos/org/proj/issues/12": ok(issueFixture({ number: 12, id: 5000 })),
        "issue edit": fail("gh: HTTP 403: forbidden"),
        "api:DELETE /repos/org/proj/issues/10/sub_issue": fail("gh: HTTP 403: forbidden"),
      }),
    })

    const result = run(fixture, bin, ["issue", "unlink", "--parent", "10", "--child", "12"])
    assert.notEqual(result.status, 0)
    const body = result.json()
    assert.equal(body.ok, false)
    assert.equal(typeof body.error, "object")
    assert.ok(body.error.message.length > 0)
  })
})

describe("close check proof", () => {
  it("should prove a merged pull request with green merge-commit checks", () => {
    const fixture = closeCheckFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: closeCheckGh({
        "api:GET /repos/org/proj/pulls/42": ok(prFixture()),
        "api:GET /repos/org/proj/compare/4f1c2a9...main": comparePayload("diverged", 1),
      }),
    })

    const result = run(fixture, bin, [
      "close-check", "--issue", "12", "--pr", "42", "--commit", "4f1c2a9",
    ])
    assert.equal(result.status, 0)
    const body = result.json().result
    assert.deepEqual(Object.keys(body).sort(), [
      "checks",
      "containment",
      "defaultBranch",
      "green",
      "issue",
      "pr",
      "reasons",
      "repository",
    ])
    assert.equal(body.issue, 12)
    assert.equal(body.repository, "org/proj")
    assert.equal(body.defaultBranch, "main")
    assert.deepEqual(body.pr, {
      number: 42,
      repository: "org/proj",
      state: "closed",
      merged: true,
      mergedAt: "2026-11-20T10:00:00Z",
      mergeCommit: "9a2b3c4",
      baseRef: "main",
    })
    assert.deepEqual(body.containment, [{ commit: "4f1c2a9", contained: false }])
    assert.deepEqual(body.checks, {
      commit: "9a2b3c4",
      required: "all",
      state: "success",
      green: true,
      truncated: false,
    })
    assert.equal(body.green, true)
    assert.deepEqual(body.reasons, [])
  })

  it("should prove a squash merge from the commit association when the original commit is not contained", () => {
    const fixture = closeCheckFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: closeCheckGh({
        "api:GET /repos/org/proj/commits/4f1c2a9/pulls": ok([
          prFixture({
            number: 43,
            merge_commit_sha: "9a2b3c4",
            head: { sha: "4f1c2a9", ref: "feat/cache", repo: { full_name: "org/proj" } },
          }),
        ]),
        "api:GET /repos/org/proj/compare/4f1c2a9...main": comparePayload("diverged", 1),
      }),
    })

    const result = run(fixture, bin, ["close-check", "--issue", "12", "--commit", "4f1c2a9"])
    assert.equal(result.status, 0)
    const body = result.json().result
    assert.equal(body.pr.number, 43)
    assert.equal(body.pr.merged, true)
    assert.equal(body.pr.baseRef, "main")
    assert.deepEqual(body.containment, [{ commit: "4f1c2a9", contained: false }])
    assert.deepEqual(body.checks, {
      commit: "9a2b3c4",
      required: "all",
      state: "success",
      green: true,
      truncated: false,
    })
    assert.equal(body.green, true)
  })

  it("should prove a direct push whose commit is contained and whose checks are green", () => {
    const fixture = closeCheckFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: closeCheckGh({
        "api:GET /repos/org/proj/commits/4f1c2a9/pulls": ok([]),
        "api:GET /repos/org/proj/compare/4f1c2a9...main": comparePayload("ahead", 0),
      }),
    })

    const result = run(fixture, bin, ["close-check", "--issue", "12", "--commit", "4f1c2a9"])
    assert.equal(result.status, 0)
    const body = result.json().result
    assert.equal(body.pr, null)
    assert.deepEqual(body.containment, [{ commit: "4f1c2a9", contained: true }])
    assert.deepEqual(body.checks, {
      commit: "4f1c2a9",
      required: "all",
      state: "success",
      green: true,
      truncated: false,
    })
    assert.equal(body.green, true)
    assert.deepEqual(body.reasons, [])
  })

  it("should reject a feature-branch commit that is behind the default branch", () => {
    const fixture = closeCheckFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: closeCheckGh({
        "api:GET /repos/org/proj/commits/8d03b77/pulls": ok([]),
        "api:GET /repos/org/proj/compare/8d03b77...main": comparePayload("diverged", 2),
      }),
    })

    const result = run(fixture, bin, [
      "close-check", "--issue", "12", "--commit", "8d03b77", "--branch", "feat/cache",
    ])
    assert.equal(result.status, 0)
    const body = result.json().result
    assert.deepEqual(body.containment, [{ commit: "8d03b77", contained: false }])
    assert.equal(body.green, false)
    assert.ok(body.reasons.length > 0, "a non-green proof must explain why")
  })

  it("should return no pull request and a non-green proof for an unassociated feature commit", () => {
    const fixture = closeCheckFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: closeCheckGh({
        "api:GET /repos/org/proj/commits/c0ffee1/pulls": ok([]),
        "api:GET /repos/org/proj/compare/c0ffee1...main": comparePayload("diverged", 3),
      }),
    })

    const result = run(fixture, bin, [
      "close-check", "--issue", "12", "--commit", "c0ffee1", "--branch", "feat/cache",
    ])
    assert.equal(result.status, 0)
    const body = result.json().result
    assert.equal(body.pr, null)
    assert.equal(body.green, false)
    assert.ok(body.reasons.length > 0, "an unassociated commit must explain why it is not green")
  })

  it("should treat an unknown required-check mode as not green", () => {
    const fixture = closeCheckFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: closeCheckGh({
        "api:GET /repos/org/proj/pulls/42": ok(prFixture()),
        "api:GET /repos/org/proj/rules/branches/main": fail("gh: Not Found (HTTP 404)"),
        "api:GET /repos/org/proj/branches/main/protection": fail("gh: Not Found (HTTP 404)"),
        "api:GET /repos/org/proj/compare/4f1c2a9...main": comparePayload("diverged", 1),
      }),
    })

    const result = run(fixture, bin, [
      "close-check", "--issue", "12", "--pr", "42", "--commit", "4f1c2a9",
    ])
    assert.equal(result.status, 0)
    const body = result.json().result
    assert.equal(body.pr.merged, true)
    assert.equal(body.checks.required, "unknown")
    assert.equal(body.checks.green, false)
    assert.equal(body.green, false)
    assert.ok(body.reasons.length > 0, "an unknown required mode must explain why it is not green")
  })

  it("should treat a none check state as not green", () => {
    const fixture = closeCheckFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: closeCheckGh({
        "api:GET /repos/org/proj/pulls/42": ok(prFixture()),
        "api:GET /repos/org/proj/actions/runs": ok({ total_count: 0, workflow_runs: [] }),
        "api:GET /repos/org/proj/compare/4f1c2a9...main": comparePayload("diverged", 1),
      }),
    })

    const result = run(fixture, bin, [
      "close-check", "--issue", "12", "--pr", "42", "--commit", "4f1c2a9",
    ])
    assert.equal(result.status, 0)
    const body = result.json().result
    assert.equal(body.checks.state, "none")
    assert.equal(body.checks.green, false)
    assert.equal(body.green, false)
    assert.ok(body.reasons.length > 0, "a none check state must explain why it is not green")
  })

  it("should treat an unreadable compare as not contained and warn", () => {
    const fixture = closeCheckFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: closeCheckGh({
        "api:GET /repos/org/proj/commits/4f1c2a9/pulls": ok([]),
        "api:GET /repos/org/proj/compare/4f1c2a9...main": fail("gh: HTTP 403: forbidden"),
      }),
    })

    const result = run(fixture, bin, ["close-check", "--issue", "12", "--commit", "4f1c2a9"])
    assert.equal(result.status, 0)
    const body = result.json()
    assert.deepEqual(body.result.containment, [{ commit: "4f1c2a9", contained: false }])
    assert.equal(body.result.green, false)
    assert.ok(body.warnings.length > 0, "an unreadable compare must warn")
  })
})

describe("closing an already-closed issue", () => {
  it("should keep the stored state reason and report no comment when none was requested", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues/7": ok(
          issueFixture({ number: 7, state: "closed", state_reason: "not_planned" }),
        ),
      }),
    })

    const result = run(fixture, bin, ["issue", "close", "7", "--reason", "completed"])
    assert.equal(result.status, 0)
    const body = result.json().result
    assert.deepEqual(body, {
      issue: { number: 7, state: "closed", stateReason: "not_planned" },
      changed: false,
      comment: null,
    })
    assert.equal(bin.ghLog().some((entry) => entry.key === "issue close"), false)
  })

  it("should report a newly posted comment separately from the unchanged issue state", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues/7": ok(
          issueFixture({ number: 7, state: "closed", state_reason: "not_planned" }),
        ),
        "api:GET /repos/org/proj/issues/7/comments": ok([]),
      }),
    })
    const payload = writePayload(fixture, "close.json", { body: "Closing after merge" })

    const result = run(fixture, bin, ["issue", "close", "7", "--reason", "completed", "--payload", payload])
    assert.equal(result.status, 0)
    const body = result.json().result
    assert.deepEqual(body, {
      issue: { number: 7, state: "closed", stateReason: "not_planned" },
      changed: false,
      comment: { posted: true },
    })
    assert.equal(bin.ghLog().some((entry) => entry.key === "issue close"), false)
    assert.equal(bin.ghLog().filter((entry) => entry.key === "issue comment").length, 1)
  })

  it("should not post a duplicate comment when the operation marker is already present", () => {
    const body = "Closing after merge"
    const marker = operationMarker(7, body)
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues/7": ok(
          issueFixture({ number: 7, state: "closed", state_reason: "not_planned" }),
        ),
        "api:GET /repos/org/proj/issues/7/comments": ok([
          commentFixture({ user: { login: "alice" }, body: `${body}\n\n${marker}` }),
        ]),
      }),
    })
    const payload = writePayload(fixture, "close.json", { body })

    const result = run(fixture, bin, ["issue", "close", "7", "--reason", "completed", "--payload", payload])
    assert.equal(result.status, 0)
    const bodyResult = result.json().result
    assert.deepEqual(bodyResult, {
      issue: { number: 7, state: "closed", stateReason: "not_planned" },
      changed: false,
      comment: { posted: false },
    })
    assert.equal(bin.ghLog().some((entry) => entry.key === "issue comment"), false)
    assert.equal(bin.ghLog().some((entry) => entry.key === "issue close"), false)
  })

  it("should still post when another account carries the close comment marker", () => {
    const body = "Closing after merge"
    const marker = operationMarker(7, body)
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues/7": ok(
          issueFixture({ number: 7, state: "closed", state_reason: "not_planned" }),
        ),
        "api:GET /repos/org/proj/issues/7/comments": ok([
          commentFixture({ user: { login: "bob" }, body: `${body}\n\n${marker}` }),
        ]),
      }),
    })
    const payload = writePayload(fixture, "close.json", { body })
    const result = run(fixture, bin, ["issue", "close", "7", "--reason", "completed", "--payload", payload])
    assert.equal(result.status, 0)
    assert.equal(result.json().result.comment.posted, true)
    assert.equal(bin.ghLog().filter((entry) => entry.key === "issue comment").length, 1)
  })
})
