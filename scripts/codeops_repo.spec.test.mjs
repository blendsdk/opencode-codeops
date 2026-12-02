/**
 * Core specification tests for `scripts/codeops_repo.py`.
 *
 * These cases cover the adapter envelope, provider and repository detection,
 * configuration, CLI presence, payload transport, doctor, rate limits,
 * scrubbing, and the README contract. The fake CLI harness and cleanup live in
 * `codeops_repo_fixtures.mjs`.
 *
 * This is the specification oracle: a failing case means the adapter is
 * wrong, never the test.
 *
 * @module codeops_repo.spec.test
 */

import assert from "node:assert/strict"
import { readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { describe, it } from "node:test"

import {
  ROOT,
  tempDir,
  makeRepo,
  makeBin,
  run,
  validConfig,
  baseConfig,
  metadata,
  ok,
  fail,
  githubGh,
  forkFixture,
  assertNoSecret,
  writePayload,
  fingerprint,
  issueFixture,
} from "./codeops_repo_fixtures.mjs"

describe("envelope, exit codes, and usage", () => {
  it("should print exactly the five envelope keys on success and on error", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const okResult = run(fixture, bin, ["detect"])
    assert.equal(okResult.status, 0)
    const success = okResult.json()
    assert.deepEqual(Object.keys(success).sort(), ["error", "ok", "provider", "result", "warnings"])
    assert.equal(success.ok, true)
    assert.equal(success.error, null)

    const failed = run(fixture, bin, ["issue", "get", "999"])
    assert.equal(failed.status, 1)
    const error = failed.json()
    assert.deepEqual(Object.keys(error).sort(), ["error", "ok", "provider", "result", "warnings"])
    assert.equal(error.ok, false)
    assert.equal(error.error.code, "not-found")
    assert.equal(typeof error.error.message, "string")
  })

  it("should reject a usage error with exit 2, argparse stderr, and no JSON", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const result = run(fixture, bin, ["issue", "get"])
    assert.equal(result.status, 2)
    assert.equal(result.stdout, "")
    assert.match(result.stderr, /usage:/)
  })

  it("should reject a command outside a git repository as invalid input", () => {
    const outside = tempDir("codeops-repo-outside-")
    const fixture = { repo: outside, gitState: { outside: true } }
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const result = run(fixture, bin, ["detect"], { cwd: outside })
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "invalid-input")
  })
})

