/**
 * Internal readiness and identity probes for repository scratch.
 * The helper preserves old, foreign and shared storage instead of deleting it by age.
 * @module tmp-hygiene.impl.test
 */
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import {
  existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  renameSync, rmSync, symlinkSync, utimesSync, writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { after, describe, it } from "node:test"
import {
  codeopsTmpRoot, ensureSessionTmpDir, sanitizeSessionId, sessionTmpDir, validateSessionTmpDir,
} from "./lib/tmp-hygiene.mjs"
import { fileURLToPath } from "node:url"

/** Owned external fixture roots, never consumer repositories. */
const created = []
after(() => {
  for (const root of created.splice(0)) rmSync(root, { recursive: true, force: true })
})

/** Create independent repository authority with no inherited Git redirects. */
function makeBase() {
  const root = mkdtempSync(join(process.env.CODEOPS_TMPDIR || tmpdir(), "codeops-tmp-hygiene-"))
  created.push(root)
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)))
  assert.equal(spawnSync("git", ["init", "--quiet"], { cwd: root, env }).status, 0)
  return { repositoryRoot: root }
}

describe("repository scratch readiness internals", () => {
  it("rejects a runtime redirected during the final Git query before creating a trace target", () => {
    const context = makeBase()
    const outside = makeBase().repositoryRoot
    const script = `
      import assert from "node:assert/strict";
      import child from "node:child_process";
      import { syncBuiltinESMExports } from "node:module";
      import { existsSync, renameSync, symlinkSync, readdirSync } from "node:fs";
      import { ensureSessionTmpDir } from ${JSON.stringify(new URL("./lib/tmp-hygiene.mjs", import.meta.url).href)};
      import { appendEffortTrace } from ${JSON.stringify(new URL("./lib/reasoning-effort.mjs", import.meta.url).href)};
      const context = ${JSON.stringify(context)};
      const outside = ${JSON.stringify(outside)};
      const dir = ensureSessionTmpDir("runtime-race", context);
      const original = child.spawnSync;
      let checks = 0;
      child.spawnSync = (...args) => {
        const result = original(...args);
        if (args[1][0] === "check-ignore" && args[1].at(-1) === "codeops/tmp/.gitignore" && ++checks === 3) {
          renameSync(dir, dir + "-retired");
          symlinkSync(outside, dir, "dir");
        }
        return result;
      };
      syncBuiltinESMExports();
      assert.equal(appendEffortTrace("runtime-race", { mapping: "probe" }, context), false);
      assert.equal(existsSync(outside + "/reasoning-effort-trace.jsonl"), false);
      assert.deepEqual(readdirSync(outside).sort(), [".git"]);
    `
    const result = spawnSync(process.execPath, ["--input-type=module", "-e", script], {
      encoding: "utf8", timeout: 15000, cwd: dirname(fileURLToPath(import.meta.url)),
    })
    assert.equal(result.status, 0, result.stderr)
  })

  it("places paths in the explicit worktree without creating storage during computation", () => {
    const context = makeBase()
    assert.equal(codeopsTmpRoot(context), join(context.repositoryRoot, "codeops", "tmp"))
    assert.equal(sessionTmpDir("ses_abc", context), join(codeopsTmpRoot(context), "ses_abc"))
    assert.equal(existsSync(codeopsTmpRoot(context)), false)
  })

  it("rejects unsafe or absent identifiers instead of rewriting their identity", () => {
    assert.equal(sanitizeSessionId("ses_abc-123"), "ses_abc-123")
    for (const id of ["../../etc/passwd", "a/b", "", undefined, ".."]) {
      assert.throws(() => sanitizeSessionId(id))
    }
  })

  it("lazily creates private storage and reuses only the runtime it established", () => {
    const context = makeBase()
    const dir = ensureSessionTmpDir("ses_create", context)
    assert.equal(dir, sessionTmpDir("ses_create", context))
    assert.ok(lstatSync(dir).isDirectory())
    writeFileSync(join(dir, "scratch.log"), "still in use\n")
    assert.equal(ensureSessionTmpDir("ses_create", context), dir)
    assert.equal(validateSessionTmpDir("ses_create", context), dir)
    assert.equal(readFileSync(join(dir, "scratch.log"), "utf8"), "still in use\n")
  })

  it("refuses to adopt a foreign runtime even when its ignore rule is valid", () => {
    const context = makeBase()
    const dir = sessionTmpDir("ses_foreign", context)
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dirname(dir), ".gitignore"), "*\n")
    writeFileSync(join(dir, "foreign"), "not created by this runtime\n")
    assert.throws(() => ensureSessionTmpDir("ses_foreign", context), /unavailable/)
    assert.deepEqual(readdirSync(dir), ["foreign"])
    assert.equal(readFileSync(join(dir, "foreign"), "utf8"), "not created by this runtime\n")
  })

  it("refuses a replaced directory without modifying either the old or replacement content", () => {
    const context = makeBase()
    const dir = ensureSessionTmpDir("ses_replaced", context)
    writeFileSync(join(dir, "old"), "original runtime\n")
    const retired = join(dirname(dir), "retired")
    renameSync(dir, retired)
    mkdirSync(dir)
    writeFileSync(join(dir, "new"), "foreign replacement\n")
    assert.throws(() => ensureSessionTmpDir("ses_replaced", context))
    assert.throws(() => validateSessionTmpDir("ses_replaced", context))
    assert.equal(readFileSync(join(retired, "old"), "utf8"), "original runtime\n")
    assert.equal(readFileSync(join(dir, "new"), "utf8"), "foreign replacement\n")
  })
})

describe("conservative runtime retention", () => {
  it("preserves fresh, old and current runtimes regardless of their age", () => {
    const context = makeBase()
    const dirs = ["ses_fresh", "ses_old", "ses_current"].map((id) => ensureSessionTmpDir(id, context))
    for (const dir of dirs) writeFileSync(join(dir, "owned"), "preserve\n")
    const old = new Date("2000-01-01T00:00:00Z")
    for (const dir of dirs.slice(1)) utimesSync(dir, old, old)
    ensureSessionTmpDir("ses_new", context)
    for (const dir of dirs) {
      assert.ok(existsSync(dir))
      assert.equal(readFileSync(join(dir, "owned"), "utf8"), "preserve\n")
    }
  })

  it("leaves foreign symlinks and ordinary root files alone", () => {
    const context = makeBase()
    const outside = makeBase().repositoryRoot
    const root = dirname(ensureSessionTmpDir("ses_current", context))
    writeFileSync(join(outside, "keep"), "outside\n")
    symlinkSync(outside, join(root, "ses_link"), "dir")
    writeFileSync(join(root, "not-a-dir.txt"), "keep\n")
    ensureSessionTmpDir("ses_new", context)
    assert.ok(lstatSync(join(root, "ses_link")).isSymbolicLink())
    assert.equal(readFileSync(join(outside, "keep"), "utf8"), "outside\n")
    assert.equal(readFileSync(join(root, "not-a-dir.txt"), "utf8"), "keep\n")
  })
})
