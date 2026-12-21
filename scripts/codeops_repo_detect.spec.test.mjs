/**
 * Specification tests for the adapter detect/read extensions.
 *
 * Covers authenticated login and issue default-branch reads, additive detect
 * fields, selected-branch push remote resolution, strict detect failures,
 * default best-effort behavior, and allowlist/host pinning.
 *
 * This is the specification oracle: a failing case means the adapter is
 * wrong, never the test.
 *
 * @module codeops_repo_detect.spec.test
 */

import assert from "node:assert/strict"
import { describe, it } from "node:test"

import {
  baseConfig,
  fail,
  forkFixture,
  githubGh,
  makeBin,
  makeRepo,
  metadata,
  ok,
  run,
  validConfig,
} from "./codeops_repo_fixtures.mjs"

const ENVELOPE_KEYS = ["error", "ok", "provider", "result", "warnings"]

describe("ST-1 detect additive fields and branch push resolution", () => {
  it("should report account, issue default branch, selected branch, and push remote", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const result = run(fixture, bin, ["detect"])
    assert.equal(result.status, 0, result.stdout)
    const body = result.json()
    assert.deepEqual(Object.keys(body).sort(), ENVELOPE_KEYS)
    assert.equal(body.ok, true)
    const detected = body.result
    assert.deepEqual(detected.account, { login: "alice" })
    assert.equal(detected.issueDefaultBranch, "main")
    assert.equal(detected.branch, "main")
    assert.equal(detected.pushRemote, "origin")
    assert.equal(detected.pushRepository, "me/fork")
    assert.equal(detected.provider, "github")
    assert.equal(detected.host, "github.com")
    assert.equal(detected.issueRepository, "org/proj")
    assert.equal(detected.issueRemote, "upstream")
    assert.equal(detected.visibility, "private")
    assert.equal(detected.signedIn, true)
    assert.ok(detected.cli && typeof detected.cli.path === "string")
  })

  it("should resolve the selected branch push remote with remote.pushDefault ahead of branch.remote", () => {
    const fixture = forkFixture({
      gitConfig: {
        "branch.codeops/issue-12.remote": "origin",
        "remote.pushDefault": "upstream",
      },
    })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const selected = run(fixture, bin, ["detect", "--branch", "codeops/issue-12"]).json().result
    assert.equal(selected.branch, "codeops/issue-12")
    assert.equal(selected.pushRemote, "upstream")
    assert.equal(selected.pushRepository, "org/proj")

    const current = run(fixture, bin, ["detect"]).json().result
    assert.equal(current.branch, "main")
    assert.equal(current.pushRemote, "upstream")
    assert.equal(current.pushRepository, "org/proj")
  })

  it("should prefer branch.pushRemote, then remote.pushDefault, then branch.remote, then origin", () => {
    const withPushRemote = forkFixture({
      gitConfig: {
        "branch.codeops/issue-12.pushRemote": "origin",
        "remote.pushDefault": "upstream",
        "branch.codeops/issue-12.remote": "upstream",
      },
    })
    const first = makeBin({ gitState: withPushRemote.gitState, ghState: githubGh() })
    assert.equal(
      run(withPushRemote, first, ["detect", "--branch", "codeops/issue-12"]).json().result.pushRemote,
      "origin",
    )

    const withBranchRemote = forkFixture({
      gitConfig: { "branch.codeops/issue-12.remote": "upstream" },
    })
    const second = makeBin({ gitState: withBranchRemote.gitState, ghState: githubGh() })
    const selected = run(withBranchRemote, second, ["detect", "--branch", "codeops/issue-12"]).json().result
    assert.equal(selected.pushRemote, "upstream")
    assert.equal(selected.pushRepository, "org/proj")

    const noBranch = makeRepo({
      remotes: {
        origin: "git@github.com:me/fork.git",
        upstream: "https://github.com/org/proj.git",
      },
      config: validConfig(),
      branch: "HEAD",
      gitConfig: {},
    })
    const third = makeBin({ gitState: noBranch.gitState, ghState: githubGh() })
    const detached = run(noBranch, third, ["detect"]).json().result
    assert.equal(detached.branch, null)
    assert.equal(detached.pushRepository, "me/fork")
  })

  it("should reject an invalid --branch name before any provider read", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const result = run(fixture, bin, ["detect", "--branch", "bad:ref"])
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "invalid-input")
    assert.equal(bin.ghLog().some((entry) => entry.key === "api:GET /repos/org/proj"), false)
  })
})