describe("provider and repository detection", () => {
  it("should resolve the issue repository from upstream and the push repository from origin", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const detected = run(fixture, bin, ["detect"]).json()
    assert.equal(detected.provider, "github")
    assert.equal(detected.result.host, "github.com")
    assert.equal(detected.result.issueRepository, "org/proj")
    assert.equal(detected.result.pushRepository, "me/fork")
    assert.equal(detected.result.signedIn, true)

    const ref = run(fixture, bin, ["issue", "ref", "12"]).json()
    assert.equal(ref.result.ref, "org/proj#12")
  })

  it("should return a bare reference when the issue and push repositories are the same", () => {
    const fixture = makeRepo({
      remotes: { origin: "git@github.com:org/proj.git" },
      config: validConfig(),
    })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const ref = run(fixture, bin, ["issue", "ref", "12"]).json()
    assert.equal(ref.result.ref, "#12")
  })

  it("should report Azure diagnostics but skip provider-requiring commands", () => {
    const fixture = makeRepo({
      remotes: { origin: "https://dev.azure.com/acme/Shop/_git/web" },
      config: baseConfig(),
    })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const detected = run(fixture, bin, ["detect"])
    assert.equal(detected.status, 0)
    assert.equal(detected.json().provider, "azure")
    assert.match(detected.json().warnings.join("\n"), /4\.1\.0/)

    const command = run(fixture, bin, ["issue", "get", "1"])
    assert.equal(command.status, 3)
    assert.equal(command.json().error.code, "unsupported-host")
    assert.match(command.json().warnings.join("\n"), /4\.1\.0/)

    const doctor = run(fixture, bin, ["doctor"])
    assert.equal(doctor.status, 0)
    assert.equal(doctor.json().ok, true)
    assert.match(doctor.json().warnings.join("\n"), /4\.1\.0/)
  })

  it("should report an unknown host as no provider without failing diagnostics", () => {
    const fixture = makeRepo({
      remotes: { origin: "https://gitlab.com/org/proj.git" },
      config: baseConfig(),
    })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const detected = run(fixture, bin, ["detect"])
    assert.equal(detected.status, 0)
    assert.equal(detected.json().provider, null)
    assert.equal(detected.json().result.issueRepository, "org/proj")

    const command = run(fixture, bin, ["issue", "get", "1"])
    assert.equal(command.status, 3)
    assert.equal(command.json().error.code, "no-provider")
  })

  it("should keep a configured enterprise host pinned on every API call", () => {
    const fixture = makeRepo({
      remotes: { origin: "git@ghe.acme.test:org/proj.git" },
      config: validConfig({ repo: { host: "ghe.acme.test" } }),
    })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const detected = run(fixture, bin, ["detect"]).json()
    assert.equal(detected.provider, "github")
    assert.equal(detected.result.host, "ghe.acme.test")
    assert.equal(detected.result.issueRepository, "org/proj")

    const apiCalls = bin.ghLog().filter((entry) => entry.argv[0] === "api")
    assert.ok(apiCalls.length > 0)
    for (const call of apiCalls) {
      const index = call.argv.indexOf("--hostname")
      assert.ok(index >= 0, "api call lacks --hostname")
      assert.equal(call.argv[index + 1], "ghe.acme.test")
    }
  })

  it("should reject an enterprise host that disagrees with the remote", () => {
    const fixture = makeRepo({
      remotes: { origin: "git@ghe1.acme.test:org/proj.git" },
      config: validConfig({ repo: { host: "ghe2.acme.test" } }),
    })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const result = run(fixture, bin, ["issue", "get", "1"])
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "invalid-input")
  })

  it("should use remote.pushDefault in a detached HEAD", () => {
    const fixture = makeRepo({
      remotes: {
        origin: "git@github.com:me/fork.git",
        upstream: "https://github.com/org/proj.git",
      },
      branch: "HEAD",
      config: validConfig(),
      gitConfig: { "remote.pushDefault": "upstream" },
    })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const detected = run(fixture, bin, ["detect"]).json()
    assert.equal(detected.result.pushRepository, "org/proj")
  })

  it("should reject a remote whose path contains dot segments", () => {
    const fixture = makeRepo({
      remotes: { origin: "https://github.com/../../foo.git" },
      config: validConfig(),
    })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const result = run(fixture, bin, ["issue", "get", "1"])
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "invalid-input")
    assert.equal(
      bin.ghLog().some((entry) => entry.argv.some((item) => item.includes(".."))),
      false,
    )
  })

  it("should reject a provider mismatch", () => {
    const mismatch = makeRepo({
      remotes: { origin: "https://dev.azure.com/acme/Shop/_git/web" },
      config: validConfig({ repo: { host: "github.com" } }),
    })
    const mismatchBin = makeBin({ gitState: mismatch.gitState, ghState: githubGh() })
    const mismatchResult = run(mismatch, mismatchBin, ["issue", "get", "1"])
    assert.equal(mismatchResult.status, 1)
    assert.equal(mismatchResult.json().error.code, "invalid-input")
  })

  it("ST-23 — should warn and fall back when the configured remote is missing", () => {
    const fixture = makeRepo({
      remotes: { origin: "git@github.com:org/proj.git" },
      config: validConfig({ repo: { remote: "nope" } }),
    })
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues/1": ok(issueFixture({ number: 1 })),
        "api:GET /repos/org/proj/issues/1/comments": ok([]),
      }),
    })
    const result = run(fixture, bin, ["issue", "get", "1"])
    assert.equal(result.status, 0, result.stdout)
    assert.match(result.json().warnings.join("\n"), /nope/)
  })

  it("should take the push repository from the branch push remote", () => {
    const fixture = makeRepo({
      remotes: {
        origin: "git@github.com:me/fork.git",
        upstream: "https://github.com/org/proj.git",
      },
      config: validConfig(),
      gitConfig: { "branch.main.pushRemote": "upstream" },
    })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const detected = run(fixture, bin, ["detect"]).json()
    assert.equal(detected.result.issueRepository, "org/proj")
    assert.equal(detected.result.pushRepository, "org/proj")
  })

  it("should read visibility from the issue repository", () => {
    const cases = [
      ["public", "https://github.com/org/pub.git", "org/pub"],
      ["private", "https://github.com/org/priv.git", "org/priv"],
      ["internal", "https://github.com/org/int.git", "org/int"],
    ]
    for (const [visibility, origin, name] of cases) {
      const fixture = makeRepo({ remotes: { origin }, config: validConfig() })
      const bin = makeBin({
        gitState: fixture.gitState,
        ghState: {
          version: "2.103.0",
          signedIn: true,
          responses: {
            [`api:GET /repos/${name}`]: ok(metadata(visibility)),
          },
        },
      })
      const detected = run(fixture, bin, ["detect"]).json()
      assert.equal(detected.result.visibility, visibility)
    }
  })
})

