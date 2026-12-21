/**
 * Specification tests for adapter `pr create`.
 *
 * Covers payload validation and framing bounds, scrubbing, same-repo and fork
 * argv, open-PR reuse, base/head/push checks, capture gates, timeouts, and
 * malformed responses.
 *
 * This is the specification oracle: a failing case means the adapter is
 * wrong, never the test.
 *
 * @module codeops_repo_pr.spec.test
 */

import assert from "node:assert/strict"
import { mkdirSync, readdirSync, symlinkSync, writeFileSync } from "node:fs"
import { join } from "node:path"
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
  validConfig,
  writePayload,
} from "./codeops_repo_fixtures.mjs"

const BASE = "develop"
const BASE_SHA = "b".repeat(40)
const HEAD_SHA = "4f1c2a9b8d03b77c0ffee1abcdef0123456789ab"
const HEAD_BRANCH = "codeops/issue-12"
const PR_URL = "https://github.com/org/proj/pull/42"

function scratchDir(fixture) {
  const dir = join(fixture.repo, "codeops", "tmp", "runtime-test")
  mkdirSync(dir, { recursive: true })
  return dir
}

function prFixture(extra = {}) {
  return forkFixture({ branch: HEAD_BRANCH, ...extra })
}

function makePrBin(fixture, responses = {}, commits = {}) {
  const head = { branch: HEAD_BRANCH, ...commits }
  const body = {
    "api:GET /repos/org/proj/branches/develop": ok({ commit: { sha: BASE_SHA } }),
    [`api:GET /repos/me/fork/branches/${encodeURIComponent(HEAD_BRANCH)}`]: ok({ commit: { sha: HEAD_SHA } }),
    "api:GET /repos/org/proj/pulls": ok([]),
    ...responses,
  }
  if (head.branch && head.sha) body[`api:GET /repos/${head.repo}/branches/${encodeURIComponent(head.branch)}`] = ok({ commit: { sha: head.sha } })
  return makeBin({ gitState: fixture.gitState, ghState: githubGh(body) })
}

function payload(fixture, overrides = {}, name = "pr.json") {
  return writePayload(fixture, name, { title: "Deliver issue #12", body: "Summary", base: BASE, ...overrides })
}

function runPr(fixture, bin, file, env = {}) {
  const scratch = env.CODEOPS_TMPDIR || scratchDir(fixture)
  return run(fixture, bin, ["pr", "create", "--payload", file], { env: { CODEOPS_TMPDIR: scratch, ...env } })
}

function apiCalls(bin) {
  return bin.ghLog().filter((entry) => entry.argv[0] === "api")
}

function workCalls(bin) {
  return bin.ghLog().filter((entry) => !["--version", "auth status"].includes(entry.key))
}