describe("ST-2 detect --strict failures", () => {
  it("should propagate a mapped /user read failure", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({ "api:GET /user": fail("gh: HTTP 403: forbidden") }),
    })
    const result = run(fixture, bin, ["detect", "--strict"])
    assert.notEqual(result.status, 0)
    const body = result.json()
    assert.equal(body.ok, false)
    assert.equal(body.result, null)
    assert.equal(body.error.code, "permission-denied")
  })

  it("should reject a missing login with an account:-prefixed invalid-input", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({ "api:GET /user": ok({ name: "No Login" }) }),
    })
    const result = run(fixture, bin, ["detect", "--strict"])
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "invalid-input")
    assert.match(result.json().error.message, /^account:/)
  })

  it("should reject missing issue metadata default branch with a default-branch:-prefixed invalid-input", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj": ok({ visibility: "private", permissions: { pull: true } }),
      }),
    })
    const result = run(fixture, bin, ["detect", "--strict"])
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "invalid-input")
    assert.match(result.json().error.message, /^default-branch:/)
  })

  it("should fail closed for missing sign-in, CLI, provider, and Azure", () => {
    const fixture = forkFixture()
    const signedOut = makeBin({
      gitState: fixture.gitState,
      ghState: { version: "2.103.0", signedIn: false, responses: {} },
    })
    const auth = run(fixture, signedOut, ["detect", "--strict"])
    assert.equal(auth.status, 3)
    assert.equal(auth.json().error.code, "not-authenticated")

    const noCli = makeBin({ gitState: fixture.gitState, noGh: true })
    const cli = run(fixture, noCli, ["detect", "--strict"], { noGh: true })
    assert.equal(cli.status, 3)
    assert.equal(cli.json().error.code, "cli-missing")

    const gitlab = makeRepo({
      remotes: { origin: "https://gitlab.com/org/proj.git" },
      config: baseConfig(),
    })
    const gitlabBin = makeBin({ gitState: gitlab.gitState, ghState: githubGh() })
    const provider = run(gitlab, gitlabBin, ["detect", "--strict"])
    assert.equal(provider.status, 3)
    assert.equal(provider.json().error.code, "no-provider")

    const azure = makeRepo({
      remotes: { origin: "https://dev.azure.com/acme/Shop/_git/web" },
      config: baseConfig(),
    })
    const azureBin = makeBin({ gitState: azure.gitState, ghState: githubGh() })
    const host = run(azure, azureBin, ["detect", "--strict"])
    assert.equal(host.status, 3)
    assert.equal(host.json().error.code, "unsupported-host")
  })

  it("should reject a malformed /user response with cli-error", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({ "api:GET /user": ok(["not", "an", "object"]) }),
    })
    const result = run(fixture, bin, ["detect", "--strict"])
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "cli-error")
  })
})

describe("ST-14 default detect stays best-effort", () => {
  it("should exit 0 with warnings and null fields when /user or metadata fails", () => {
    const fixture = forkFixture()
    const userFailure = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({ "api:GET /user": fail("gh: HTTP 403: forbidden") }),
    })
    const userResult = run(fixture, userFailure, ["detect"])
    assert.equal(userResult.status, 0, userResult.stdout)
    const userBody = userResult.json()
    assert.equal(userBody.ok, true)
    assert.equal(userBody.result.account, null)
    assert.equal(userBody.result.issueDefaultBranch, "main")
    assert.ok(userBody.warnings.length > 0)

    const metadataFailure = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj": fail("gh: HTTP 500: server error"),
      }),
    })
    const metadataResult = run(fixture, metadataFailure, ["detect"])
    assert.equal(metadataResult.status, 0, metadataResult.stdout)
    const metadataBody = metadataResult.json()
    assert.equal(metadataBody.result.account.login, "alice")
    assert.equal(metadataBody.result.issueDefaultBranch, null)
    assert.equal(metadataBody.result.visibility, null)
    assert.ok(metadataBody.warnings.length > 0)

    const signedOut = makeBin({
      gitState: fixture.gitState,
      ghState: { version: "2.103.0", signedIn: false, responses: {} },
    })
    const signedOutResult = run(fixture, signedOut, ["detect"])
    assert.equal(signedOutResult.status, 0, signedOutResult.stdout)
    const body = signedOutResult.json()
    assert.deepEqual(Object.keys(body).sort(), ENVELOPE_KEYS)
    assert.equal(body.result.account, null)
    assert.equal(body.result.issueDefaultBranch, null)
    assert.equal(body.result.signedIn, false)
    assert.match(body.warnings.join("\n"), /not-authenticated/)
  })
})

describe("ST-15 allowlist and host pinning", () => {
  it("should allow GET /user and pin every API call to an enterprise host", () => {
    const fixture = makeRepo({
      remotes: { origin: "git@ghe.acme.test:org/proj.git" },
      config: validConfig({ repo: { host: "ghe.acme.test" } }),
    })
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /user": ok({ login: "alice" }),
        "api:GET /repos/org/proj": ok(metadata("private")),
      }),
    })
    const result = run(fixture, bin, ["detect", "--strict"])
    assert.equal(result.status, 0, result.stdout)
    assert.deepEqual(result.json().result.account, { login: "alice" })
    const apiCalls = bin.ghLog().filter((entry) => entry.argv[0] === "api")
    const paths = apiCalls.map((entry) => entry.argv[1])
    assert.ok(paths.includes("/user"))
    assert.ok(paths.includes("/repos/org/proj"))
    for (const call of apiCalls) {
      const index = call.argv.indexOf("--hostname")
      assert.ok(index >= 0, `api call lacks --hostname: ${call.argv.join(" ")}`)
      assert.equal(call.argv[index + 1], "ghe.acme.test")
    }
  })
})