describe("repository config and read-only discovery flags", () => {
  it("ST-18 — doctor reports the repo section state", () => {
    const absent = baseConfig()
    const cases = [
      ["pass", /valid/, validConfig()],
      ["pass", /integration disabled/, validConfig({ repo: { enabled: false } })],
      ["warn", /setup-repo/, absent],
      ["fail", /\/repo\/labels\/bug/, validConfig({ repo: { labels: { bug: "" } } })],
    ]
    for (const [status, detail, config] of cases) {
      const fixture = makeRepo({ remotes: { origin: "git@github.com:org/proj.git" }, config })
      const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
      const body = run(fixture, bin, ["doctor"]).json()
      const row = body.result.checks.find((check) => check.name === "repo-config")
      assert.equal(row.status, status, JSON.stringify(config))
      assert.match(row.detail, detail)
    }
  })

  it("ST-19 — doctor reports read and label-write permissions separately", () => {
    const cases = [
      [{ pull: true }, "pass", "warn"],
      [{ pull: true, triage: true }, "pass", "pass"],
      [{ pull: true, push: true }, "pass", "pass"],
      [{ pull: true, maintain: true }, "pass", "pass"],
      [{ pull: true, admin: true }, "pass", "pass"],
    ]
    for (const [permissions, readStatus, writeStatus] of cases) {
      const fixture = makeRepo({ remotes: { origin: "git@github.com:org/proj.git" }, config: validConfig() })
      const bin = makeBin({
        gitState: fixture.gitState,
        ghState: githubGh({ "api:GET /repos/org/proj": ok(metadata("private", permissions)) }),
      })
      const body = run(fixture, bin, ["doctor"]).json()
      const read = body.result.checks.find((check) => check.name === "issue-permission")
      const write = body.result.checks.find((check) => check.name === "label-write")
      assert.equal(read.status, readStatus, JSON.stringify(permissions))
      assert.equal(write.status, writeStatus, JSON.stringify(permissions))
    }
  })

  it("ST-19 — label create is not gated by the capture setting", () => {
    for (const config of [
      validConfig({ repo: { enabled: false } }),
      { schema: 1, mode: "strict", artifacts: { layout: "flat", root: "." } },
    ]) {
      const fixture = makeRepo({ remotes: { origin: "git@github.com:org/proj.git" }, config })
      const bin = makeBin({
        gitState: fixture.gitState,
        ghState: githubGh({
          "api:GET /repos/org/proj/labels": ok([]),
          "api:POST /repos/org/proj/labels": ok({ name: "bug", color: "d73a4a", description: "x" }),
        }),
      })
      const payload = writePayload(fixture, "label.json", { description: "Something is not working" })
      const result = run(fixture, bin, ["label", "create", "--name", "bug", "--color", "d73a4a", "--payload", payload])
      assert.equal(result.status, 0, result.stdout)
      assert.equal(result.json().result.created, true)
    }
  })

  it("ST-20 — detect accepts --host and --remote and returns structured remotes", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const detected = run(fixture, bin, ["detect", "--host", "ghe.example.com", "--remote", "origin"]).json()
    assert.equal(detected.provider, "github")
    assert.equal(detected.result.host, "ghe.example.com")
    assert.equal(detected.result.issueRepository, "me/fork")
    assert.equal(detected.result.issueRemote, "origin")
    assert.deepEqual(detected.result.remotes, [
      { name: "origin", host: "github.com", repository: "me/fork" },
      { name: "upstream", host: "github.com", repository: "org/proj" },
    ])
    assert.doesNotMatch(JSON.stringify(detected.result.remotes), /https?:|git@/)
  })

  it("ST-20 — detect --host works before a config exists", () => {
    const fixture = makeRepo({
      remotes: { origin: "git@ghe.example.com:org/proj.git" },
      config: null,
    })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const detected = run(fixture, bin, ["detect", "--host", "ghe.example.com"]).json()
    assert.equal(detected.provider, "github")
    assert.equal(detected.result.host, "ghe.example.com")
    assert.equal(detected.result.issueRepository, "org/proj")
    assert.match(detected.warnings.join("\n"), /config-missing/)
  })

  it("ST-20 — normalizes www.github.com and exposes two disagreeing remotes", () => {
    const fixture = makeRepo({
      remotes: {
        origin: "git@github.com:me/fork.git",
        upstream: "https://www.github.com/org/proj.git",
      },
      config: validConfig(),
    })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const detected = run(fixture, bin, ["detect"]).json()
    assert.equal(detected.result.host, "github.com")
    assert.equal(detected.result.issueRemote, "upstream")
    assert.deepEqual(
      detected.result.remotes.map((remote) => remote.repository),
      ["me/fork", "org/proj"],
    )
  })

  it("ST-21 — GitLab and Azure stay non-writable", () => {
    const gitlab = makeRepo({ remotes: { origin: "https://gitlab.com/org/proj.git" }, config: baseConfig() })
    const gitlabBin = makeBin({ gitState: gitlab.gitState, ghState: githubGh() })
    const gitlabDetect = run(gitlab, gitlabBin, ["detect"]).json()
    assert.equal(gitlabDetect.provider, null)
    assert.match(gitlabDetect.warnings.join("\n"), /no-provider/)
    const gitlabList = run(gitlab, gitlabBin, ["label", "list"])
    assert.equal(gitlabList.status, 3)
    assert.equal(gitlabList.json().error.code, "no-provider")

    const azure = makeRepo({
      remotes: { origin: "https://dev.azure.com/acme/Shop/_git/web" },
      config: baseConfig(),
    })
    const azureBin = makeBin({ gitState: azure.gitState, ghState: githubGh() })
    const azureDetect = run(azure, azureBin, ["detect"]).json()
    assert.equal(azureDetect.provider, "azure")
    assert.match(azureDetect.warnings.join("\n"), /4\.1\.0/)
    const azureList = run(azure, azureBin, ["label", "list"])
    assert.equal(azureList.status, 3)
    assert.equal(azureList.json().error.code, "unsupported-host")
    assert.match(azureList.json().warnings.join("\n"), /4\.1\.0/)
  })

  it("ST-22 — label list can ignore a malformed repo section but not another error", () => {
    const malformed = { ...validConfig(), repo: { enabled: true } }
    const fixture = makeRepo({ remotes: { origin: "git@github.com:org/proj.git" }, config: malformed })
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/labels": ok([{ name: "bug", color: "d73a4a", description: "" }]),
      }),
    })
    const strict = run(fixture, bin, ["label", "list"])
    assert.equal(strict.status, 1)
    assert.equal(strict.json().error.code, "invalid-input")

    const ignored = run(fixture, bin, ["label", "list", "--ignore-repo-config"])
    assert.equal(ignored.status, 0, ignored.stdout)
    assert.equal(ignored.json().result.items[0].name, "bug")

    const invalidMode = makeRepo({
      remotes: { origin: "git@github.com:org/proj.git" },
      config: { ...malformed, mode: "loose" },
    })
    const invalidBin = makeBin({ gitState: invalidMode.gitState, ghState: githubGh() })
    const stopped = run(invalidMode, invalidBin, ["label", "list", "--ignore-repo-config"])
    assert.equal(stopped.status, 1)
    assert.match(stopped.json().error.message, /mode/)

    const contradiction = makeRepo({
      remotes: { origin: "git@github.com:org/proj.git" },
      config: validConfig({ repo: { host: "ghe2.acme.test" } }),
    })
    const contradictionBin = makeBin({
      gitState: contradiction.gitState,
      ghState: githubGh({ "api:GET /repos/org/proj/labels": ok([]) }),
    })
    const blocked = run(contradiction, contradictionBin, ["label", "list"])
    assert.equal(blocked.status, 1)
    assert.equal(blocked.json().error.code, "invalid-input")
    const ignoredContradiction = run(contradiction, contradictionBin, ["label", "list", "--ignore-repo-config"])
    assert.equal(ignoredContradiction.status, 0, ignoredContradiction.stdout)
  })

  it("ST-24 — detect never returns a remote URL or a credential", () => {
    const fixture = makeRepo({
      remotes: { origin: "https://user:token@github.com/org/proj.git" },
      config: validConfig(),
    })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const result = run(fixture, bin, ["detect"])
    assert.equal(result.status, 0)
    assert.doesNotMatch(result.stdout, /token/)
    assert.doesNotMatch(result.stdout, /https?:\/\//)
    assert.deepEqual(result.json().result.remotes, [
      { name: "origin", host: "github.com", repository: "org/proj" },
    ])
  })

  it("ST-24 — a scheme-less credential remote never reaches the envelope", () => {
    const cases = [
      ["user:ghp_LEAKTOKEN1234567890ABCDE@github.com/org/proj.git", null],
      ["ghp_LEAKTOKEN1234567890ABCDE@github.com:org/proj.git", "org/proj"],
    ]
    for (const [remote, repository] of cases) {
      const fixture = makeRepo({ remotes: { origin: remote }, config: validConfig() })
      const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
      const result = run(fixture, bin, ["detect"])
      assert.equal(result.status, 0, result.stdout)
      assert.doesNotMatch(result.stdout, /ghp_LEAKTOKEN/)
      assert.doesNotMatch(result.stdout, /https?:\/\//)
      assert.equal(result.json().result.remotes[0].repository, repository)
    }
  })

  it("ST-24 — a malformed remote URL is unparseable, not a process failure", () => {
    const fixture = makeRepo({
      remotes: { origin: "https://[::1/org/proj.git" },
      config: baseConfig(),
    })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const result = run(fixture, bin, ["detect"])
    assert.equal(result.status, 0)
    assert.equal(result.json().ok, true)
    assert.equal(result.json().provider, null)
    assert.equal(result.json().result.remotes[0].host, null)
  })
})

