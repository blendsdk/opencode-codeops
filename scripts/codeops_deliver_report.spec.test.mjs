/**
 * Specification tests for `codeops_deliver.py report`.
 *
 * Covers outcome lines, status-body fields/order, parked null status, fixed
 * reason catalog validation, dirty-tree-other substitution, malformed inputs,
 * and near-limit status bodies through the framed adapter payload reader.
 *
 * This is the specification oracle: a failing case means the helper is
 * wrong, never the test.
 *
 * @module codeops_deliver_report.spec.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { after, describe, it } from "node:test"
import { fileURLToPath } from "node:url"

import { forkFixture, githubGh, issueFixture, makeBin, ok, run } from "./codeops_repo_fixtures.mjs"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const HELPER = join(ROOT, "scripts", "codeops_deliver.py")
const TMP_BASE = process.env.CODEOPS_TMPDIR || tmpdir()
const roots = []

after(() => {
  while (roots.length > 0) rmSync(roots.pop(), { recursive: true, force: true })
})

function report(args) {
  const result = spawnSync("python3", [HELPER, "report", ...args], { encoding: "utf8" })
  let json = null
  try {
    json = JSON.parse(result.stdout)
  } catch {
    json = null
  }
  return { ...result, json }
}

const CATALOG = {
  verified: "delivery verified and pushed",
  "already-done": "already complete",
  "follow-up-complete": "delivery complete; follow-up finished",
  "questions-open": "questions parked on the issue",
  "answers-waiting": "waiting for trusted answers",
  "repo-disabled": "repository integration is off; run setup-repo first",
  "provider-unavailable": "no supported hosting provider was detected",
  "unsupported-host": "hosting provider is not supported",
  "cli-unavailable": "the gh CLI is unavailable",
  "rate-limited": "tracker rate limit reached",
  "adapter-error": "tracker request failed",
  "timeout-unknown": "tracker mutation timed out with unknown outcome",
  "issue-missing": "issue not found",
  "issue-closed": "issue is closed",
  "issue-pull-request": "issue reference is a pull request",
  "issue-security-marked": "issue is security-marked",
  "issue-assigned-other": "issue is assigned to another account",
  "account-unavailable": "running account identity is unavailable",
  "blocked-by-open": "blocked by an open issue",
  "relation-unreadable": "issue dependency relation is unreadable",
  "comments-truncated": "issue comment read is truncated",
  "base-unavailable": "base branch is missing or unreadable",
  "branch-unavailable": "issue branch is missing or unreadable",
  "branch-behind-remote": "branch is behind remote",
  "branch-diverged": "branch diverged from remote",
  "dirty-tree": "dirty tree; commit or stash first",
  "no-deliver-plan": "no deliver plan for this issue",
  "multiple-plans": "multiple deliver plans match this issue",
  "invalid-register": "deliver register is malformed",
  "invalid-state": "repository state is invalid for this run",
  "invalid-input": "run input is invalid",
  "comment-too-large": "rendered comment exceeds the size limit",
  "foreign-author": "branch contains commits by another author",
  "feature-required": "feature required in nested layout",
  "preflight-blocked": "preflight is blocked",
  "preflight-finding": "preflight needs a user ruling",
  "preflight-iteration-bound": "preflight iteration limit reached",
  "ci-red": "CI is red or paused after the automatic fix",
  "ci-watch-active": "CI watch is still active",
  "merge-conflict": "merge conflict",
  "hook-failed": "commit hook failed",
  "credentials-unavailable": "credentials are unavailable",
  "permission-denied": "permission denied for a required action",
  "follow-up-failed": "follow-up failed; delivery is pushed",
  "security-question": "security question cannot be parked on this repository",
  "user-cancelled": "user ended the interactive run",
  "verify-unavailable": "verification command is unavailable",
  "blocked-task": "plan has an unresolved blocked task",
}

const SHA1 = "a".repeat(40)
const SHA2 = "b".repeat(64)

describe("ST-26 outcome lines and status bodies", () => {
  it("should render done and stopped outcome lines with ordered status fields", () => {
    const done = report([
      "--issue", "12", "--outcome", "done", "--reason-code", "verified",
      "--branch", "codeops/issue-12", "--commits", `${SHA1},${SHA2}`, "--verification", "pass",
    ])
    assert.equal(done.status, 0, done.stdout + done.stderr)
    assert.equal(done.json.outcomeLine, "CODEOPS-DELIVER #12: done — delivery verified and pushed")
    assert.equal(done.json.statusBody, [
      "<!-- codeops:deliver-status v1 -->",
      "outcome: done",
      "branch: codeops/issue-12",
      `commits: ${SHA1}, ${SHA2}`,
      "verification: pass",
      "reason: delivery verified and pushed",
    ].join("\n"))

    const stopped = report([
      "--issue", "7", "--outcome", "stopped", "--reason-code", "ci-red",
    ])
    assert.equal(stopped.status, 0, stopped.stdout)
    assert.equal(stopped.json.outcomeLine, "CODEOPS-DELIVER #7: stopped — CI is red or paused after the automatic fix")
    assert.equal(stopped.json.statusBody, [
      "<!-- codeops:deliver-status v1 -->",
      "outcome: stopped",
      "branch: none",
      "commits: none",
      "verification: not run",
      "reason: CI is red or paused after the automatic fix",
    ].join("\n"))
  })

  it("should omit the status body for parked outcomes", () => {
    const parked = report([
      "--issue", "12", "--outcome", "parked", "--reason-code", "questions-open",
      "--branch", "codeops/issue-12", "--commits", "none", "--verification", "pass",
    ])
    assert.equal(parked.status, 0, parked.stdout)
    assert.equal(parked.json.outcomeLine, "CODEOPS-DELIVER #12: parked — questions parked on the issue")
    assert.equal(parked.json.statusBody, null)
  })

  it("should validate the full reason catalog and keep every reason within 120 characters", () => {
    for (const [code, text] of Object.entries(CATALOG)) {
      const result = report(["--issue", "12", "--outcome", "done", "--reason-code", code])
      assert.equal(result.status, 0, `${code}: ${result.stdout}`)
      assert.equal(result.json.outcomeLine, `CODEOPS-DELIVER #12: done — ${text}`)
      const reason = result.json.outcomeLine.split(" — ")[1]
      assert.ok(reason.length <= 120, `${code}: reason exceeds 120`)
    }
    const dirty = report([
      "--issue", "12", "--outcome", "stopped", "--reason-code", "dirty-tree-other", "--issue-ref", "7",
    ])
    assert.equal(dirty.status, 0, dirty.stdout)
    assert.equal(dirty.json.outcomeLine, "CODEOPS-DELIVER #12: stopped — dirty tree from #7; rerun #7 first")
    assert.match(dirty.json.statusBody, /reason: dirty tree from #7; rerun #7 first$/)
  })
})

describe("ST-26 validation and framed status body acceptance", () => {
  it("should reject invalid reason codes, issues, refs, commits, verification, and issue-ref usage", () => {
    const cases = [
      ["--issue", "0", "--outcome", "done", "--reason-code", "verified"],
      ["--issue", "abc", "--outcome", "done", "--reason-code", "verified"],
      ["--issue", "12", "--outcome", "done", "--reason-code", "not-a-code"],
      ["--issue", "12", "--outcome", "done", "--reason-code", "verified", "--branch", "bad:ref"],
      ["--issue", "12", "--outcome", "done", "--reason-code", "verified", "--branch", "line\nbreak"],
      ["--issue", "12", "--outcome", "done", "--reason-code", "verified", "--commits", "abc123"],
      ["--issue", "12", "--outcome", "done", "--reason-code", "verified", "--commits", `${SHA1},`],
      ["--issue", "12", "--outcome", "done", "--reason-code", "verified", "--verification", "maybe"],
      ["--issue", "12", "--outcome", "parked", "--reason-code", "questions-open", "--issue-ref", "7"],
      ["--issue", "12", "--outcome", "stopped", "--reason-code", "dirty-tree-other"],
      ["--issue", "12", "--outcome", "stopped", "--reason-code", "dirty-tree-other", "--issue-ref", "0"],
      ["--issue", "12", "--outcome", "stopped", "--reason-code", "dirty-tree-other", "--issue-ref", "#7"],
    ]
    for (const args of cases) {
      const result = report(args)
      assert.equal(result.status, 1, args.join(" "))
      assert.equal(result.json.ok, false, args.join(" "))
      assert.equal(result.json.code, "invalid-input", args.join(" "))
    }
  })

  it("should accept a near-limit status body through the adapter framed payload reader", () => {
    const makeShas = (count) =>
      Array.from({ length: count }, (_, index) => "a".repeat(60) + index.toString(16).padStart(4, "0"))
    let count = 800
    let statusBody = ""
    while (true) {
      const shas = makeShas(count)
      const result = report([
        "--issue", "12", "--outcome", "done", "--reason-code", "verified",
        "--commits", shas.join(","), "--verification", "pass",
      ])
      if (result.status === 1) break
      statusBody = result.json.statusBody
      if (statusBody.length >= 59960) break
      count += 1
    }
    assert.ok(statusBody.length <= 60000 && statusBody.length >= 59960, `length ${statusBody.length}`)
    const payloadText = JSON.stringify({ body: statusBody })
    assert.ok(payloadText.length > 60000, "framing must exceed the old raw limit")
    const payload = join(mkdtempSync(join(TMP_BASE, "codeops-deliver-report-")), "payload.json")
    roots.push(dirname(payload))
    writeFileSync(payload, payloadText, "utf8")
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues/7": ok(issueFixture({ number: 7 })),
        "api:GET /repos/org/proj/issues/7/comments": ok([]),
      }),
    })
    const posted = run(fixture, bin, ["issue", "comment", "7", "--payload", payload])
    assert.equal(posted.status, 0, posted.stdout)
    assert.equal(posted.json().result.changed, true)
    assert.ok(bin.ghLog().find((entry) => entry.key === "issue comment").bodyFile.startsWith(statusBody))
  })
})
