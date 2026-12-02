/**
 * Issue overview specification tests for `scripts/codeops_repo.py`.
 *
 * These cases cover the enriched issue projection returned by `issue list`
 * (assignees, milestone, type, sub-issue summary, and the relation fields),
 * the list filters that map to provider query parameters, local text search
 * across titles and bodies, the trust flags of issues and comments, and the
 * published display caps. The fake CLI harness and cleanup live in
 * `codeops_repo_fixtures.mjs`.
 *
 * This is the specification oracle: a failing case means the adapter is
 * wrong, never the test.
 *
 * @module codeops_repo_overview.spec.test
 */

import assert from "node:assert/strict"
import { describe, it } from "node:test"

import {
  forkFixture,
  makeBin,
  run,
  githubGh,
  issuesQuery,
  issueFixture,
  commentFixture,
} from "./codeops_repo_fixtures.mjs"

/** Find the first issue-listing request recorded by the fake `gh`. */
function listRequest(bin) {
  return bin
    .ghLog()
    .find((entry) => entry.request.startsWith("api:GET /repos/org/proj/issues?"))
}

describe("issue list projection", () => {
  it("should expose assignees, milestone, type, and sub-issue totals next to the existing fields", () => {
    const raw = issueFixture({
      number: 42,
      state: "open",
      state_reason: "reopened",
      title: "Cache TTL is ignored",
      body: "The cache keeps stale values",
      user: { login: "alice" },
      author_association: "MEMBER",
      labels: [{ name: "bug" }, { name: "cache" }],
      html_url: "https://github.com/org/proj/issues/42",
      created_at: "2026-02-01T00:00:00Z",
      updated_at: "2026-02-02T00:00:00Z",
      assignees: [{ login: "alice" }, { login: "bob" }],
      milestone: { number: 3, title: "v1.0", state: "open" },
      type: { name: "Bug" },
      sub_issues_summary: { total: 5, completed: 2, percent_completed: 40 },
    })
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({ "api:GET /repos/org/proj/issues": { json: [raw] } }),
    })

    const items = run(fixture, bin, ["issue", "list"]).json().result.items
    assert.equal(items.length, 1)
    const item = items[0]

    assert.deepEqual(
      {
        assignees: item.assignees,
        milestone: item.milestone,
        type: item.type,
        subIssues: item.subIssues,
        parent: item.parent,
        blockedBy: item.blockedBy,
        blocking: item.blocking,
      },
      {
        assignees: ["alice", "bob"],
        milestone: { number: 3, title: "v1.0" },
        type: "Bug",
        subIssues: { total: 5, completed: 2 },
        parent: null,
        blockedBy: null,
        blocking: null,
      },
    )

    assert.deepEqual(
      {
        number: item.number,
        state: item.state,
        stateReason: item.stateReason,
        title: item.title,
        body: item.body,
        author: item.author,
        authorAssociation: item.authorAssociation,
        external: item.external,
        labels: item.labels,
        url: item.url,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      },
      {
        number: 42,
        state: "open",
        stateReason: "reopened",
        title: "Cache TTL is ignored",
        body: "The cache keeps stale values",
        author: "alice",
        authorAssociation: "MEMBER",
        external: false,
        labels: ["bug", "cache"],
        url: "https://github.com/org/proj/issues/42",
        createdAt: "2026-02-01T00:00:00Z",
        updatedAt: "2026-02-02T00:00:00Z",
      },
    )
  })

  it("should default the new fields for a bare issue", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues": {
          json: [issueFixture({ number: 8, title: "Plain issue", body: "Plain body" })],
        },
      }),
    })

    const item = run(fixture, bin, ["issue", "list"]).json().result.items[0]
    assert.deepEqual(
      {
        assignees: item.assignees,
        milestone: item.milestone,
        type: item.type,
        subIssues: item.subIssues,
        parent: item.parent,
        blockedBy: item.blockedBy,
        blocking: item.blocking,
      },
      {
        assignees: [],
        milestone: null,
        type: null,
        subIssues: null,
        parent: null,
        blockedBy: null,
        blocking: null,
      },
    )
  })

  it("should send assignee, author, and milestone as provider query parameters", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues": {
          json: [
            issueFixture({ number: 7, title: "First", assignees: [{ login: "alice" }] }),
            issueFixture({ number: 8, title: "Second", assignees: [{ login: "alice" }] }),
          ],
        },
      }),
    })

    const result = run(fixture, bin, [
      "issue",
      "list",
      "--assignee",
      "alice",
      "--author",
      "bob",
      "--milestone",
      "3",
    ]).json().result

    assert.deepEqual(result.items.map((item) => item.number), [7, 8])

    const request = listRequest(bin)
    assert.ok(request, "the list must call the issue endpoint")
    assert.match(request.request, /assignee=alice/)
    assert.match(request.request, /creator=bob/)
    assert.match(request.request, /milestone=3/)
  })
})