describe("CLI presence, sign-in, and activation", () => {
  it("should warn about a missing CLI on detect and skip a provider-requiring command", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, noGh: true })
    const detected = run(fixture, bin, ["detect"], { noGh: true })
    assert.equal(detected.status, 0)
    const body = detected.json()
    assert.equal(body.result.signedIn, false)
    assert.equal(body.result.cli, null)
    assert.equal(body.result.visibility, null)
    assert.match(body.warnings.join("\n"), /cli-missing/)

    const command = run(fixture, bin, ["issue", "create", "--payload", join(fixture.repo, "issue.json")], {
      noGh: true,
    })
    assert.equal(command.status, 3)
    assert.equal(command.json().error.code, "cli-missing")
  })

  it("should skip a provider-requiring command when the CLI is not signed in", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: { version: "2.103.0", signedIn: false, responses: {} },
    })
    const payload = join(fixture.repo, "issue.json")
    writeFileSync(payload, JSON.stringify({ title: "T", body: "B", kind: "bug" }), "utf8")
    const command = run(fixture, bin, ["issue", "create", "--payload", payload])
    assert.equal(command.status, 3)
    assert.equal(command.json().error.code, "not-authenticated")
    assert.equal(bin.ghLog().filter((entry) => entry.argv[1] === "create").length, 0)
  })

  it("should gate capture and pipeline commands on the repo configuration", () => {
    const disabled = makeRepo({
      remotes: { origin: "git@github.com:org/proj.git" },
      config: validConfig({ repo: { enabled: false } }),
    })
    const disabledBin = makeBin({ gitState: disabled.gitState, ghState: githubGh() })
    const payload = join(disabled.repo, "issue.json")
    writeFileSync(payload, JSON.stringify({ title: "T", body: "B", kind: "bug" }), "utf8")

    const capture = run(disabled, disabledBin, ["issue", "create", "--payload", payload, "--capture"])
    assert.equal(capture.status, 3)
    assert.equal(capture.json().error.code, "no-provider")
    assert.match(capture.json().warnings.join("\n"), /setup-repo/)

    const explicit = run(disabled, disabledBin, ["issue", "create", "--payload", payload])
    assert.notEqual(explicit.status, 3)
    assert.notEqual(explicit.json().error && explicit.json().error.code, "no-provider")

    const absent = makeRepo({ remotes: { origin: "git@github.com:org/proj.git" }, config: null })
    const absentBin = makeBin({ gitState: absent.gitState, ghState: githubGh() })
    const absentCapture = run(absent, absentBin, ["issue", "create", "--payload", payload, "--capture"])
    assert.equal(absentCapture.status, 3)
    assert.equal(absentCapture.json().error.code, "no-provider")

    assert.equal(run(absent, absentBin, ["detect"]).status, 0)
    assert.equal(run(absent, absentBin, ["doctor"]).status, 0)
  })
})

