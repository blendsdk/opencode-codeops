/**
 * Implementation tests for the adapter deliver extensions.
 *
 * These cover internal edges beyond the specification suites: allowlist
 * entries, provider read counts, payload framing limits, scratch cleanup,
 * malformed payloads and responses, scrubbing, cross-repository head rendering,
 * and login-cached comment dedupe.
 *
 * @module codeops_repo_deliver.impl.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdirSync, readdirSync, symlinkSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { describe, it } from "node:test"

import {
  PYTHON,
  ROOT,
  commentFixture,
  forkFixture,
  githubGh,
  issueFixture,
  makeBin,
  makeRepo,
  ok,
  operationMarker,
  run,
  validConfig,
  writePayload,
} from "./codeops_repo_fixtures.mjs"

const HEAD = "4f1c2a9b8d03b77c0ffee1abcdef0123456789ab"
const BASE_SHA = "b".repeat(40)
const HEAD_BRANCH = "codeops/issue-12"

function scratch(fixture) {
  const dir = join(fixture.repo, "codeops", "tmp", "runtime-impl")
  mkdirSync(dir, { recursive: true })
  return dir
}

function prBin(fixture, responses = {}) {
  return makeBin({
    gitState: fixture.gitState,
    ghState: githubGh({
      "api:GET /repos/org/proj/branches/develop": ok({ commit: { sha: BASE_SHA } }),
      [`api:GET /repos/me/fork/branches/${encodeURIComponent(HEAD_BRANCH)}`]: ok({ commit: { sha: HEAD } }),
      "api:GET /repos/org/proj/pulls": ok([]),
      ...responses,
    }),
  })
}

function apiCalls(bin) {
  return bin.ghLog().filter((entry) => entry.argv[0] === "api")
}

function prPayload(fixture, overrides = {}) {
  return writePayload(fixture, "impl-pr.json", {
    title: "Deliver #12",
    body: "Summary",
    base: "develop",
    ...overrides,
  })
}

describe("allowlist and payload input edges", () => {
  it("should allow GET /user and encoded branch paths and reject unlisted methods/paths", () => {
    const script = `
import sys
from pathlib import Path
sys.path.insert(0, ${JSON.stringify(join(ROOT, "scripts"))})
import codeops_repo as r
settings = r.Settings(root=Path.cwd())
ctx = r.Context(settings=settings)
runner = r.Runner(settings, ctx)
for method, path in [
    ("GET", "/user"),
    ("GET", "/repos/org/proj/branches/codeops%2Fissue-12"),
    ("POST", "/user"),
    ("GET", "/orgs/org"),
]:
    try:
        runner._check_allowlist(method, path)
        print("ok")
    except r.RepoError as error:
        print("err:" + error.code)
`
    const result = spawnSync(PYTHON, ["-c", script], { cwd: ROOT, encoding: "utf8" })
    assert.equal(result.status, 0, result.stderr)
    assert.deepEqual(result.stdout.trim().split("\n"), [
      "ok",
      "ok",
      "err:invalid-input",
      "err:invalid-input",
    ])
  })

  it("should keep the repository pin when a title or label equals --repo or -R", () => {
    const fixture = makeRepo({
      remotes: { origin: "git@ghe.acme.test:org/proj.git" },
      config: validConfig({ repo: { host: "ghe.acme.test" } }),
    })
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /user": ok({ login: "alice" }),
        "api:GET /repos/org/proj": ok({ visibility: "private", default_branch: "main" }),
      }),
    })
    const file = writePayload(fixture, "flag-like.json", {
      title: "--repo",
      body: "B",
      kind: "bug",
      labels: ["-R"],
    })
    const result = run(fixture, bin, ["issue", "create", "--payload", file])
    assert.equal(result.status, 0, result.stdout)
    const create = bin.ghLog().find((entry) => entry.key === "issue create")
    assert.equal(create.argv[create.argv.indexOf("--title") + 1], "--repo")
    const labelValues = create.argv.flatMap((item, index) =>
      item === "--label" ? [create.argv[index + 1]] : [],
    )
    assert.ok(labelValues.includes("-R"))
    const pinIndex = create.argv.findIndex(
      (item, index) => item === "-R" && create.argv[index + 1] === "ghe.acme.test/org/proj",
    )
    assert.ok(pinIndex >= 0, "the repository pin must still be added")
  })

  it("should accept a 60,000-astral-character body written with surrogate escapes", () => {
    const fixture = forkFixture({ branch: HEAD_BRANCH })
    fixture.gitState.head = HEAD
    const bin = prBin(fixture)
    const dir = scratch(fixture)
    const raw = `{"title":"Astral","body":"${"\\ud83d\\ude00".repeat(60000)}","base":"develop"}`
    const file = join(fixture.repo, "astral.json")
    writeFileSync(file, raw, "utf8")
    const result = run(fixture, bin, ["pr", "create", "--payload", file], {
      env: { CODEOPS_TMPDIR: dir },
    })
    assert.equal(result.status, 0, result.stdout)
    const call = bin.ghLog().find((entry) => entry.key === "pr create")
    assert.equal(call.bodyFile, "😀".repeat(60000))
  })

  it("should reject malformed JSON, non-object payloads, and oversized raw payloads", () => {
    const fixture = forkFixture({ branch: HEAD_BRANCH })
    fixture.gitState.head = HEAD
    const bin = prBin(fixture)
    const dir = scratch(fixture)
    const badJson = join(fixture.repo, "bad.json")
    writeFileSync(badJson, "{not json", "utf8")
    const arrayPayload = writePayload(fixture, "array.json", [1, 2])
    const huge = join(fixture.repo, "huge.json")
    writeFileSync(huge, JSON.stringify({ title: "T", body: "b".repeat(200000), base: "develop" }), "utf8")
    for (const file of [badJson, arrayPayload, huge]) {
      const result = run(fixture, bin, ["pr", "create", "--payload", file], {
        env: { CODEOPS_TMPDIR: dir },
      })
      assert.equal(result.status, 1)
      assert.equal(result.json().error.code, "invalid-input")
    }
    assert.equal(apiCalls(bin).length, 0)
  })
})

describe("provider read counts and cleanup", () => {
  it("should read detect metadata and user once each", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const result = run(fixture, bin, ["detect"])
    assert.equal(result.status, 0)
    const paths = apiCalls(bin).map((entry) => entry.argv[1])
    assert.equal(paths.filter((path) => path === "/user").length, 1)
    assert.equal(paths.filter((path) => path === "/repos/org/proj").length, 1)

    const signedOut = forkFixture()
    const signedOutBin = makeBin({
      gitState: signedOut.gitState,
      ghState: { version: "2.103.0", signedIn: false, responses: {} },
    })
    const signedOutResult = run(signedOut, signedOutBin, ["detect"])
    assert.equal(signedOutResult.status, 0, signedOutResult.stdout)
    assert.match(signedOutResult.json().warnings.join("\n"), /not-authenticated/)
  })

  it("should perform exactly one base, push, and PR-list read and clean the body file", () => {
    const fixture = forkFixture({ branch: HEAD_BRANCH })
    fixture.gitState.head = HEAD
    const dir = scratch(fixture)
    const bin = prBin(fixture)
    const result = run(fixture, bin, ["pr", "create", "--payload", prPayload(fixture)], {
      env: { CODEOPS_TMPDIR: dir },
    })
    assert.equal(result.status, 0, result.stdout)
    const paths = apiCalls(bin).map((entry) => entry.argv[1])
    assert.equal(paths.filter((path) => path === "/repos/org/proj/branches/develop").length, 1)
    assert.equal(paths.filter((path) => path.endsWith(encodeURIComponent(HEAD_BRANCH))).length, 1)
    assert.equal(paths.filter((path) => path.startsWith("/repos/org/proj/pulls")).length, 1)
    assert.deepEqual(readdirSync(dir), [])
  })

  it("should keep the login read once per comment command and ignore forged markers", () => {
    const fixture = forkFixture()
    const body = "Check once"
    const marker = operationMarker(7, body)
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues/7": ok(issueFixture({ number: 7 })),
        "api:GET /repos/org/proj/issues/7/comments": ok([
          commentFixture({ user: { login: "bob" }, body: `${body}\n\n${marker}` }),
        ]),
      }),
    })
    const payload = writePayload(fixture, "impl-comment.json", { body })
    const result = run(fixture, bin, ["issue", "comment", "7", "--payload", payload])
    assert.equal(result.status, 0, result.stdout)
    assert.equal(result.json().result.changed, true)
    assert.equal(apiCalls(bin).filter((entry) => entry.argv[1] === "/user").length, 1)
  })
})

describe("malformed responses, scrubbing, and head rendering", () => {
  it("should map malformed branch and pull responses and scrub title/body output", () => {
    const fixture = forkFixture({ branch: HEAD_BRANCH })
    fixture.gitState.head = HEAD
    const dir = scratch(fixture)

    const malformedBranch = prBin(fixture, {
      "api:GET /repos/org/proj/branches/develop": ok({ commit: { sha: "short" } }),
    })
    const branchResult = run(fixture, malformedBranch, ["pr", "create", "--payload", prPayload(fixture)], {
      env: { CODEOPS_TMPDIR: dir },
    })
    assert.equal(branchResult.status, 1)
    assert.equal(branchResult.json().error.code, "cli-error")

    const scrubFixture = forkFixture({ branch: HEAD_BRANCH })
    scrubFixture.gitState.head = HEAD
    const scrubDir = scratch(scrubFixture)
    const scrubBin = prBin(scrubFixture)
    const file = prPayload(scrubFixture, {
      title: "Contact alice@example.com token=secret123",
      body: "Paths /home/alice/repo and ghp_ABCDEFGHIJKLMNOPQRSTUVWX1234",
    })
    const scrubbed = run(scrubFixture, scrubBin, ["pr", "create", "--payload", file], {
      env: { CODEOPS_TMPDIR: scrubDir },
    })
    assert.equal(scrubbed.status, 0, scrubbed.stdout)
    const call = scrubBin.ghLog().find((entry) => entry.key === "pr create")
    assert.equal(call.argv[call.argv.indexOf("--head") + 1], "me:codeops/issue-12")
    assert.doesNotMatch(call.bodyFile, /alice@example\.com|secret123|ghp_ABCDEFGHIJKLMNOPQRSTUVWX1234/)
  })

  it("should pass a generic fork owner head without local rejection and keep the issue repo target", () => {
    const fixture = forkFixture({ branch: HEAD_BRANCH })
    fixture.gitState.head = HEAD
    const bin = prBin(fixture)
    const dir = scratch(fixture)
    const result = run(fixture, bin, ["pr", "create", "--payload", prPayload(fixture)], {
      env: { CODEOPS_TMPDIR: dir },
    })
    assert.equal(result.status, 0, result.stdout)
    const call = bin.ghLog().find((entry) => entry.key === "pr create")
    assert.equal(call.argv[call.argv.indexOf("--repo") + 1], "github.com/org/proj")
    assert.equal(call.argv[call.argv.indexOf("--head") + 1], "me:codeops/issue-12")
    assert.equal(call.argv.includes("-R"), false)
  })

  it("should fail closed before mutation on missing scratch", () => {
    const fixture = forkFixture({ branch: HEAD_BRANCH })
    fixture.gitState.head = HEAD
    const bin = prBin(fixture)
    const missing = join(fixture.repo, "codeops", "tmp", "absent")
    const result = run(fixture, bin, ["pr", "create", "--payload", prPayload(fixture)], {
      env: { CODEOPS_TMPDIR: missing },
    })
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "invalid-input")
    assert.equal(bin.ghLog().some((entry) => entry.key === "pr create"), false)

    const tmp = join(fixture.repo, "codeops", "tmp")
    const real = join(tmp, "real")
    const child = join(real, "child")
    mkdirSync(child, { recursive: true })
    const alias = join(tmp, "alias")
    symlinkSync(real, alias)
    const ancestor = run(fixture, bin, ["pr", "create", "--payload", prPayload(fixture)], {
      env: { CODEOPS_TMPDIR: join(alias, "child") },
    })
    assert.equal(ancestor.status, 1)
    assert.equal(ancestor.json().error.code, "invalid-input")
    assert.equal(bin.ghLog().some((entry) => entry.key === "pr create"), false)
  })
})
