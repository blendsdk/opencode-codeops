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
} from "./codeops_repo_fixtures.mjs"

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
        "api:GET /repos/org/proj/actions/runs": { json: { total_count: 6, workflow_runs: runs } },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "list", "--commit", "abc1234"]).json()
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
        "api:GET /repos/org/proj/actions/runs": runs,
        "api:GET /repos/org/proj/rules/branches/main": fail("gh: HTTP 403: Resource not accessible"),
        "api:GET /repos/org/proj/branches/main/protection": fail("gh: HTTP 404: Not Found"),
      }),
    })
    const unknown = run(fixture, unknownBin, ["pipeline", "status", "--commit", "abc1234"]).json()
    assert.equal(unknown.result.required, "unknown")
    assert.equal(unknown.result.state, "success")

    const allBin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        "api:GET /repos/org/proj/actions/runs": runs,
        "api:GET /repos/org/proj/branches/main/protection": fail("gh: HTTP 404: Not Found"),
      }),
    })
    const all = run(fixture, allBin, ["pipeline", "status", "--commit", "abc1234"]).json()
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
        "api:GET /repos/org/proj/actions/runs": runs,
        "api:GET /repos/org/proj/rules/branches/main": rule,
        "api:GET /repos/org/proj/branches/main/protection": fail("gh: HTTP 404: Not Found"),
      }),
    })
    const missing = run(fixture, missingBin, ["pipeline", "status", "--commit", "abc1234"]).json()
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
        "api:GET /repos/org/proj/actions/runs": bothRuns,
        "api:GET /repos/org/proj/rules/branches/main": bothRule,
        "api:GET /repos/org/proj/branches/main/protection": fail("gh: HTTP 404: Not Found"),
      }),
    })
    const both = run(fixture, bothBin, ["pipeline", "status", "--commit", "abc1234"]).json()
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
        "api:GET /repos/org/proj/rules/branches/main": rule,
        "api:GET /repos/org/proj/branches/main/protection": fail("gh: HTTP 404: Not Found"),
        "api:GET /repos/org/proj/actions/runs": {
          json: { total_count: 1, workflow_runs: [runFixture({ id: 1, name: "CI" })] },
        },
        "api:GET /repos/org/proj/commits/abc1234/check-runs": {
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
        "api:GET /repos/org/proj/commits/abc1234/status": { json: { statuses: [] } },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "status", "--commit", "abc1234"]).json()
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
        "api:GET /repos/org/proj/rules/branches/main": rule,
        "api:GET /repos/org/proj/branches/main/protection": fail("gh: HTTP 404: Not Found"),
        "api:GET /repos/org/proj/actions/runs": {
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
        "api:GET /repos/org/proj/commits/abc1234/check-runs": { json: { check_runs: [] } },
        "api:GET /repos/org/proj/commits/abc1234/status": { json: { statuses: [] } },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "status", "--commit", "abc1234"]).json()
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
      "api:GET /repos/org/proj/commits/abc1234/pulls": {
        json: [
          { base: { ref: "develop", repo: { full_name: "org/proj" } } },
          { base: { ref: "main", repo: { full_name: "evil/fork" } } },
        ],
      },
      "api:GET /repos/org/proj/rules/branches/develop": rule("ci/base"),
      "api:GET /repos/org/proj/rules/branches/main": rule("ci/head"),
      "api:GET /repos/org/proj/branches/develop/protection": fail("gh: HTTP 404: Not Found"),
      "api:GET /repos/org/proj/actions/runs": {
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
    const result = run(fixture, bin, ["pipeline", "status", "--commit", "abc1234"]).json()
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
        "api:GET /repos/org/proj/commits/abc1234/pulls": {
          json: [{ base: { ref: "main", repo: { full_name: "evil/fork" } } }],
        },
        "api:GET /repos/org/proj/commits/abc1234/branches-where-head": {
          json: [{ name: "feature/x" }],
        },
        "api:GET /repos/org/proj/rules/branches/feature%2Fx": rule("ci/feature"),
        "api:GET /repos/org/proj/branches/feature%2Fx/protection": fail("gh: HTTP 404: Not Found"),
        "api:GET /repos/org/proj/actions/runs": {
          json: { total_count: 1, workflow_runs: [runFixture({ id: 3, name: "ci/feature" })] },
        },
      }),
    })
    const third = run(fixture, thirdBin, ["pipeline", "status", "--commit", "abc1234"]).json()
    assert.equal(third.result.required, "rules")
    assert.equal(third.result.runs.find((item) => item.name === "ci/feature").required, true)
  })

  it("should time out a watch with partial statuses", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: pipelineGh({
        "api:GET /repos/org/proj/actions/runs": {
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
      ["--test-clock", "pipeline", "watch", "--commit", "abc1234", "--timeout", "1"],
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
        "api:GET /repos/org/proj/actions/runs": {
          json: {
            total_count: 300,
            workflow_runs: Array.from({ length: 300 }, (_, index) =>
              runFixture({ id: index + 1, name: `run-${index}` }),
            ),
          },
        },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "list", "--commit", "abc1234"]).json().result
    assert.equal(result.runs.length, 200)
    assert.equal(result.truncated, true)
  })

  it("should sanitize and cap failed job logs", () => {
    const fixture = forkFixture()
    const scratch = tempDir("codeops-repo-logs-")
    const token = "ghp_ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
    const responses = {
      "api:GET /repos/org/proj/actions/runs/55/jobs": {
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
      responses[`api:GET /repos/org/proj/actions/jobs/${index}/logs`] = {
        stdout: lines.join("\n") + "\n",
      }
    }
    const bin = makeBin({ gitState: fixture.gitState, ghState: pipelineGh(responses) })
    const result = run(fixture, bin, ["pipeline", "logs", "55", "--failed"], {
      CODEOPS_TMPDIR: scratch,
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
        "api:GET /repos/org/proj/actions/runs/56/jobs": {
          json: { total_count: 1, jobs: [jobFixture({ id: 1, name: "job-zip" })] },
        },
        "api:GET /repos/org/proj/actions/jobs/1/logs": { base64: SAMPLE_ZIP },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "logs", "56", "--failed"], {
      CODEOPS_TMPDIR: scratch,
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
        "api:GET /repos/org/proj/actions/runs/57/jobs": {
          json: { total_count: 1, jobs: [jobFixture({ id: 1, name: "job" })] },
        },
        "api:GET /repos/org/proj/actions/jobs/1/logs": { base64: TRAVERSAL_ZIP },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "logs", "57", "--failed"], {
      CODEOPS_TMPDIR: scratch,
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
        "api:GET /repos/org/proj/actions/runs/58/jobs": {
          json: { total_count: 1, jobs: [jobFixture({ id: 1, name: "job" })] },
        },
        "api:GET /repos/org/proj/actions/jobs/1/logs": {
          stdout: "-----BEGIN RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEA\n",
        },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "logs", "58", "--failed"], {
      CODEOPS_TMPDIR: scratch,
    })
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "cli-error")
    assert.match(result.json().warnings.join("\n"), /private-key/)
    assert.deepEqual(readdirSync(scratch), [])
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
        "api:GET /repos/org/proj/rules/branches/main": rule,
        "api:GET /repos/org/proj/branches/main/protection": fail("gh: HTTP 404: Not Found"),
        "api:GET /repos/org/proj/actions/runs": {
          json: {
            total_count: 200,
            workflow_runs: Array.from({ length: 200 }, (_, index) =>
              runFixture({ id: index + 1, name: `run-${index}` }),
            ),
          },
        },
        "api:GET /repos/org/proj/commits/abc1234/check-runs": {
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
        "api:GET /repos/org/proj/commits/abc1234/status": { json: { statuses: [] } },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "status", "--commit", "abc1234"]).json()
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
        "api:GET /repos/org/proj/actions/runs/62/jobs": {
          json: {
            total_count: 1,
            jobs: [jobFixture({ id: 1, name: "clean\u001b]52;c;ZXZpbA==\u0007\u202e" })],
          },
        },
        "api:GET /repos/org/proj/actions/jobs/1/logs": {
          stdout: `password=\u001b[0m"S3cr3tValue"\nghp_ABCDEFG\u001b[31mHIJKLMNOPQRSTUVWXYZ0123456789\rFAILED\n`,
        },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "logs", "62", "--failed"], {
      CODEOPS_TMPDIR: scratch,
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
        "api:GET /repos/org/proj/actions/runs/59/jobs": {
          json: { total_count: 1, jobs: [jobFixture({ id: 1, name: "job" })] },
        },
        "api:GET /repos/org/proj/actions/jobs/1/logs": {
          stdout: "\u001b[31mred\u001b[0m\u0007 line\n",
        },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "logs", "59", "--failed"], {
      CODEOPS_TMPDIR: tempDir("codeops-repo-ansi-"),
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
        "api:GET /repos/org/proj/actions/runs": { json: { workflow_runs: [] }, delay: 3 },
      }),
    })
    const result = run(fixture, bin, ["--test-clock", "pipeline", "list", "--commit", "abc1234"], {
      CODEOPS_REPO_TEST_TIMEOUT: "1.0",
    })
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "cli-error")
  })
})
