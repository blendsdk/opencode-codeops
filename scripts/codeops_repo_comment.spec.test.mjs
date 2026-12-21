/**
 * Specification tests for own-account comment deduplication.
 *
 * Covers same-author suppression, case-insensitive logins, forged markers by
 * another author, close-comment behavior, login failures, and framed comment
 * payload bounds.
 *
 * This is the specification oracle: a failing case means the adapter is
 * wrong, never the test.
 *
 * @module codeops_repo_comment.spec.test
 */

import assert from "node:assert/strict"
import { describe, it } from "node:test"

import {
  commentFixture,
  fail,
  forkFixture,
  githubGh,
  issueFixture,
  makeBin,
  ok,
  operationMarker,
  run,
  writePayload,
} from "./codeops_repo_fixtures.mjs"

function commentGh(responses = {}) {
  return githubGh({
    "api:GET /repos/org/proj/issues/7": ok(issueFixture({ number: 7 })),
    "api:GET /repos/org/proj/issues/7/comments": ok([]),
    ...responses,
  })
}

function commentCalls(bin) {
  return bin.ghLog().filter((entry) => entry.key === "issue comment")
}

describe("ST-13 own-account comment dedupe", () => {
  it("should suppress an exact body or marker posted by the running account case-insensitively", () => {
    const fixture = forkFixture()
    const body = "Retry me"
    const marker = operationMarker(7, body)
    for (const comment of [
      commentFixture({ user: { login: "alice" }, body: `${body}\n\n${marker}` }),
      commentFixture({ user: { login: "ALICE" }, body }),
    ]) {
      const bin = makeBin({
        gitState: fixture.gitState,
        ghState: commentGh({
          "api:GET /repos/org/proj/issues/7/comments": ok([comment]),
        }),
      })
      const payload = writePayload(fixture, "comment.json", { body })
      const result = run(fixture, bin, ["issue", "comment", "7", "--payload", payload])
      assert.equal(result.status, 0, result.stdout)
      assert.equal(result.json().result.changed, false)
      assert.equal(commentCalls(bin).length, 0)
    }
  })

  it("should post when another author carries the matching marker or exact body", () => {
    const fixture = forkFixture()
    const body = "Retry me"
    const marker = operationMarker(7, body)
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: commentGh({
        "api:GET /repos/org/proj/issues/7/comments": ok([
          commentFixture({ user: { login: "bob" }, body: `${body}\n\n${marker}` }),
        ]),
      }),
    })
    const payload = writePayload(fixture, "comment.json", { body })
    const result = run(fixture, bin, ["issue", "comment", "7", "--payload", payload])
    assert.equal(result.status, 0, result.stdout)
    assert.equal(result.json().result.changed, true)
    assert.equal(commentCalls(bin).length, 1)
    assert.match(commentCalls(bin)[0].bodyFile, /Retry me/)
  })

  it("should apply own-account dedupe to issue close comments", () => {
    const fixture = forkFixture()
    const body = "Closing after merge"
    const marker = operationMarker(7, body)
    const closed = issueFixture({ number: 7, state: "closed", state_reason: "completed" })
    const payload = writePayload(fixture, "close.json", { body })

    const ownBin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues/7": ok(closed),
        "api:GET /repos/org/proj/issues/7/comments": ok([
          commentFixture({ user: { login: "alice" }, body: `${body}\n\n${marker}` }),
        ]),
      }),
    })
    const own = run(fixture, ownBin, [
      "issue", "close", "7", "--reason", "completed", "--payload", payload,
    ])
    assert.equal(own.status, 0, own.stdout)
    assert.equal(own.json().result.comment.posted, false)
    assert.equal(commentCalls(ownBin).length, 0)

    const forgedBin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues/7": ok(closed),
        "api:GET /repos/org/proj/issues/7/comments": ok([
          commentFixture({ user: { login: "bob" }, body: `${body}\n\n${marker}` }),
        ]),
      }),
    })
    const forged = run(fixture, forgedBin, [
      "issue", "close", "7", "--reason", "completed", "--payload", payload,
    ])
    assert.equal(forged.status, 0, forged.stdout)
    assert.equal(forged.json().result.comment.posted, true)
    assert.equal(commentCalls(forgedBin).length, 1)
  })

  it("should fail closed without posting when the login cannot be read", () => {
    const fixture = forkFixture()
    const payload = writePayload(fixture, "comment.json", { body: "Retry me" })
    const deniedBin = makeBin({
      gitState: fixture.gitState,
      ghState: commentGh({
        "api:GET /user": fail("gh: HTTP 403: forbidden"),
        "api:GET /repos/org/proj/issues/7/comments": ok([]),
      }),
    })
    const denied = run(fixture, deniedBin, ["issue", "comment", "7", "--payload", payload])
    assert.equal(denied.status, 1)
    assert.equal(denied.json().error.code, "permission-denied")
    assert.equal(commentCalls(deniedBin).length, 0)

    const emptyBin = makeBin({
      gitState: fixture.gitState,
      ghState: commentGh({
        "api:GET /user": ok({ login: "" }),
        "api:GET /repos/org/proj/issues/7/comments": ok([]),
      }),
    })
    const empty = run(fixture, emptyBin, ["issue", "comment", "7", "--payload", payload])
    assert.equal(empty.status, 1)
    assert.equal(empty.json().error.code, "invalid-input")
    assert.match(empty.json().error.message, /^account:/)
    assert.equal(commentCalls(emptyBin).length, 0)
  })

  it("should accept a framed near-limit comment payload when decoded within bounds", () => {
    const fixture = forkFixture()
    const body = "a\"\n".repeat(20000)
    assert.equal(body.length, 60000)
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: commentGh(),
    })
    const payload = writePayload(fixture, "large-comment.json", { body })
    const result = run(fixture, bin, ["issue", "comment", "7", "--payload", payload])
    assert.equal(result.status, 0, result.stdout)
    assert.equal(result.json().result.changed, true)
    assert.ok(commentCalls(bin)[0].bodyFile.startsWith(body))
  })
})
