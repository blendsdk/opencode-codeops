/**
 * Implementation tests for the issue-overview extensions of `scripts/codeops_repo.py`.
 *
 * The specification suite pins the published overview contract. These cases add
 * the defensive edges around it: partial provider objects, malformed optional
 * summaries, and search input that carries no searchable characters. They drive
 * the real adapter through its command line against the shared fake CLI harness.
 *
 * @module codeops_repo_overview.impl.test
 */

import assert from "node:assert/strict"
import { describe, it } from "node:test"

import {
  forkFixture,
  githubGh,
  issueFixture,
  makeBin,
  ok,
  run,
} from "./codeops_repo_fixtures.mjs"

describe("issue overview edges", () => {
  it("should drop malformed optional provider fields instead of failing the list", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues": ok([
          issueFixture({
            number: 1,
            assignees: [null, { login: "" }, { login: "alice" }],
            milestone: { title: "v1" },
            type: { name: "" },
            sub_issues_summary: { total: "2", completed: 1 },
          }),
        ]),
      }),
    })
    const result = run(fixture, bin, ["issue", "list"]).json().result
    assert.equal(result.items.length, 1)
    const item = result.items[0]
    assert.deepEqual(item.assignees, ["alice"])
    assert.equal(item.milestone, null)
    assert.equal(item.type, null)
    assert.equal(item.subIssues, null)
  })

  it("should accept a native type reported as a plain string", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues": ok([
          issueFixture({ number: 2, type: "Bug" }),
        ]),
      }),
    })
    const item = run(fixture, bin, ["issue", "list"]).json().result.items[0]
    assert.equal(item.type, "Bug")
  })

  it("should reject a search that has no searchable characters", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const result = run(fixture, bin, ["issue", "list", "--search", "!!!"])
    assert.equal(result.status, 1)
    assert.equal(result.json().ok, false)
    assert.equal(result.json().error.code, "invalid-input")
  })

  it("should reject a search that collapses to a single character", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const result = run(fixture, bin, ["issue", "list", "--search", "C++"])
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "invalid-input")
  })

  it("should pass an open-ended milestone filter through unchanged", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const result = run(fixture, bin, [
      "issue", "list", "--milestone", "none", "--assignee", "@me",
    ])
    assert.equal(result.status, 0)
    const listing = bin
      .ghLog()
      .find((entry) => String(entry.request).startsWith("api:GET /repos/org/proj/issues?"))
    assert.ok(listing)
    assert.match(String(listing.request), /milestone=none/)
    assert.match(String(listing.request), /assignee=%40me/)
  })
})
