/**
 * Pipeline specification tests for `scripts/codeops_repo.py`.
 *
 * These cases cover pipeline runs, required checks, result caps, and job
 * logs. The fake CLI harness and cleanup live in `codeops_repo_fixtures.mjs`.
 *
 * This is the specification oracle: a failing case means the adapter is
 * wrong, never the test.
 *
 * @module codeops_repo_pipelines.spec.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { readFileSync, readdirSync, statSync } from "node:fs"
import { describe, it } from "node:test"

import {
  SCRIPT,
  PYTHON,
  tempDir,
  makeBin,
  run,
  fail,
  forkFixture,
  runFixture,
  branchRunsQuery,
  jobFixture,
  pipelineGh,
  SAMPLE_ZIP,
  TRAVERSAL_ZIP,
  githubGh,
} from "./codeops_repo_fixtures.mjs"

const COMMIT = "4f1c2a9b8d03b77c0ffee1abcdef0123456789ab"

describe("pipelines, required checks, caps, and logs", () => {
  it("should map the six run states and warn on skipped, neutral, and stale", () => {
    const fixture = forkFixture()
    const runs = [
      runFixture({ id: 1, name: "timed", conclusion: "timed_out" }),
      runFixture({ id: 2, name: "action", conclusion: "action_required" }),
      runFixture({ id: 3, name: "skipped", conclusion: "skipped" }),
      runFixture({ id: 4, name: "neutral", conclusion: "neutral" }),
      runFixture({ id: 5, name: "stale", conclusion: "stale" }),
      runFixture({ id: 6, name: "queued", status: "queued", conclusion: null }),
    ]
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        "api:GET /repos/me/fork/actions/runs": { json: { total_count: 6, workflow_runs: runs } },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "list", "--commit", "4f1c2a9b8d03b77c0ffee1abcdef0123456789ab"]).json()
    assert.deepEqual(
      result.result.runs.map((item) => item.status),
      ["failure", "failure", "success", "success", "none", "queued"],
    )
    assert.match(result.warnings.join("\n"), /skipped/)
    assert.match(result.warnings.join("\n"), /stale/)
  })

  it("should distinguish unknown, all, and an absent required context", () => {
    const fixture = forkFixture()
    const runs = { json: { total_count: 1, workflow_runs: [runFixture({ id: 1, name: "ci/other" })] } }
    const unknownBin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        "api:GET /repos/me/fork/actions/runs": runs,
        "api:GET /repos/me/fork/rules/branches/main": fail("gh: HTTP 403: Resource not accessible"),
        "api:GET /repos/me/fork/branches/main/protection": fail("gh: HTTP 404: Not Found"),
      }),
    })
    const unknown = run(fixture, unknownBin, ["pipeline", "status", "--commit", "4f1c2a9b8d03b77c0ffee1abcdef0123456789ab"]).json()
    assert.equal(unknown.result.required, "unknown")
    assert.equal(unknown.result.state, "success")

    const allBin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        "api:GET /repos/me/fork/actions/runs": runs,
        "api:GET /repos/me/fork/branches/main/protection": fail("gh: HTTP 404: Not Found"),
      }),
    })
    const all = run(fixture, allBin, ["pipeline", "status", "--commit", "4f1c2a9b8d03b77c0ffee1abcdef0123456789ab"]).json()
    assert.equal(all.result.required, "all")

    const rule = {
      json: [
        {
          type: "required_status_checks",
          parameters: { required_status_checks: [{ context: "ci/test" }] },
        },
      ],
    }
    const missingBin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        "api:GET /repos/me/fork/actions/runs": runs,
        "api:GET /repos/me/fork/rules/branches/main": rule,
        "api:GET /repos/me/fork/branches/main/protection": fail("gh: HTTP 404: Not Found"),
      }),
    })
    const missing = run(fixture, missingBin, ["pipeline", "status", "--commit", "4f1c2a9b8d03b77c0ffee1abcdef0123456789ab"]).json()
    assert.equal(missing.result.required, "rules")
    assert.equal(missing.result.state, "none")
    const synthetic = missing.result.runs.find((item) => item.name === "ci/test")
    assert.equal(synthetic.status, "none")
    assert.equal(synthetic.required, true)
    assert.match(missing.warnings.join("\n"), /ci\/test/)

    const bothRule = {
      json: [
        {
          type: "required_status_checks",
          parameters: {
            required_status_checks: [{ context: "ci/test" }, { context: "ci/ok" }],
          },
        },
      ],
    }
    const bothRuns = {
      json: { total_count: 1, workflow_runs: [runFixture({ id: 2, name: "ci/ok" })] },
    }
    const bothBin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        "api:GET /repos/me/fork/actions/runs": bothRuns,
        "api:GET /repos/me/fork/rules/branches/main": bothRule,
        "api:GET /repos/me/fork/branches/main/protection": fail("gh: HTTP 404: Not Found"),
      }),
    })
    const both = run(fixture, bothBin, ["pipeline", "status", "--commit", "4f1c2a9b8d03b77c0ffee1abcdef0123456789ab"]).json()
    assert.equal(both.result.state, "none")
  })

  it("should match a required context to a commit check run", () => {
    const fixture = forkFixture()
    const rule = {
      json: [
        {
          type: "required_status_checks",
          parameters: { required_status_checks: [{ context: "build" }] },
        },
      ],
    }
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        "api:GET /repos/me/fork/rules/branches/main": rule,
        "api:GET /repos/me/fork/branches/main/protection": fail("gh: HTTP 404: Not Found"),
        "api:GET /repos/me/fork/actions/runs": {
          json: { total_count: 1, workflow_runs: [runFixture({ id: 1, name: "CI" })] },
        },
        "api:GET /repos/me/fork/commits/4f1c2a9b8d03b77c0ffee1abcdef0123456789ab/check-runs": {
          json: {
            check_runs: [
              {
                id: 99,
                name: "build",
                status: "completed",
                conclusion: "success",
                html_url: "https://github.com/org/proj/runs/99",
                started_at: "2026-01-01T00:00:00Z",
              },
            ],
          },
        },
        "api:GET /repos/me/fork/commits/4f1c2a9b8d03b77c0ffee1abcdef0123456789ab/status": { json: { statuses: [] } },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "status", "--commit", "4f1c2a9b8d03b77c0ffee1abcdef0123456789ab"]).json()
    assert.equal(result.result.required, "rules")
    assert.equal(result.result.state, "success")
    assert.equal(result.result.runs.find((item) => item.name === "build").required, true)
    assert.equal(result.result.runs.find((item) => item.name === "CI").required, false)
  })

  it("should page through runs beyond the first hundred", () => {
    const fixture = forkFixture()
    const responses = {}
    for (let page = 1; page <= 2; page += 1) {
      responses[branchRunsQuery(page)] = {
        json: {
          total_count: 200,
          workflow_runs: Array.from({ length: 100 }, (_, index) =>
            runFixture({ id: (page - 1) * 100 + index + 1, name: `run-${page}-${index}` }),
          ),
        },
      }
    }
    const bin = makeBin({ gitState: fixture.gitState, ghState: pipelineGh(responses) })
    const result = run(fixture, bin, ["pipeline", "list", "--branch", "main"]).json().result
    assert.equal(result.runs.length, 200)
    assert.equal(result.runs[199].id, 200)
    assert.equal(result.truncated, true)
  })

  it("should use the newest run for a repeated required context", () => {
    const fixture = forkFixture()
    const rule = {
      json: [
        {
          type: "required_status_checks",
          parameters: { required_status_checks: [{ context: "ci/test" }] },
        },
      ],
    }
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        "api:GET /repos/me/fork/rules/branches/main": rule,
        "api:GET /repos/me/fork/branches/main/protection": fail("gh: HTTP 404: Not Found"),
        "api:GET /repos/me/fork/actions/runs": {
          json: {
            total_count: 2,
            workflow_runs: [
              runFixture({
                id: 1,
                name: "ci/test",
                conclusion: "failure",
                createdAt: "2026-01-01T00:00:00Z",
              }),
              runFixture({
                id: 2,
                name: "ci/test",
                conclusion: "success",
                createdAt: "2026-01-02T00:00:00Z",
              }),
            ],
          },
        },
        "api:GET /repos/me/fork/commits/4f1c2a9b8d03b77c0ffee1abcdef0123456789ab/check-runs": { json: { check_runs: [] } },
        "api:GET /repos/me/fork/commits/4f1c2a9b8d03b77c0ffee1abcdef0123456789ab/status": { json: { statuses: [] } },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "status", "--commit", "4f1c2a9b8d03b77c0ffee1abcdef0123456789ab"]).json()
    assert.equal(result.result.state, "success")
    const required = result.result.runs.filter((item) => item.required)
    assert.equal(required.length, 1)
    assert.equal(required[0].id, 2)
  })

  it("should use the pull-request base branch and reject a third repository", () => {
    const fixture = forkFixture()
    const rule = (context) => ({
      json: [
        { type: "required_status_checks", parameters: { required_status_checks: [{ context }] } },
      ],
    })
    const responses = {
      "api:GET /repos/org/proj/commits/4f1c2a9b8d03b77c0ffee1abcdef0123456789ab/pulls": {
        json: [
          { base: { ref: "develop", repo: { full_name: "org/proj" } } },
          { base: { ref: "main", repo: { full_name: "evil/fork" } } },
        ],
      },
      "api:GET /repos/org/proj/rules/branches/develop": rule("ci/base"),
      "api:GET /repos/org/proj/rules/branches/main": rule("ci/head"),
      "api:GET /repos/org/proj/branches/develop/protection": fail("gh: HTTP 404: Not Found"),
      "api:GET /repos/me/fork/actions/runs": {
        json: {
          total_count: 2,
          workflow_runs: [
            runFixture({ id: 1, name: "ci/base" }),
            runFixture({ id: 2, name: "ci/head" }),
          ],
        },
      },
    }
    const bin = makeBin({ gitState: fixture.gitState, ghState: pipelineGh(responses) })
    const result = run(fixture, bin, ["pipeline", "status", "--commit", "4f1c2a9b8d03b77c0ffee1abcdef0123456789ab"]).json()
    assert.equal(result.result.required, "rules")
    assert.equal(result.result.runs.find((item) => item.name === "ci/base").required, true)
    assert.equal(result.result.runs.find((item) => item.name === "ci/head").required, false)
    assert.equal(
      bin.ghLog().some((entry) => entry.request.includes("/rules/branches/develop")),
      true,
    )

    const thirdBin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        "api:GET /repos/org/proj/commits/4f1c2a9b8d03b77c0ffee1abcdef0123456789ab/pulls": {
          json: [{ base: { ref: "main", repo: { full_name: "evil/fork" } } }],
        },
        "api:GET /repos/org/proj/commits/4f1c2a9b8d03b77c0ffee1abcdef0123456789ab/branches-where-head": {
          json: [{ name: "feature/x" }],
        },
        "api:GET /repos/me/fork/rules/branches/feature%2Fx": rule("ci/feature"),
        "api:GET /repos/me/fork/branches/feature%2Fx/protection": fail("gh: HTTP 404: Not Found"),
        "api:GET /repos/me/fork/actions/runs": {
          json: { total_count: 1, workflow_runs: [runFixture({ id: 3, name: "ci/feature" })] },
        },
      }),
    })
    const third = run(fixture, thirdBin, ["pipeline", "status", "--commit", "4f1c2a9b8d03b77c0ffee1abcdef0123456789ab"]).json()
    assert.equal(third.result.required, "rules")
    assert.equal(third.result.runs.find((item) => item.name === "ci/feature").required, true)
  })

  it("should time out a watch with partial statuses", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        "api:GET /repos/me/fork/actions/runs": {
          json: {
            total_count: 1,
            workflow_runs: [runFixture({ id: 9, name: "ci/long", status: "in_progress", conclusion: null })],
          },
        },
      }),
    })
    const started = Date.now()
    const result = run(
      fixture,
      bin,
      ["--test-clock", "pipeline", "watch", "--commit", "4f1c2a9b8d03b77c0ffee1abcdef0123456789ab", "--timeout", "1"],
      { CODEOPS_REPO_TEST_TIMEOUT: "0.1" },
    )
    const elapsed = Date.now() - started
    assert.equal(result.status, 0)
    assert.equal(result.json().ok, true)
    assert.equal(result.json().result.state, "timed-out")
    assert.ok(elapsed < 15000, `watch took ${elapsed} ms`)
    assert.match(result.json().warnings.join("\n"), /timed out|timeout/i)
  })

  it("should cap the run listing at 200", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        "api:GET /repos/me/fork/actions/runs": {
          json: {
            total_count: 300,
            workflow_runs: Array.from({ length: 300 }, (_, index) =>
              runFixture({ id: index + 1, name: `run-${index}` }),
            ),
          },
        },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "list", "--commit", "4f1c2a9b8d03b77c0ffee1abcdef0123456789ab"]).json().result
    assert.equal(result.runs.length, 200)
    assert.equal(result.truncated, true)
  })

  it("should sanitize and cap failed job logs", () => {
    const fixture = forkFixture()
    const scratch = tempDir("codeops-repo-logs-")
    const token = "ghp_ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
    const responses = {
      "api:GET /repos/me/fork/actions/runs/55/jobs": {
        json: {
          total_count: 25,
          jobs: Array.from({ length: 25 }, (_, index) =>
            jobFixture({ id: index + 1, name: `job-${index}` }),
          ),
        },
      },
    }
    for (let index = 1; index <= 25; index += 1) {
      const lines = Array.from({ length: 5000 }, (_, n) => `line ${n}`)
      if (index === 1) lines.push(`token ${token}`)
      responses[`api:GET /repos/me/fork/actions/jobs/${index}/logs`] = {
        stdout: lines.join("\n") + "\n",
      }
    }
    const bin = makeBin({ gitState: fixture.gitState, ghState: pipelineGh(responses) })
    const result = run(fixture, bin, ["pipeline", "logs", "55", "--failed"], {
      env: { CODEOPS_TMPDIR: scratch },
    }).json()
    assert.equal(result.result.jobs.length, 20)
    assert.equal(result.result.truncated, true)
    const total = result.result.jobs.reduce((sum, job) => sum + job.lines.length, 0)
    assert.equal(total, 2000)
    assert.ok(result.result.secretTypes.includes("github-token"))
    const full = readFileSync(result.result.fullLogPath, "utf8")
    assert.equal(full.includes(token), false)
    assert.equal(statSync(result.result.fullLogPath).mode & 0o777, 0o600)
    assert.ok(statSync(result.result.fullLogPath).size <= 5 * 1024 * 1024)
  })

  it("should concatenate zip entries in lexical order", () => {
    const fixture = forkFixture()
    const scratch = tempDir("codeops-repo-zip-")
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        "api:GET /repos/me/fork/actions/runs/56/jobs": {
          json: { total_count: 1, jobs: [jobFixture({ id: 1, name: "job-zip" })] },
        },
        "api:GET /repos/me/fork/actions/jobs/1/logs": { base64: SAMPLE_ZIP },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "logs", "56", "--failed"], {
      env: { CODEOPS_TMPDIR: scratch },
    }).json()
    const full = readFileSync(result.result.fullLogPath, "utf8")
    assert.match(full, /=== a\.txt ===/)
    assert.match(full, /=== b\.txt ===/)
    assert.ok(full.indexOf("=== a.txt ===") < full.indexOf("=== b.txt ==="))
  })

  it("should reject a log entry that escapes the extraction root", () => {
    const fixture = forkFixture()
    const scratch = tempDir("codeops-repo-traversal-")
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        "api:GET /repos/me/fork/actions/runs/57/jobs": {
          json: { total_count: 1, jobs: [jobFixture({ id: 1, name: "job" })] },
        },
        "api:GET /repos/me/fork/actions/jobs/1/logs": { base64: TRAVERSAL_ZIP },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "logs", "57", "--failed"], {
      env: { CODEOPS_TMPDIR: scratch },
    })
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "cli-error")
    assert.deepEqual(readdirSync(scratch), [])
  })

  it("should refuse an unterminated private key with a typed warning and no file", () => {
    const fixture = forkFixture()
    const scratch = tempDir("codeops-repo-private-")
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        "api:GET /repos/me/fork/actions/runs/58/jobs": {
          json: { total_count: 1, jobs: [jobFixture({ id: 1, name: "job" })] },
        },
        "api:GET /repos/me/fork/actions/jobs/1/logs": {
          stdout: "-----BEGIN RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEA\n",
        },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "logs", "58", "--failed"], {
      env: { CODEOPS_TMPDIR: scratch },
    })
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "cli-error")
    assert.match(result.json().warnings.join("\n"), /private-key/)
    assert.deepEqual(readdirSync(scratch), [])
  })

  it("should read a log that gh refuses for escape sequences and strip them", () => {
    const fixture = forkFixture()
    const scratch = tempDir("codeops-repo-escape-")
    const logs = "api:GET /repos/me/fork/actions/jobs/1/logs"
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        "api:GET /repos/me/fork/actions/runs/59/jobs": {
          json: { total_count: 1, jobs: [jobFixture({ id: 1, name: "job" })] },
        },
        [logs]: [
          {
            stderr:
              "the response contains terminal escape sequences; pass --allow-escape-sequences to output it anyway\n",
            exit: 1,
          },
          { stdout: "\u001b[36;1mstep\u001b[0m\nError: boom\n" },
        ],
      }),
    })
    const result = run(fixture, bin, ["pipeline", "logs", "59", "--failed", "--lines", "80"], {
      env: { CODEOPS_TMPDIR: scratch },
    })
    assert.equal(result.status, 0, result.stdout)
    const lines = result.json().result.jobs[0].lines
    assert.ok(lines.includes("Error: boom"), String(lines))
    assert.ok(!lines.join("\n").includes("\u001b"))
    const reads = bin.ghLog().filter((entry) => entry.key === logs)
    assert.equal(reads.length, 2)
    assert.ok(!reads[0].argv.includes("--allow-escape-sequences"))
    assert.ok(reads[1].argv.includes("--allow-escape-sequences"))
  })

  it("should aggregate a required failure even when the display cap is full", () => {
    const fixture = forkFixture()
    const rule = {
      json: [
        {
          type: "required_status_checks",
          parameters: { required_status_checks: [{ context: "build" }] },
        },
      ],
    }
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        "api:GET /repos/me/fork/rules/branches/main": rule,
        "api:GET /repos/me/fork/branches/main/protection": fail("gh: HTTP 404: Not Found"),
        "api:GET /repos/me/fork/actions/runs": {
          json: {
            total_count: 200,
            workflow_runs: Array.from({ length: 200 }, (_, index) =>
              runFixture({ id: index + 1, name: `run-${index}` }),
            ),
          },
        },
        "api:GET /repos/me/fork/commits/4f1c2a9b8d03b77c0ffee1abcdef0123456789ab/check-runs": {
          json: {
            check_runs: [
              {
                id: 500,
                name: "build",
                status: "completed",
                conclusion: "failure",
                html_url: "https://github.com/org/proj/runs/500",
                started_at: "2026-01-01T00:00:00Z",
              },
            ],
          },
        },
        "api:GET /repos/me/fork/commits/4f1c2a9b8d03b77c0ffee1abcdef0123456789ab/status": { json: { statuses: [] } },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "status", "--commit", "4f1c2a9b8d03b77c0ffee1abcdef0123456789ab"]).json()
    assert.equal(result.result.state, "failure")
    assert.equal(result.result.runs.some((item) => item.name === "build" && item.required), true)
  })

  it("should strip controls before scrubbing so split secrets are caught", () => {
    const fixture = forkFixture()
    const scratch = tempDir("codeops-repo-split-")
    const fullToken = "ghp_ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        "api:GET /repos/me/fork/actions/runs/62/jobs": {
          json: {
            total_count: 1,
            jobs: [jobFixture({ id: 1, name: "clean\u001b]52;c;ZXZpbA==\u0007\u202e" })],
          },
        },
        "api:GET /repos/me/fork/actions/jobs/1/logs": {
          stdout: `password=\u001b[0m"S3cr3tValue"\nghp_ABCDEFG\u001b[31mHIJKLMNOPQRSTUVWXYZ0123456789\rFAILED\n`,
        },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "logs", "62", "--failed"], {
      env: { CODEOPS_TMPDIR: scratch },
    }).json()
    assert.ok(result.result.secretTypes.includes("credential"))
    assert.ok(result.result.secretTypes.includes("github-token"))
    const full = readFileSync(result.result.fullLogPath, "utf8")
    assert.equal(full.includes("S3cr3tValue"), false)
    assert.equal(full.includes(fullToken), false)
    assert.equal(full.includes("\u001b"), false)
    assert.equal(full.includes("\u0007"), false)
    assert.equal(full.includes("\u202e"), false)
    assert.equal(full.includes("\r"), false)
  })

  it("should strip ANSI and control characters from the returned excerpt", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        "api:GET /repos/me/fork/actions/runs/59/jobs": {
          json: { total_count: 1, jobs: [jobFixture({ id: 1, name: "job" })] },
        },
        "api:GET /repos/me/fork/actions/jobs/1/logs": {
          stdout: "\u001b[31mred\u001b[0m\u0007 line\n",
        },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "logs", "59", "--failed"], {
      env: { CODEOPS_TMPDIR: tempDir("codeops-repo-ansi-") },
    }).json()
    const line = result.result.jobs[0].lines[0]
    assert.equal(line.includes("\u001b"), false)
    assert.equal(line.includes("\u0007"), false)
    assert.match(line, /red line/)
  })

  it("should parse on Python 3.8 and avoid the 3.9+ API surface", () => {
    const source = readFileSync(SCRIPT, "utf8")
    const code = `import ast; ast.parse(open(${JSON.stringify(SCRIPT)}).read(), feature_version=(3, 8)); print('ok')`
    const parse = spawnSync(PYTHON, ["-c", code], { encoding: "utf8", timeout: 30000 })
    assert.equal(parse.status, 0, parse.stderr)
    assert.equal(parse.stdout.trim(), "ok")
    for (const token of [
      "removeprefix",
      "removesuffix",
      "is_relative_to",
      "zoneinfo",
      "graphlib",
      "functools.cache",
      "math.lcm",
      "ast.unparse",
      "random.randbytes",
    ]) {
      assert.equal(source.includes(token), false, `found 3.9+ API ${token}`)
    }
  })

  it("should map a pipeline read timeout to cli-error", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        "api:GET /repos/me/fork/actions/runs": { json: { workflow_runs: [] }, delay: 3 },
      }),
    })
    const result = run(fixture, bin, ["--test-clock", "pipeline", "list", "--commit", "4f1c2a9b8d03b77c0ffee1abcdef0123456789ab"], {
      CODEOPS_REPO_TEST_TIMEOUT: "1.0",
    })
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "cli-error")
  })
})

describe("CI watch read-back", () => {
  it("reads runs from the push repository and rules from the PR base repository", () => {
    const fixture = forkFixture()
    const responses = {
      [`api:GET /repos/org/proj/commits/${COMMIT}/pulls`]: {
        json: [{ base: { ref: "develop", repo: { full_name: "org/proj" } } }],
      },
      "api:GET /repos/org/proj/rules/branches/develop": { json: [] },
      "api:GET /repos/org/proj/branches/develop/protection": fail("gh: HTTP 404: Not Found"),
      "api:GET /repos/me/fork/actions/runs": {
        json: { total_count: 1, workflow_runs: [runFixture({ id: 1, name: "CI" })] },
      },
    }
    const bin = makeBin({ gitState: fixture.gitState, ghState: pipelineGh(responses) })
    const result = run(fixture, bin, ["pipeline", "status", "--commit", COMMIT]).json()
    assert.equal(result.ok, true, result.error?.message)
    assert.equal(result.result.repository, "me/fork")
    assert.equal(result.result.rulesRepository, "org/proj")
    assert.equal(result.result.branch, "develop")
    assert.equal(result.result.baseBranch, "develop")
    assert.equal(result.result.state, "success")
    const calls = bin.ghLog().map((entry) => entry.request)
    assert.equal(calls.some((call) => call.includes("/repos/me/fork/actions/runs")), true)
    assert.equal(calls.some((call) => call.includes("/repos/org/proj/rules/branches/develop")), true)
    assert.equal(calls.some((call) => call.includes("/repos/org/proj/actions/runs")), false)
  })

  it("uses push-repository rules for a direct push and reports the base branch", () => {
    const fixture = forkFixture()
    const responses = {
      [`api:GET /repos/org/proj/commits/${COMMIT}/branches-where-head`]: {
        json: [{ name: "feature/x" }],
      },
      "api:GET /repos/me/fork/rules/branches/feature%2Fx": { json: [] },
      "api:GET /repos/me/fork/branches/feature%2Fx/protection": fail("gh: HTTP 404: Not Found"),
      "api:GET /repos/me/fork/actions/runs": {
        json: { total_count: 1, workflow_runs: [runFixture({ id: 2, name: "CI" })] },
      },
    }
    const bin = makeBin({ gitState: fixture.gitState, ghState: pipelineGh(responses) })
    const result = run(fixture, bin, ["pipeline", "status", "--commit", COMMIT]).json()
    assert.equal(result.ok, true, result.error?.message)
    assert.equal(result.result.repository, "me/fork")
    assert.equal(result.result.rulesRepository, "me/fork")
    assert.equal(result.result.branch, "feature/x")
    assert.equal(result.result.baseBranch, "main")
    assert.equal(result.result.required, "all")
  })

  it("reports the workflows in the push repository", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        "api:GET /repos/me/fork/actions/workflows": {
          json: {
            total_count: 2,
            workflows: [
              { name: "CI", path: ".github/workflows/ci.yml", state: "active" },
              { name: "Release", path: ".github/workflows/release.yml", state: "disabled_manually" },
            ],
          },
        },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "workflows"]).json()
    assert.equal(result.ok, true, result.error?.message)
    assert.equal(result.result.repository, "me/fork")
    assert.equal(result.result.total, 2)
    assert.deepEqual(
      result.result.workflows.map((workflow) => workflow.state),
      ["active", "disabled_manually"],
    )
  })

  it("waits through the grace for a run that appears on the next poll", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        "api:GET /repos/me/fork/actions/runs": [
          { json: { total_count: 0, workflow_runs: [] } },
          { json: { total_count: 1, workflow_runs: [runFixture({ id: 3, name: "CI" })] } },
        ],
      }),
    })
    const result = run(
      fixture,
      bin,
      ["--test-clock", "pipeline", "watch", "--commit", COMMIT, "--timeout", "30", "--grace", "30"],
    ).json()
    assert.equal(result.ok, true, result.error?.message)
    assert.equal(result.result.state, "success")
  })

  it("reports a missing required context without treating it as a failure", () => {
    const fixture = forkFixture()
    const rule = {
      json: [
        {
          type: "required_status_checks",
          parameters: { required_status_checks: [{ context: "build" }] },
        },
      ],
    }
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        [`api:GET /repos/org/proj/commits/${COMMIT}/pulls`]: {
          json: [{ base: { ref: "develop", repo: { full_name: "org/proj" } } }],
        },
        "api:GET /repos/org/proj/rules/branches/develop": rule,
        "api:GET /repos/org/proj/branches/develop/protection": fail("gh: HTTP 404: Not Found"),
        "api:GET /repos/me/fork/actions/runs": {
          json: { total_count: 1, workflow_runs: [runFixture({ id: 4, name: "CI" })] },
        },
        [`api:GET /repos/me/fork/commits/${COMMIT}/check-runs`]: { json: { check_runs: [] } },
        [`api:GET /repos/me/fork/commits/${COMMIT}/status`]: { json: { statuses: [] } },
      }),
    })
    const result = run(
      fixture,
      bin,
      ["--test-clock", "pipeline", "watch", "--commit", COMMIT, "--timeout", "30", "--grace", "0"],
    ).json()
    assert.equal(result.ok, true, result.error?.message)
    assert.equal(result.result.state, "none")
    assert.deepEqual(result.result.missing, ["build"])
  })

  it("does not let a cancelled run mask a running required run", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        "api:GET /repos/me/fork/actions/runs": {
          json: {
            total_count: 2,
            workflow_runs: [
              runFixture({ id: 5, name: "ci/a", conclusion: "cancelled" }),
              runFixture({ id: 6, name: "ci/b", status: "in_progress", conclusion: null }),
            ],
          },
        },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "status", "--commit", COMMIT]).json()
    assert.equal(result.ok, true, result.error?.message)
    assert.equal(result.result.state, "running")
  })

  it("rejects a branch name in --commit", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: pipelineGh() })
    const result = run(fixture, bin, ["pipeline", "status", "--commit", "main"])
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "invalid-input")
    assert.equal(bin.ghLog().some((entry) => entry.request.startsWith("api:")), false)
  })

  it("rejects a watch timeout over thirty minutes", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: pipelineGh() })
    const result = run(fixture, bin, ["pipeline", "watch", "--commit", COMMIT, "--timeout", "31"])
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "invalid-input")
  })

  it("caps the user-facing excerpt at --lines and keeps the full log in the session temp root", () => {
    const fixture = forkFixture()
    const scratch = tempDir("codeops-repo-lines-")
    const lines = Array.from({ length: 5000 }, (_, index) => `line ${index}`)
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        "api:GET /repos/me/fork/actions/runs/70/jobs": {
          json: { total_count: 1, jobs: [jobFixture({ id: 1, name: "build" })] },
        },
        "api:GET /repos/me/fork/actions/jobs/1/logs": {
          stdout: lines.join("\n") + "\n",
        },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "logs", "70", "--failed", "--lines", "80"], {
      env: { CODEOPS_TMPDIR: scratch },
    }).json()
    assert.equal(result.ok, true, result.error?.message)
    assert.equal(result.result.jobs[0].lines.length, 80)
    assert.match(result.result.jobs[0].lines[79], /line 4999/)
    const full = readFileSync(result.result.fullLogPath, "utf8")
    assert.match(full, /line 4999/)
    assert.equal(result.result.fullLogPath.startsWith(scratch), true)
    assert.equal(statSync(result.result.fullLogPath).mode & 0o777, 0o600)
  })

  it("pages the failed-job listing before selecting the failed job", () => {
    const fixture = forkFixture()
    const firstPage = Array.from({ length: 100 }, (_, index) =>
      jobFixture({ id: index + 1, name: `ok-${index}`, conclusion: "success" }),
    )
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        "api:GET /repos/me/fork/actions/runs/71/jobs?page=1&per_page=100": {
          json: { total_count: 101, jobs: firstPage },
        },
        "api:GET /repos/me/fork/actions/runs/71/jobs?page=2&per_page=100": {
          json: { total_count: 101, jobs: [jobFixture({ id: 101, name: "late-failure" })] },
        },
        "api:GET /repos/me/fork/actions/jobs/101/logs": { stdout: "boom\n" },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "logs", "71", "--failed"]).json()
    assert.equal(result.ok, true, result.error?.message)
    assert.deepEqual(result.result.jobs.map((job) => job.name), ["late-failure"])
  })

  it("redacts an authorization bearer token and warns before the full-log write", () => {
    const fixture = forkFixture()
    const secret = "dGhpcyBpcyBhIHNlY3JldCB0b2tlbiBmb3IgdGVzdGluZw=="
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        "api:GET /repos/me/fork/actions/runs/72/jobs": {
          json: { total_count: 1, jobs: [jobFixture({ id: 1, name: "auth" })] },
        },
        "api:GET /repos/me/fork/actions/jobs/1/logs": {
          stdout: `Authorization: Bearer ${secret}\nnormal line\n`,
        },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "logs", "72", "--failed"]).json()
    assert.equal(result.ok, true, result.error?.message)
    assert.equal(result.result.secretTypes.includes("authorization-header"), true)
    assert.equal(result.result.jobs[0].lines.join("\n").includes(secret), false)
    const full = readFileSync(result.result.fullLogPath, "utf8")
    assert.equal(full.includes(secret), false)
    assert.match(result.warnings.join("\n"), /credentials; rotate/i)
  })
})

describe("CI watch review fixes", () => {
  it("resolves a required context from a job name and clears missing", () => {
    const fixture = forkFixture()
    const rule = {
      json: [
        {
          type: "required_status_checks",
          parameters: { required_status_checks: [{ context: "build" }] },
        },
      ],
    }
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        "api:GET /repos/me/fork/rules/branches/main": rule,
        "api:GET /repos/me/fork/branches/main/protection": fail("gh: HTTP 404: Not Found"),
        "api:GET /repos/me/fork/actions/runs": {
          json: { total_count: 1, workflow_runs: [runFixture({ id: 1, name: "CI" })] },
        },
        "api:GET /repos/me/fork/actions/runs/1/jobs": {
          json: { total_count: 1, jobs: [jobFixture({ id: 2, name: "build" })] },
        },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "status", "--commit", COMMIT]).json()
    assert.equal(result.ok, true, result.error?.message)
    assert.equal(result.result.state, "failure")
    assert.deepEqual(result.result.missing, [])
    assert.equal(result.result.runs.find((item) => item.name === "build").required, true)
  })

  it("rejects a grace longer than the timeout", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: pipelineGh() })
    const result = run(
      fixture,
      bin,
      ["pipeline", "watch", "--commit", COMMIT, "--timeout", "1", "--grace", "5"],
    )
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "invalid-input")
  })

  it("keeps the newest lines when the total excerpt cap is partly spent", () => {
    const fixture = forkFixture()
    const responses = {
      "api:GET /repos/me/fork/actions/runs/74/jobs": {
        json: {
          total_count: 3,
          jobs: [
            jobFixture({ id: 1, name: "job1" }),
            jobFixture({ id: 2, name: "job2" }),
            jobFixture({ id: 3, name: "job3" }),
          ],
        },
      },
    }
    for (let index = 1; index <= 3; index += 1) {
      const lines = Array.from({ length: 1000 }, (_, line) => `job${index} line ${line}`)
      responses[`api:GET /repos/me/fork/actions/jobs/${index}/logs`] = {
        stdout: lines.join("\n") + "\n",
      }
    }
    const bin = makeBin({ gitState: fixture.gitState, ghState: pipelineGh(responses) })
    const result = run(
      fixture,
      bin,
      ["pipeline", "logs", "74", "--failed", "--lines", "999"],
    ).json()
    assert.equal(result.ok, true, result.error?.message)
    assert.equal(result.result.jobs[2].lines.length, 2)
    assert.match(result.result.jobs[2].lines[1], /job3 line 999/)
  })

  it("warns when the pull-request association is unreadable", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        [`api:GET /repos/org/proj/commits/${COMMIT}/pulls`]: fail(
          "gh: HTTP 403: Resource not accessible",
        ),
        "api:GET /repos/me/fork/actions/runs": {
          json: { total_count: 1, workflow_runs: [runFixture({ id: 1, name: "CI" })] },
        },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "status", "--commit", COMMIT]).json()
    assert.equal(result.ok, true, result.error?.message)
    assert.equal(result.result.rulesRepository, "me/fork")
    assert.match(result.warnings.join("\n"), /pull-request association is not readable/)
  })
})

describe("CI watch acceptance fixes", () => {
  it("reports zero workflows without assuming there is no CI elsewhere", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        "api:GET /repos/me/fork/actions/workflows": {
          json: { total_count: 0, workflows: [] },
        },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "workflows"]).json()
    assert.equal(result.ok, true, result.error?.message)
    assert.equal(result.result.total, 0)
    assert.deepEqual(result.result.workflows, [])
  })

  it("uses the API default branch for a direct push on a feature branch", () => {
    const fixture = forkFixture({ branch: "feature/x" })
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        [`api:GET /repos/org/proj/commits/${COMMIT}/branches-where-head`]: {
          json: [{ name: "feature/x" }],
        },
        "api:GET /repos/me/fork/rules/branches/feature%2Fx": { json: [] },
        "api:GET /repos/me/fork/branches/feature%2Fx/protection": fail("gh: HTTP 404: Not Found"),
        "api:GET /repos/me/fork/actions/runs": {
          json: { total_count: 1, workflow_runs: [runFixture({ id: 1, name: "CI" })] },
        },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "status", "--commit", COMMIT]).json()
    assert.equal(result.ok, true, result.error?.message)
    assert.equal(result.result.branch, "feature/x")
    assert.equal(result.result.baseBranch, "main")
  })

  it("waits for a missing context while another required run is running", () => {
    const fixture = forkFixture()
    const rule = {
      json: [
        {
          type: "required_status_checks",
          parameters: { required_status_checks: [{ context: "build" }] },
        },
      ],
    }
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        "api:GET /repos/me/fork/rules/branches/main": rule,
        "api:GET /repos/me/fork/branches/main/protection": fail("gh: HTTP 404: Not Found"),
        "api:GET /repos/me/fork/actions/runs": {
          json: {
            total_count: 1,
            workflow_runs: [runFixture({ id: 1, name: "CI", status: "in_progress", conclusion: null })],
          },
        },
        [`api:GET /repos/me/fork/commits/${COMMIT}/check-runs`]: { json: { check_runs: [] } },
        [`api:GET /repos/me/fork/commits/${COMMIT}/status`]: { json: { statuses: [] } },
      }),
    })
    const result = run(
      fixture,
      bin,
      ["--test-clock", "pipeline", "watch", "--commit", COMMIT, "--timeout", "1", "--grace", "0"],
    ).json()
    assert.equal(result.ok, true, result.error?.message)
    assert.equal(result.result.state, "timed-out")
    assert.deepEqual(result.result.missing, ["build"])
  })

  it("marks a missing context uncertain when the evidence read is unreadable", () => {
    const fixture = forkFixture()
    const rule = {
      json: [
        {
          type: "required_status_checks",
          parameters: { required_status_checks: [{ context: "build" }] },
        },
      ],
    }
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        "api:GET /repos/me/fork/rules/branches/main": rule,
        "api:GET /repos/me/fork/branches/main/protection": fail("gh: HTTP 404: Not Found"),
        "api:GET /repos/me/fork/actions/runs": {
          json: { total_count: 1, workflow_runs: [runFixture({ id: 1, name: "CI" })] },
        },
        [`api:GET /repos/me/fork/commits/${COMMIT}/check-runs`]: fail(
          "gh: HTTP 403: Resource not accessible",
        ),
        [`api:GET /repos/me/fork/commits/${COMMIT}/status`]: { json: { statuses: [] } },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "status", "--commit", COMMIT]).json()
    assert.equal(result.ok, true, result.error?.message)
    assert.deepEqual(result.result.missing, ["build"])
    assert.equal(result.result.evidenceUnreadable, true)
    assert.match(result.warnings.join("\n"), /check runs are not readable/)
  })
})