describe("local issue search", () => {
  it("should match normalized words in titles and bodies without a provider search call", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues": {
          json: [
            issueFixture({ number: 1, title: "Cache  TTL!", body: "Something else" }),
            issueFixture({ number: 2, title: "Unrelated title", body: "the cache ttl is ignored" }),
            issueFixture({ number: 3, title: "Update the CI matrix", body: "Nothing to see" }),
          ],
        },
      }),
    })

    const result = run(fixture, bin, ["issue", "list", "--search", "cache ttl"]).json().result
    assert.deepEqual(result.items.map((item) => item.number), [1, 2])
    assert.equal(result.truncated, false)
    assert.equal(
      bin.ghLog().some((entry) => entry.argv[0] === "search"),
      false,
      "the local filter must not ask the provider to search",
    )
    assert.equal(
      bin.ghLog().some((entry) => entry.argv.some((value) => String(value).includes("search/issues"))),
      false,
      "the local filter must not reach the provider search endpoint",
    )
  })
})

describe("trust flags", () => {
  it("should mark contributor issues as external and keep comment associations", () => {
    const fixture = forkFixture()
    const longBody = "z".repeat(900)
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues": {
          json: [
            issueFixture({ number: 7, author_association: "CONTRIBUTOR" }),
            issueFixture({ number: 8, author_association: "OWNER" }),
          ],
        },
        "api:GET /repos/org/proj/issues/7": {
          json: issueFixture({ number: 7, author_association: "CONTRIBUTOR", body: longBody }),
        },
        "api:GET /repos/org/proj/issues/7/comments": {
          json: [
            commentFixture({ id: 11, author_association: "OWNER", body: "Owner reply" }),
            commentFixture({ id: 12, author_association: "NONE", body: "Stranger reply" }),
          ],
        },
      }),
    })

    const items = run(fixture, bin, ["issue", "list"]).json().result.items
    assert.equal(items.find((item) => item.number === 7).external, true)
    assert.equal(items.find((item) => item.number === 8).external, false)

    const detail = run(fixture, bin, ["issue", "get", "7"]).json().result
    assert.equal(detail.issue.body, longBody)
    assert.equal(detail.comments.length, 2)
    assert.deepEqual(
      detail.comments.map((comment) => ({
        external: comment.external,
        authorAssociation: comment.authorAssociation,
      })),
      [
        { external: true, authorAssociation: "OWNER" },
        { external: true, authorAssociation: "NONE" },
      ],
    )
  })
})

describe("display caps", () => {
  it("should cap the default list at 200 items and 500-character bodies", () => {
    const responses = {}
    for (let page = 1; page <= 5; page += 1) {
      const count = page === 5 ? 50 : 100
      const start = (page - 1) * 100
      responses[issuesQuery(page)] = {
        json: Array.from({ length: count }, (_, index) =>
          issueFixture({ number: start + index + 1, body: "x".repeat(5000) }),
        ),
      }
    }
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh(responses) })

    const result = run(fixture, bin, ["issue", "list"]).json().result
    assert.equal(result.items.length, 200)
    assert.equal(result.truncated, true)
    assert.ok(result.items.every((item) => item.body.length <= 500))
  })

  it("should return every issue under --full when no body needs clipping", () => {
    const responses = {}
    for (let page = 1; page <= 5; page += 1) {
      const count = page === 5 ? 50 : 100
      const start = (page - 1) * 100
      responses[issuesQuery(page)] = {
        json: Array.from({ length: count }, (_, index) =>
          issueFixture({ number: start + index + 1, body: "x".repeat(1200) }),
        ),
      }
    }
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh(responses) })

    const result = run(fixture, bin, ["issue", "list", "--full"]).json().result
    assert.equal(result.items.length, 450)
    assert.equal(result.truncated, false)
    assert.ok(result.items.every((item) => item.body.length <= 2000))
  })

  it("should cap the full list at 1,000 items and 2,000-character bodies", () => {
    const responses = {}
    for (let page = 1; page <= 11; page += 1) {
      const count = page === 11 ? 50 : 100
      const start = (page - 1) * 100
      responses[issuesQuery(page)] = {
        json: Array.from({ length: count }, (_, index) =>
          issueFixture({
            number: start + index + 1,
            body: index === 0 ? "y".repeat(5000) : "y".repeat(120),
          }),
        ),
      }
    }
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh(responses) })

    const result = run(fixture, bin, ["issue", "list", "--full"]).json().result
    assert.equal(result.items.length, 1000)
    assert.equal(result.truncated, true)
    assert.ok(result.items.every((item) => item.body.length <= 2000))
    assert.equal(result.items[0].body.length, 2000)
  })
})