describe("ST-5 payload validation and framing bounds", () => {
  it("should reject every malformed payload before git/API/mutation calls", () => {
    const fixture = prFixture()
    const bin = makePrBin(fixture)
    const invalid = [
      { extra: true },
      { title: 123 },
      { title: "t".repeat(257) },
      { body: "b".repeat(60001) },
      { base: undefined },
      { base: "bad:ref" },
      { draft: "yes" },
    ]
    invalid.forEach((overrides, index) => {
      const value = { title: "T", body: "B", base: BASE, ...overrides }
      if (overrides.base === undefined) delete value.base
      const file = writePayload(fixture, `bad-${index}.json`, value)
      const result = runPr(fixture, bin, file)
      assert.equal(result.status, 1, JSON.stringify(overrides))
      assert.equal(result.json().error.code, "invalid-input")
      assert.equal(workCalls(bin).length, 0, "validation must precede provider calls")
    })
  })

  it("should accept a 60,000-character framed body and reject 60,001 for pr and issue commands", () => {
    const near = "a\"\n".repeat(20000)
    assert.equal(near.length, 60000)
    const fixture = prFixture()
    fixture.gitState.head = HEAD_SHA
    const bin = makePrBin(fixture)
    const file = payload(fixture, { body: near })
    const result = runPr(fixture, bin, file)
    assert.equal(result.status, 0, result.stdout)
    const call = bin.ghLog().find((entry) => entry.key === "pr create")
    assert.equal(call.bodyFile, near)

    const issueFixtureRepo = forkFixture()
    const issueBin = makeBin({
      gitState: issueFixtureRepo.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues/7": ok(issueFixture()),
        "api:GET /repos/org/proj/issues/7/comments": ok([]),
      }),
    })
    const slug = "a\"\n".repeat(20000)
    const commentFile = writePayload(issueFixtureRepo, "comment.json", { body: slug })
    const comment = run(issueFixtureRepo, issueBin, ["issue", "comment", "7", "--payload", commentFile])
    assert.equal(comment.status, 0, comment.stdout)
    assert.ok(issueBin.ghLog().find((entry) => entry.key === "issue comment").bodyFile.startsWith(slug))
    const updateFile = writePayload(issueFixtureRepo, "update.json", { body: slug })
    const update = run(issueFixtureRepo, issueBin, ["issue", "update", "7", "--payload", updateFile])
    assert.equal(update.status, 0, update.stdout)
    const createFile = writePayload(issueFixtureRepo, "create.json", { title: "Framed", body: slug, kind: "bug" })
    const create = run(issueFixtureRepo, issueBin, ["issue", "create", "--payload", createFile])
    assert.equal(create.status, 0, create.stdout)
    const over = writePayload(issueFixtureRepo, "over.json", { body: "b".repeat(60001) })
    assert.equal(run(issueFixtureRepo, issueBin, ["issue", "update", "7", "--payload", over]).status, 1)
  })

  it("should accept a decoded 60,000-astral-character body written with surrogate escapes", () => {
    const fixture = prFixture()
    fixture.gitState.head = HEAD_SHA
    const bin = makePrBin(fixture)
    const raw = `{"title":"Astral","body":"${"\\ud83d\\ude00".repeat(60000)}","base":"develop"}`
    const file = join(fixture.repo, "astral.json")
    writeFileSync(file, raw, "utf8")
    const result = runPr(fixture, bin, file)
    assert.equal(result.status, 0, result.stdout)
    const call = bin.ghLog().find((entry) => entry.key === "pr create")
    assert.equal(call.bodyFile, "😀".repeat(60000))
  })
})