describe("payload transport and roots", () => {
  it("should accept --root before and after the subcommand", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const before = run(fixture, bin, ["--root", fixture.repo, "detect"], { cwd: dirname(fixture.repo) })
    assert.equal(before.status, 0)
    const after = run(fixture, bin, ["detect", "--root", fixture.repo], { cwd: dirname(fixture.repo) })
    assert.equal(after.status, 0)
    assert.deepEqual(before.json().result, after.json().result)
  })

  it("should treat a global-option name as an option value", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const result = run(fixture, bin, ["issue", "search", "--title", "--root"])
    assert.doesNotMatch(result.stderr, /requires a value/)
  })

  it("should reject an unknown top-level payload field", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const payload = join(fixture.repo, "issue.json")
    writeFileSync(payload, JSON.stringify({ title: "T", body: "B", kind: "bug", surprise: true }), "utf8")
    const result = run(fixture, bin, ["issue", "create", "--payload", payload])
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "invalid-input")
    assert.equal(bin.ghLog().filter((entry) => entry.argv[1] === "create").length, 0)
  })
})

describe("doctor", () => {
  it("should report the ordered checks and pass a valid repo section", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/rules/branches/main": ok([]),
      }),
    })
    const result = run(fixture, bin, ["doctor"])
    assert.equal(result.status, 0)
    const body = result.json()
    assert.equal(body.ok, true)
    const names = body.result.checks.map((check) => check.name)
    assert.deepEqual(names, [
      "cli-present",
      "cli-version",
      "signed-in",
      "provider-supported",
      "issue-repository",
      "push-repository",
      "visibility",
      "issue-permission",
      "label-write",
      "label:bug",
      "label:enhancement",
      "label:tech-debt",
      "label:task",
      "label:codeops",
      "sub-issues",
      "pin",
      "branch-rules",
      "repo-config",
    ])
    const config = body.result.checks.find((check) => check.name === "repo-config")
    assert.equal(config.status, "pass")
    assert.match(config.detail, /valid/)
  })

  it("should warn for a missing configuration file and fail an invalid one", () => {
    const missing = makeRepo({ remotes: { origin: "git@github.com:org/proj.git" }, config: null })
    const missingBin = makeBin({ gitState: missing.gitState, ghState: githubGh() })
    const missingBody = run(missing, missingBin, ["doctor"]).json()
    const missingRow = missingBody.result.checks.find((check) => check.name === "repo-config")
    assert.equal(missingRow.status, "warn")
    assert.match(missingRow.detail, /config-missing/)

    const invalid = makeRepo({
      remotes: { origin: "git@github.com:org/proj.git" },
      config: { schema: 1, mode: "wild", artifacts: { layout: "flat", root: "." } },
    })
    const invalidBin = makeBin({ gitState: invalid.gitState, ghState: githubGh() })
    const invalidResult = run(invalid, invalidBin, ["doctor"])
    assert.equal(invalidResult.status, 0)
    const invalidRow = invalidResult.json().result.checks.find((check) => check.name === "repo-config")
    assert.equal(invalidRow.status, "fail")
    assert.match(invalidRow.detail, /mode/)
  })

  it("should encode a branch that contains a slash", () => {
    const fixture = makeRepo({
      remotes: { origin: "git@github.com:org/proj.git" },
      branch: "feature/my-change",
      config: validConfig(),
    })
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/rules/branches/feature%2Fmy-change": ok([]),
      }),
    })
    const body = run(fixture, bin, ["doctor"]).json()
    const row = body.result.checks.find((check) => check.name === "branch-rules")
    assert.equal(row.status, "pass")
    assert.equal(
      bin.ghLog().some((entry) => entry.request.includes("feature%2Fmy-change")),
      true,
    )
  })

  it("should warn when a valid configuration has no repo section", () => {
    const fixture = makeRepo({
      remotes: { origin: "git@github.com:org/proj.git" },
      config: { schema: 1, mode: "strict", artifacts: { layout: "flat", root: "." } },
    })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const body = run(fixture, bin, ["doctor"]).json()
    const row = body.result.checks.find((check) => check.name === "repo-config")
    assert.equal(row.status, "warn")
    assert.match(row.detail, /setup-repo/)
  })

  it("should reject a boolean where the schema expects an integer", () => {
    const fixture = makeRepo({
      remotes: { origin: "git@github.com:org/proj.git" },
      config: { schema: true, mode: "strict", artifacts: { layout: "flat", root: "." } },
    })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const row = run(fixture, bin, ["doctor"]).json().result.checks.find(
      (check) => check.name === "repo-config",
    )
    assert.equal(row.status, "fail")
  })

  it("should fail the CLI check when gh is absent", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, noGh: true })
    const body = run(fixture, bin, ["doctor"], { noGh: true }).json()
    const row = body.result.checks.find((check) => check.name === "cli-present")
    assert.equal(row.status, "fail")
  })

  it("should keep the JSON envelope and add a pre-rendered table with --format table", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const result = run(fixture, bin, ["doctor", "--format", "table"])
    assert.equal(result.status, 0)
    const body = result.json()
    assert.equal(body.ok, true)
    assert.ok(Array.isArray(body.result.checks))
    assert.match(body.result.table, /^Check \| Status \| Detail/)
    assert.equal(body.result.table.split("\n").length, body.result.checks.length + 2)
  })
})

