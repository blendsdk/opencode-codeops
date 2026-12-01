/**
 * Implementation tests for `scripts/codeops_config.py`.
 *
 * These cases cover internals and error paths the specification tests do not
 * pin: tokenizer edges that must not confuse a value with the real member,
 * insertion formatting, the JSON error envelope for filesystem failures, and
 * the Python 3.8 compatibility guard.
 *
 * @module codeops_config.impl.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { after, describe, it } from "node:test"
import { fileURLToPath } from "node:url"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const SCRIPT = join(ROOT, "scripts", "codeops_config.py")
const TMP_BASE = process.env.CODEOPS_TMPDIR || tmpdir()
const PYTHON = spawnSync("python3", ["-c", "import sys; print(sys.executable)"], {
  encoding: "utf8",
}).stdout.trim()
const IS_ROOT = process.getuid?.() === 0

/** Throwaway directories created by this suite; removed afterward. */
const fixtures = []

after(() => {
  while (fixtures.length > 0) {
    const directory = fixtures.pop()
    try {
      chmodSync(join(directory, "codeops"), 0o755)
    } catch {
      // The directory may not exist or may already be writable.
    }
    rmSync(directory, { recursive: true, force: true })
  }
})

/**
 * Create a throwaway Git repository with the given config text.
 *
 * @param {string} [text] - `codeops/codeops.json` text.
 * @returns {string} Repository root.
 */
function gitRepo(text) {
  const repo = mkdtempSync(join(TMP_BASE, "codeops-config-impl-"))
  fixtures.push(repo)
  const init = spawnSync("git", ["init", "--quiet"], { cwd: repo, encoding: "utf8" })
  assert.equal(init.status, 0, init.stderr)
  mkdirSync(join(repo, "codeops"), { recursive: true })
  if (text !== undefined) {
    writeFileSync(join(repo, "codeops", "codeops.json"), text, "utf8")
  }
  return repo
}

/** The complete repo section used by these cases. */
const REPO = {
  enabled: true,
  provider: "github",
  labels: {
    bug: "bug",
    gap: "enhancement",
    "tech-debt": "tech-debt",
    task: "task",
    provenance: "codeops",
  },
}

/**
 * Write a payload file outside the repository.
 *
 * @param {object} payload - Payload object.
 * @returns {string} Payload path.
 */
function payloadFile(payload) {
  const directory = mkdtempSync(join(TMP_BASE, "codeops-config-impl-payload-"))
  fixtures.push(directory)
  const path = join(directory, "payload.json")
  writeFileSync(path, JSON.stringify(payload, null, 2) + "\n", "utf8")
  return path
}

/**
 * Run the helper once.
 *
 * @param {string} repo - Working directory.
 * @param {string[]} args - Helper arguments.
 * @returns {import("node:child_process").SpawnSyncReturns<string>} The result.
 */
function run(repo, args) {
  return spawnSync(PYTHON, [SCRIPT, ...args], { cwd: repo, encoding: "utf8" })
}