describe("ST-6 same-repository create, scrubbing, and scratch", () => {
  it("should scrub title/body, create in validated scratch, and remove the body file", () => {
    const fixture = makeRepo({
      remotes: { origin: "git@github.com:org/proj.git" },
      config: validConfig(),
      branch: HEAD_BRANCH,
    })
    fixture.gitState.head = HEAD_SHA
    const scratch = scratchDir(fixture)
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/branches/develop": ok({ commit: { sha: BASE_SHA } }),
        [`api:GET /repos/org/proj/branches/${encodeURIComponent(HEAD_BRANCH)}`]: ok({ commit: { sha: HEAD_SHA } }),
        "api:GET /repos/org/proj/pulls": ok([]),
      }),
    })
    const file = payload(fixture, {
      title: "Fix password=secret123",
      body: "Summary\nAuthorization: Bearer abcdefghijklmnopqrstuvwxyz123456",
    })
    const result = runPr(fixture, bin, file, { CODEOPS_TMPDIR: scratch })
    assert.equal(result.status, 0, result.stdout)
    assert.deepEqual(result.json().result, { created: true, number: 42, url: PR_URL })
    const call = bin.ghLog().find((entry) => entry.key === "pr create")
    for (const flag of ["--repo", "--title", "--body-file", "--base"]) assert.ok(call.argv.includes(flag))
    assert.equal(call.argv[call.argv.indexOf("--repo") + 1], "github.com/org/proj")
    assert.equal(call.argv[call.argv.indexOf("--base") + 1], BASE)
    assert.equal(call.argv.includes("--head"), false)
    assert.equal(call.argv.includes("--draft"), false)
    assert.equal(call.argv.includes("-R"), false)
    assert.doesNotMatch(call.argv[call.argv.indexOf("--title") + 1], /secret123/)
    assert.doesNotMatch(call.bodyFile, /secret123|abcdefghijklmnopqrstuvwxyz123456/)
    assert.match(call.bodyFile, /\[REDACTED:/)
    assert.ok(call.argv[call.argv.indexOf("--body-file") + 1].startsWith(scratch))
    assert.deepEqual(readdirSync(scratch), [])
  })

  it("should fail closed on missing or unsafe scratch with no mutation", () => {
    const fixture = prFixture()
    fixture.gitState.head = HEAD_SHA
    const bin = makePrBin(fixture)
    const file = payload(fixture)
    const missing = join(fixture.repo, "codeops", "tmp", "missing")
    const absent = runPr(fixture, bin, file, { CODEOPS_TMPDIR: missing })
    assert.equal(absent.status, 1)
    assert.equal(absent.json().error.code, "invalid-input")
    assert.equal(workCalls(bin).length, 0)

    const tmp = join(fixture.repo, "codeops", "tmp")
    mkdirSync(tmp, { recursive: true })
    const link = join(tmp, "unsafe")
    symlinkSync(fixture.repo, link)
    const unsafe = runPr(fixture, bin, file, { CODEOPS_TMPDIR: link })
    assert.equal(unsafe.status, 1)
    assert.equal(unsafe.json().error.code, "invalid-input")
    assert.equal(workCalls(bin).length, 0)

    const real = join(tmp, "real")
    const child = join(real, "child")
    mkdirSync(child, { recursive: true })
    const alias = join(tmp, "alias")
    symlinkSync(real, alias)
    const ancestor = runPr(fixture, bin, file, { CODEOPS_TMPDIR: join(alias, "child") })
    assert.equal(ancestor.status, 1)
    assert.equal(ancestor.json().error.code, "invalid-input")
    assert.equal(workCalls(bin).length, 0)
  })
})

describe("ST-7 fork heads, draft, validation, and gh failure mapping", () => {
  it("should render user and organization fork heads and pass --draft only when true", () => {
    for (const owner of ["me", "acme-org"]) {
      const fixture = makeRepo({
        remotes: {
          origin: `git@github.com:${owner}/fork.git`,
          upstream: "https://github.com/org/proj.git",
        },
        config: validConfig(),
        branch: HEAD_BRANCH,
      })
      fixture.gitState.head = HEAD_SHA
      const bin = makeBin({
        gitState: fixture.gitState,
        ghState: githubGh({
          "api:GET /repos/org/proj/branches/develop": ok({ commit: { sha: BASE_SHA } }),
          [`api:GET /repos/${owner}/fork/branches/${encodeURIComponent(HEAD_BRANCH)}`]: ok({ commit: { sha: HEAD_SHA } }),
          "api:GET /repos/org/proj/pulls": ok([]),
        }),
      })
      const result = runPr(fixture, bin, payload(fixture, { draft: true }))
      assert.equal(result.status, 0, result.stdout)
      const call = bin.ghLog().find((entry) => entry.key === "pr create")
      assert.equal(call.argv[call.argv.indexOf("--head") + 1], `${owner}:${HEAD_BRANCH}`)
      assert.ok(call.argv.includes("--draft"))
      assert.equal(apiCalls(bin).length, 3, "no extra owner-type metadata read")
    }
  })

  it("should validate the head branch before an owner prefix and map gh failures", () => {
    const bad = prFixture({ branch: "bad:ref" })
    bad.gitState.head = HEAD_SHA
    const badBin = makePrBin(bad)
    const invalid = runPr(bad, badBin, payload(bad))
    assert.equal(invalid.status, 1)
    assert.equal(invalid.json().error.code, "invalid-input")
    assert.equal(workCalls(badBin).length, 0)

    const fixture = prFixture()
    fixture.gitState.head = HEAD_SHA
    const generic = makePrBin(fixture, {
      "pr create": { exit: 1, stderr: "gh: request failed\n" },
    })
    const first = runPr(fixture, generic, payload(fixture))
    assert.equal(first.status, 1)
    assert.equal(first.json().error.code, "cli-error")

    const denied = makePrBin(fixture, {
      "pr create": { exit: 1, stderr: "gh: HTTP 403: forbidden\n" },
    })
    const second = runPr(fixture, denied, payload(fixture))
    assert.equal(second.status, 1)
    assert.equal(second.json().error.code, "permission-denied")
  })
})