describe("rate limits and credential stripping", () => {
  it("should retry a rate-limited read twice and then succeed", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues": [
          fail("gh: HTTP 429: Too Many Requests (https://api.github.com/repos/org/proj/issues)"),
          fail("gh: HTTP 429: Too Many Requests (https://api.github.com/repos/org/proj/issues)"),
          ok([]),
        ],
      }),
    })
    const result = run(fixture, bin, ["--test-clock", "issue", "list"])
    assert.equal(result.status, 0)
    assert.equal(result.json().ok, true)
    const calls = bin.ghLog().filter((entry) => entry.key === "api:GET /repos/org/proj/issues")
    assert.equal(calls.length, 3)
  })

  it("should report a persistent 403 rate limit as rate-limited, not permission-denied", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues": fail("gh: HTTP 403: rate limit exceeded"),
      }),
    })
    const result = run(fixture, bin, ["--test-clock", "issue", "list"])
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "rate-limited")
    assert.equal(bin.ghLog().filter((entry) => entry.key === "api:GET /repos/org/proj/issues").length, 3)
  })

  it("should map a CLI authentication exit to not-authenticated", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "issue create": { exit: 4, stderr: "the token is invalid\n" },
      }),
    })
    const payload = writePayload(fixture, "issue.json", { title: "T", body: "B", kind: "bug" })
    const result = run(fixture, bin, ["issue", "create", "--payload", payload])
    assert.equal(result.status, 3)
    assert.equal(result.json().error.code, "not-authenticated")
  })

  it("should stop after two retries and report a rate limit", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues": fail("gh: HTTP 429: Too Many Requests"),
      }),
    })
    const result = run(fixture, bin, ["--test-clock", "issue", "list"])
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "rate-limited")
  })

  it("should retry a rate-limit 403 but never retry a permission or SAML 403", () => {
    const retried = forkFixture()
    const retriedBin = makeBin({
      gitState: retried.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues": [
          fail("gh: HTTP 403: rate limit exceeded"),
          ok([]),
        ],
      }),
    })
    const retriedResult = run(retried, retriedBin, ["--test-clock", "issue", "list"])
    assert.equal(retriedResult.status, 0)

    for (const stderr of ["gh: HTTP 403: Resource not accessible", "gh: HTTP 403: SAML enforcement required"]) {
      const fixture = forkFixture()
      const bin = makeBin({
        gitState: fixture.gitState,
        ghState: githubGh({ "api:GET /repos/org/proj/issues": fail(stderr) }),
      })
      const result = run(fixture, bin, ["issue", "list"])
      assert.equal(result.status, 1)
      assert.equal(result.json().error.code, "permission-denied")
      assert.equal(bin.ghLog().filter((entry) => entry.key === "api:GET /repos/org/proj/issues").length, 1)
    }
  })

  it("should strip URL credentials from detection and from passed-through errors", () => {
    const fixture = makeRepo({
      remotes: { origin: "https://alice:s3cret@github.com/org/proj.git" },
      config: validConfig(),
    })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const detected = run(fixture, bin, ["detect"])
    assertNoSecret(detected.stdout, "s3cret")
    assert.equal(detected.json().result.issueRepository, "org/proj")

    const failing = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues": fail(
          "gh: failed to reach https://alice:s3cret@github.com/org/proj.git",
        ),
      }),
    })
    const failed = run(fixture, failing, ["issue", "list"])
    assert.equal(failed.status, 1)
    assertNoSecret(failed.stdout, "s3cret")
    assertNoSecret(failed.stderr, "s3cret")
  })
})