describe("codeops_config.py tokenizer edges", () => {
  it("ST-17 — replaces an escaped top-level repo key without duplicating it", () => {
    const original = '{\n    "schema": 1,\n    "mode": "strict",\n    "artifacts": {"layout": "flat", "root": "."},\n    "\\u0072epo": {"enabled": false}\n}\n'
    const repo = gitRepo(original)
    const result = run(repo, ["write-repo", "--root", ".", "--payload", payloadFile({ ...REPO, pinDashboard: true })])
    assert.equal(result.status, 0, result.stderr)
    const text = readFileSync(join(repo, "codeops", "codeops.json"), "utf8")
    const parsed = JSON.parse(text)
    assert.equal(parsed.repo.enabled, true)
    assert.equal(parsed.repo.pinDashboard, true)
    assert.equal((text.match(/"enabled"/g) || []).length, 1)
    assert.match(text, /"\\u0072epo":/)
  })

  it("ST-17 — ignores a repo substring in another value", () => {
    const repo = gitRepo(
      JSON.stringify(
        {
          schema: 1,
          mode: "strict",
          artifacts: { layout: "flat", root: "." },
          routing: { roles: { executor: { model: "repo-tool" } } },
          repo: { ...REPO, pinDashboard: false },
        },
        null,
        4,
      ) + "\n",
    )
    const result = run(repo, ["write-repo", "--root", ".", "--payload", payloadFile({ ...REPO, pinDashboard: true })])
    assert.equal(result.status, 0, result.stderr)
    const parsed = JSON.parse(readFileSync(join(repo, "codeops", "codeops.json"), "utf8"))
    assert.deepEqual(parsed.routing, { roles: { executor: { model: "repo-tool" } } })
    assert.equal(parsed.repo.pinDashboard, true)
  })

  it("ST-17 — rejects a duplicate top-level key that is not repo", () => {
    const duplicate =
      '{\n  "schema": 1,\n  "mode": "strict",\n  "mode": "adaptive",\n  "artifacts": {"layout": "flat", "root": "."}\n}\n'
    const repo = gitRepo(duplicate)
    for (const args of [
      ["validate", "--root", "."],
      ["write-repo", "--root", ".", "--payload", payloadFile(REPO)],
    ]) {
      const result = run(repo, args)
      assert.equal(result.status, 1, args[0])
      const value = JSON.parse(result.stdout)
      assert.equal(value.ok, false)
      assert.match(value.errors.join(" "), /duplicate "mode" key/)
    }
    assert.equal(readFileSync(join(repo, "codeops", "codeops.json"), "utf8"), duplicate)
  })

  it("ST-17 — the scanner ignores a nested repo key", () => {
    const snippet = [
      "import json, sys",
      `sys.path.insert(0, ${JSON.stringify(join(ROOT, "scripts"))})`,
      "import codeops_config as helper",
      'text = json.dumps({"note": "repo: is a word", "nested": {"repo": 1}, "repo": {"enabled": True}})',
      "span = helper._repo_span(text)",
      "assert json.loads(text[span[1]:span[2]]) == {'enabled': True}",
      "print('ok')",
    ].join("\n")
    const result = spawnSync(PYTHON, ["-c", snippet], { encoding: "utf8" })
    assert.equal(result.status, 0, result.stderr)
    assert.equal(result.stdout.trim(), "ok")
  })

  it("ST-17 — inserts the member with the file's 4-space indentation", () => {
    const original = '{\n    "schema": 1,\n    "mode": "strict",\n    "artifacts": {"layout": "flat", "root": "."}\n}\n'
    const repo = gitRepo(original)
    const result = run(repo, ["write-repo", "--root", ".", "--payload", payloadFile(REPO)])
    assert.equal(result.status, 0, result.stderr)
    const text = readFileSync(join(repo, "codeops", "codeops.json"), "utf8")
    const prefix = original.slice(0, original.lastIndexOf("}")).trimEnd()
    assert.ok(text.startsWith(prefix + ","))
    assert.match(text, /\n {4}"repo": \{\n {8}"enabled": true/)
    assert.equal(JSON.parse(text).repo.enabled, true)
  })
})

describe("codeops_config.py error envelope", () => {
  it("ST-17 — reports a non-UTF-8 config as JSON, not a traceback", () => {
    const repo = gitRepo()
    writeFileSync(join(repo, "codeops", "codeops.json"), Buffer.from([0x7b, 0xff, 0x7d]))
    const result = run(repo, ["write-repo", "--root", ".", "--payload", payloadFile(REPO)])
    assert.equal(result.status, 1)
    const value = JSON.parse(result.stdout)
    assert.equal(value.ok, false)
    assert.ok(value.errors.length > 0)
    assert.doesNotMatch(result.stderr, /Traceback/)
  })

  it("ST-17 — rejects a payload that is not a regular file or is too large", () => {
    const repo = gitRepo("{\n  \"schema\": 1,\n  \"mode\": \"strict\",\n  \"artifacts\": {\"layout\": \"flat\", \"root\": \".\"},\n  \"repo\": " + JSON.stringify(REPO) + "\n}\n")
    const directoryPayload = mkdtempSync(join(TMP_BASE, "codeops-config-impl-dir-"))
    fixtures.push(directoryPayload)
    const notRegular = run(repo, ["write-repo", "--root", ".", "--payload", directoryPayload])
    assert.equal(notRegular.status, 1)
    assert.match(JSON.parse(notRegular.stdout).errors.join(" "), /regular file/)

    const oversized = join(directoryPayload, "big.json")
    writeFileSync(oversized, "x".repeat(1024 * 1024 + 1), "utf8")
    const tooLarge = run(repo, ["write-repo", "--root", ".", "--payload", oversized])
    assert.equal(tooLarge.status, 1)
    assert.match(JSON.parse(tooLarge.stdout).errors.join(" "), /too large/)
  })

  it("ST-17 — consent get fails closed through a symlinked repo directory", () => {
    const repo = gitRepo("{\n  \"schema\": 1,\n  \"mode\": \"strict\",\n  \"artifacts\": {\"layout\": \"flat\", \"root\": \".\"},\n  \"repo\": " + JSON.stringify(REPO) + "\n}\n")
    const dataDirectory = mkdtempSync(join(TMP_BASE, "codeops-config-impl-consent-"))
    fixtures.push(dataDirectory)
    const target = mkdtempSync(join(TMP_BASE, "codeops-config-impl-consent-target-"))
    fixtures.push(target)
    const stored = join(target, "auto-create.json")
    writeFileSync(stored, JSON.stringify({ version: 1, autoCreate: { "github.com/acme/shop": true } }) + "\n", "utf8")
    chmodSync(stored, 0o600)
    symlinkSync(target, join(dataDirectory, "repo"))
    const result = spawnSync(
      PYTHON,
      [SCRIPT, "consent", "get", "--root", ".", "--host", "github.com", "--owner", "acme", "--name", "shop"],
      { cwd: repo, encoding: "utf8", env: { ...process.env, CODEOPS_DATA_DIR: dataDirectory } },
    )
    assert.equal(result.status, 1)
    assert.equal(JSON.parse(result.stdout).ok, false)
  })

  it("ST-17 — reports an unreadable config as JSON, not a traceback", { skip: IS_ROOT }, () => {
    const repo = gitRepo("{\n  \"schema\": 1\n}\n")
    chmodSync(join(repo, "codeops", "codeops.json"), 0o000)
    try {
      const result = run(repo, ["read", "--root", "."])
      assert.equal(result.status, 1)
      const value = JSON.parse(result.stdout)
      assert.equal(value.ok, false)
      assert.ok(value.errors.length > 0)
      assert.doesNotMatch(result.stderr, /Traceback/)
    } finally {
      chmodSync(join(repo, "codeops", "codeops.json"), 0o644)
    }
  })

  it("ST-17 — reports an unwritable directory and leaves no temporary file", { skip: IS_ROOT }, () => {
    const repo = gitRepo("{\n  \"schema\": 1,\n  \"mode\": \"strict\",\n  \"artifacts\": {\"layout\": \"flat\", \"root\": \".\"},\n  \"repo\": " + JSON.stringify(REPO) + "\n}\n")
    chmodSync(join(repo, "codeops"), 0o555)
    try {
      const result = run(repo, ["write-repo", "--root", ".", "--payload", payloadFile({ ...REPO, pinDashboard: true })])
      assert.equal(result.status, 1)
      const value = JSON.parse(result.stdout)
      assert.equal(value.ok, false)
      assert.doesNotMatch(result.stderr, /Traceback/)
      assert.deepEqual(readdirSync(join(repo, "codeops")), ["codeops.json"])
    } finally {
      chmodSync(join(repo, "codeops"), 0o755)
    }
  })
})

describe("codeops_config.py compatibility", () => {
  it("ST-17 — avoids Python 3.9+ APIs and defines no second schema validator", () => {
    const source = readFileSync(SCRIPT, "utf8")
    for (const forbidden of ["removeprefix(", "removesuffix(", "is_relative_to(", "zoneinfo"]) {
      assert.ok(!source.includes(forbidden), `the helper must not use ${forbidden}`)
    }
    assert.match(source, /from codeops_repo import HOST_PATTERN, load_config, normalize_host, validate_config/)
    assert.doesNotMatch(source, /def _validate_schema/)
    assert.ok(!existsSync(join(ROOT, "scripts", "codeops_config.pyc")))
  })

  it("ST-17 — the host pattern and the committed schema stay in step", () => {
    const snippet = [
      "import json, sys",
      `sys.path.insert(0, ${JSON.stringify(join(ROOT, "scripts"))})`,
      "import codeops_repo as adapter",
      `schema = json.load(open(${JSON.stringify(join(ROOT, "schemas", "codeops-config.schema.json"))}))`,
      'assert adapter.HOST_PATTERN.pattern == schema["properties"]["repo"]["properties"]["host"]["pattern"]',
      "print('ok')",
    ].join("\n")
    const result = spawnSync(PYTHON, ["-c", snippet], { encoding: "utf8" })
    assert.equal(result.status, 0, result.stderr)
    assert.equal(result.stdout.trim(), "ok")
  })

  it("ST-17 — rejects an unknown schema type instead of disabling the check", () => {
    const snippet = [
      "import sys",
      `sys.path.insert(0, ${JSON.stringify(join(ROOT, "scripts"))})`,
      "import codeops_repo as adapter",
      'errors = adapter._validate_schema("x", {"type": "booleen"}, "")',
      'assert any("unsupported type booleen" in error for error in errors), errors',
      'assert adapter._matches_type(1, "booleen") is False',
      "print('ok')",
    ].join("\n")
    const result = spawnSync(PYTHON, ["-c", snippet], { encoding: "utf8" })
    assert.equal(result.status, 0, result.stderr)
    assert.equal(result.stdout.trim(), "ok")
  })
})