describe("ST-8 open pull request reuse and lookup", () => {
  it("should reuse one same-base open PR and query head owner and state", () => {
    const fixture = prFixture()
    fixture.gitState.head = HEAD_SHA
    const bin = makePrBin(fixture, {
      "api:GET /repos/org/proj/pulls": ok([
        { number: 7, base: { ref: BASE }, html_url: "https://github.com/org/proj/pull/7" },
      ]),
    })
    const result = runPr(fixture, bin, payload(fixture))
    assert.equal(result.status, 0, result.stdout)
    assert.deepEqual(result.json().result, {
      created: false, number: 7, url: "https://github.com/org/proj/pull/7",
    })
    assert.equal(bin.ghLog().some((entry) => entry.key === "pr create"), false)
    const listing = apiCalls(bin).find((entry) => entry.request.startsWith("api:GET /repos/org/proj/pulls"))
    assert.deepEqual(listing.request, "api:GET /repos/org/proj/pulls?head=me%3Acodeops%2Fissue-12&state=open")
  })

  it("should reject differing-base, multiple, and malformed pull listings", () => {
    const cases = [
      [ok([{ number: 7, base: { ref: "main" }, html_url: PR_URL }]), "invalid-input"],
      [ok([
        { number: 7, base: { ref: BASE }, html_url: PR_URL },
        { number: 8, base: { ref: BASE }, html_url: PR_URL },
      ]), "invalid-input"],
      [ok({ not: "a list" }), "cli-error"],
    ]
    for (const [response, code] of cases) {
      const fixture = prFixture()
      fixture.gitState.head = HEAD_SHA
      const bin = makePrBin(fixture, { "api:GET /repos/org/proj/pulls": response })
      const result = runPr(fixture, bin, payload(fixture))
      assert.equal(result.status, 1)
      assert.equal(result.json().error.code, code)
    }
  })
})

describe("ST-9 and ST-10 base, head, and push checks", () => {
  it("should reject missing base, head equal to base, and detached HEAD", () => {
    const fixture = prFixture()
    fixture.gitState.head = HEAD_SHA
    const missing = makePrBin(fixture, {
      "api:GET /repos/org/proj/branches/develop": fail("gh: Not Found (HTTP 404)"),
    })
    const missingResult = runPr(fixture, missing, payload(fixture))
    assert.equal(missingResult.status, 1)
    assert.equal(missingResult.json().error.code, "invalid-input")
    assert.equal(apiCalls(missing).filter((entry) => entry.argv[1] === `/repos/org/proj/branches/${BASE}`).length, 1)
    assert.equal(apiCalls(missing).length, 1)

    const same = prFixture({ branch: BASE })
    same.gitState.head = HEAD_SHA
    const sameBin = makePrBin(same)
    assert.equal(runPr(same, sameBin, payload(same)).json().error.code, "invalid-input")
    assert.equal(workCalls(sameBin).length, 0)

    const detached = prFixture({ branch: "HEAD" })
    detached.gitState.head = HEAD_SHA
    const detachedBin = makePrBin(detached)
    assert.equal(runPr(detached, detachedBin, payload(detached)).json().error.code, "invalid-input")
    assert.equal(workCalls(detachedBin).length, 0)
  })

  it("should reject absent, mismatched, failing, and malformed pushed head reads", () => {
    const cases = [
      [fail("gh: Not Found (HTTP 404)"), "invalid-input"],
      [ok({ commit: { sha: "c".repeat(40) } }), "invalid-input"],
      [fail("gh: HTTP 403: forbidden"), "permission-denied"],
      [ok({ commit: {} }), "cli-error"],
    ]
    for (const [response, code] of cases) {
      const fixture = prFixture()
      fixture.gitState.head = HEAD_SHA
      const key = `api:GET /repos/me/fork/branches/${encodeURIComponent(HEAD_BRANCH)}`
      const bin = makePrBin(fixture, { [key]: response })
      const result = runPr(fixture, bin, payload(fixture))
      assert.equal(result.status, 1)
      assert.equal(result.json().error.code, code)
      assert.equal(apiCalls(bin).filter((entry) => entry.request === key).length, 1)
      assert.equal(bin.ghLog().some((entry) => entry.key === "pr create"), false)
    }
  })
})