describe("scrubbing", () => {
  /**
   * Write a scrub payload file and run the scrub command.
   *
   * @param {object} fixture - Repository fixture.
   * @param {object} bin - Fake executable directory.
   * @param {any} payload - JSON payload.
   * @returns {any} Parsed envelope.
   */
  function scrub(fixture, bin, payload) {
    const file = join(fixture.repo, `scrub-${Math.random().toString(16).slice(2)}.json`)
    writeFileSync(file, JSON.stringify(payload), "utf8")
    return run(fixture, bin, ["scrub", "--payload", file]).json()
  }

  it("should redact every published credential type and rewrite a home path", () => {
    const fixture = forkFixture({ files: { "src/a.ts": "export const a = 1\n" } })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const text = [
      "deploy token=abc123def456ghi789jkl012mno345pq",
      "ghp_ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789",
      "AKIAIOSFODNN7EXAMPLE",
      "ASIAIOSFODNN7EXAMPLE",
      "xoxb-123456789012-abcdefghij",
      "-----BEGIN RSA PRIVATE KEY-----",
      "MIIEowIBAAKCAQEA",
      "-----END RSA PRIVATE KEY-----",
      "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U",
      "/home/alice/repo/src/a.ts",
    ].join("\n")
    const body = scrub(fixture, bin, text)
    assert.equal(body.ok, true)
    assert.equal(body.result.scrubbed, true)
    for (const type of [
      "credential",
      "github-token",
      "aws-key",
      "slack-token",
      "private-key",
      "jwt",
    ]) {
      assert.match(body.result.payload, new RegExp(`\\[REDACTED:${type}\\]`))
    }
    assert.match(body.result.payload, /(^|\n)src\/a\.ts(\n|$)/)
    assert.equal(body.result.payload.includes("/home/alice"), false)
    assert.equal(body.result.payload.includes("abc123def456ghi789jkl012mno345pq"), false)
    const types = body.result.matches.map((match) => match.type)
    assert.equal(types.includes("path"), true)
    const pathMatch = body.result.matches.find((match) => match.type === "path")
    assert.equal(pathMatch.action, "rewritten")
    for (const match of body.result.matches) {
      assert.equal(typeof match.location, "string")
      assert.equal(Object.keys(match).sort().join(","), "action,location,type")
    }
  })

  it("should redact quoted credential values and hyphenated carrier keys", () => {
    const fixture = forkFixture({ files: { "src/a.ts": "export const a = 1\n" } })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const text = [
      'DB_PASSWORD="hunter2"',
      "'api_key'='abcd1234'",
      "X-Api-Key: abcd1234",
      "xoxc-123456789012-abcdefghij",
      "file:///home/alice/repo/src/a.ts",
    ].join("\n")
    const body = scrub(fixture, bin, text)
    assert.equal(body.result.scrubbed, true)
    assert.equal(body.result.payload.includes("hunter2"), false)
    assert.equal(body.result.payload.includes("abcd1234"), false)
    assert.match(body.result.payload, /\[REDACTED:credential\]/)
    assert.match(body.result.payload, /\[REDACTED:slack-token\]/)
    assert.match(body.result.payload, /file:\/\/src\/a\.ts/)
  })

  it("should report offsets that slice the original text", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const token = "Zx9Q2wEr7Ty1Up3As5Df7Gh9Jk2Lm4Np"
    const text = `ghp_ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ${token}`
    const body = scrub(fixture, bin, text)
    const second = body.result.matches.find((match) => match.type === "high-entropy")
    const [, start, end] = second.location.match(/:(\d+)-(\d+)$/).map(Number)
    assert.equal(text.slice(start, end), token)
  })

  it("should map offsets correctly when an earlier rule edits later text", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const text = "log: /home/alice/project/log.txt token=abcd1234"
    const body = scrub(fixture, bin, text)
    const credential = body.result.matches.find((match) => match.type === "credential")
    const [, start, end] = credential.location.match(/:(\d+)-(\d+)$/).map(Number)
    assert.equal(text.slice(start, end), "abcd1234")
  })

  it("should redact a quoted value that contains escaped quotes", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const body = scrub(fixture, bin, '{"password":"my\\"secret\\"value"}')
    assert.equal(body.result.payload.includes("secret"), false)
    assert.match(body.result.payload, /\[REDACTED:credential\]/)
  })

  it("should map an email that follows a nested token edit", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const text =
      'password="ghp_ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789" then bob@example.org end'
    const body = scrub(fixture, bin, text)
    const email = body.result.matches.find((match) => match.type === "email")
    const [, start, end] = email.location.match(/:(\d+)-(\d+)$/).map(Number)
    assert.equal(text.slice(start, end), "bob@example.org")
  })

  it("should mark a payload scrubbed when only URL credentials were removed", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const body = scrub(fixture, bin, "https://alice:s3cret@github.com/org/proj.git")
    assert.equal(body.result.scrubbed, true)
    assert.equal(body.result.payload.includes("s3cret"), false)
    assert.equal(body.result.matches[0].type, "credential")
  })

  it("should leave a long URL unchanged", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const url = "https://example.com/a-very-long-document-slug-that-exceeds-thirty-two-chars"
    const body = scrub(fixture, bin, url)
    assert.equal(body.result.scrubbed, false)
    assert.equal(body.result.payload, url)
  })

  it("should leave digests, references, URLs, and padded base64 unchanged", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const fingerprint = "<!-- codeops:fp=v1:0123456789abcdef -->"
    const safe = [
      "0123456789abcdef0123456789abcdef01234567",
      "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
      "#42",
      fingerprint,
      "123e4567-e89b-12d3-a456-426614174000",
      "https://github.com/org/proj/issues/7",
      "c2VjcmV0LWZpeHR1cmU=",
    ].join("\n")
    const body = scrub(fixture, bin, safe)
    assert.equal(body.result.scrubbed, false)
    assert.equal(body.result.payload, safe)

    const boundary = "Zx9Q2wEr7Ty1Up3As5Df7Gh9Jk2Lm4Np"
    const redacted = scrub(fixture, bin, boundary)
    assert.equal(redacted.result.scrubbed, true)
    assert.match(redacted.result.payload, /\[REDACTED:high-entropy\]/)
  })

  it("should report locations without values for an object payload", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const body = scrub(fixture, bin, { body: "token=supersecretvalue1234567890" })
    assert.equal(body.result.scrubbed, true)
    const match = body.result.matches[0]
    assert.match(match.location, /^\/body:\d+-\d+$/)
    assert.equal(JSON.stringify(body.result).includes("supersecretvalue1234567890"), false)
  })
})

describe("documentation", () => {
  it("should document the provider adapter and the gh prerequisite", () => {
    const readme = readFileSync(join(ROOT, "README.md"), "utf8")
    assert.match(readme, /scripts\/codeops_repo\.py/)
    assert.match(readme, /`gh` CLI[^\n]*repository integration/i)
    assert.doesNotMatch(readme, /github-issues/)
    assert.match(readme, /\|\s*`issues`\s*\|/)
  })
})
