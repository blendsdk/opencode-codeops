/**
 * Subprocess capture guards for the adapter's shared test fixtures.
 * The existing issue specifications exercise real pagination; these cases
 * keep the capture budget bounded and preserve operating-system failures.
 */
import assert from "node:assert/strict"
import childProcess from "node:child_process"
import { syncBuiltinESMExports } from "node:module"
import { join } from "node:path"
import { describe, it } from "node:test"

import { makeRepo, run } from "./codeops_repo_fixtures.mjs"

describe("adapter fixture subprocess capture", () => {
  it("should reserve a bounded buffer larger than the full pagination response", (t) => {
    const fixture = makeRepo()
    // Stub only the operating-system process boundary; the fixture still builds its real argv/options.
    t.mock.method(childProcess, "spawnSync", (_command, _args, options) => {
      assert.ok(Number.isInteger(options.maxBuffer), "capture capacity must be explicit")
      assert.ok(options.maxBuffer >= 2 * 1024 * 1024, "full issue JSON exceeds Node's default 1 MiB")
      assert.ok(options.maxBuffer <= 8 * 1024 * 1024, "fixture output must remain bounded")
      return { status: 0, stdout: '{"ok":true}', stderr: "" }
    })
    syncBuiltinESMExports()
    t.after(() => {
      t.mock.restoreAll()
      syncBuiltinESMExports()
    })

    const result = run(fixture, { bin: fixture.repo, env: {} }, ["issue", "list", "--full"])
    assert.equal(result.status, 0)
    assert.deepEqual(result.json(), { ok: true })
  })

  it("should throw the original capture failure instead of parsing partial JSON", (t) => {
    const fixture = makeRepo()
    const failure = Object.assign(new Error("spawnSync ENOBUFS"), { code: "ENOBUFS" })
    t.mock.method(childProcess, "spawnSync", () => ({
      error: failure, status: null, stdout: '{"partial":', stderr: "",
    }))
    syncBuiltinESMExports()
    t.after(() => {
      t.mock.restoreAll()
      syncBuiltinESMExports()
    })

    assert.throws(() => run(fixture, { bin: fixture.repo, env: {} }, ["issue", "list"]),
      (error) => error === failure)
  })

  it("should surface a real missing-working-directory spawn error immediately", () => {
    const fixture = makeRepo()
    assert.throws(() => run(fixture, { bin: fixture.repo, env: {} }, ["detect"], {
      cwd: join(fixture.repo, "missing"),
    }), { code: "ENOENT" })
  })
})