describe("ST-11 and ST-12 gates, timeout, and malformed URL", () => {
  it("should skip capture, provider, and Azure cases without mutations", () => {
    const disabled = makeRepo({
      remotes: { origin: "git@github.com:org/proj.git" },
      config: validConfig({ repo: { enabled: false } }),
      branch: HEAD_BRANCH,
    })
    disabled.gitState.head = HEAD_SHA
    const disabledBin = makeBin({ gitState: disabled.gitState, ghState: githubGh() })
    const off = runPr(disabled, disabledBin, payload(disabled))
    assert.equal(off.status, 3)
    assert.equal(off.json().error.code, "no-provider")
    assert.match(off.json().warnings.join("\n"), /setup-repo/)
    assert.equal(workCalls(disabledBin).length, 0)

    const gitlab = makeRepo({
      remotes: { origin: "https://gitlab.com/org/proj.git" },
      config: baseConfig(),
      branch: HEAD_BRANCH,
    })
    gitlab.gitState.head = HEAD_SHA
    const gitlabBin = makeBin({ gitState: gitlab.gitState, ghState: githubGh() })
    const none = runPr(gitlab, gitlabBin, payload(gitlab))
    assert.equal(none.status, 3)
    assert.equal(none.json().error.code, "no-provider")
    assert.equal(workCalls(gitlabBin).length, 0)

    const azure = makeRepo({
      remotes: { origin: "https://dev.azure.com/acme/Shop/_git/web" },
      config: baseConfig(),
      branch: HEAD_BRANCH,
    })
    azure.gitState.head = HEAD_SHA
    const azureBin = makeBin({ gitState: azure.gitState, ghState: githubGh() })
    const host = runPr(azure, azureBin, payload(azure))
    assert.equal(host.status, 3)
    assert.equal(host.json().error.code, "unsupported-host")
    assert.equal(workCalls(azureBin).length, 0)
  })

  it("should map a create timeout to timeout-unknown, clean scratch, and reject a bad URL", () => {
    const fixture = prFixture()
    fixture.gitState.head = HEAD_SHA
    const scratch = scratchDir(fixture)
    const slow = makePrBin(fixture, {
      "pr create": { delay: 3, stdout: `${PR_URL}\n` },
    })
    const timeout = run(
      fixture,
      slow,
      ["--test-clock", "pr", "create", "--payload", payload(fixture)],
      { env: { CODEOPS_TMPDIR: scratch, CODEOPS_REPO_TEST_TIMEOUT: "1.0" } },
    )
    assert.equal(timeout.status, 4)
    assert.equal(timeout.json().error.code, "timeout-unknown")

    const badUrl = makePrBin(fixture, { "pr create": { stdout: "no pull request url here\n" } })
    const invalid = runPr(fixture, badUrl, payload(fixture), { CODEOPS_TMPDIR: scratch })
    assert.equal(invalid.status, 1)
    assert.equal(invalid.json().error.code, "cli-error")
    assert.deepEqual(readdirSync(scratch), [])
  })
})
