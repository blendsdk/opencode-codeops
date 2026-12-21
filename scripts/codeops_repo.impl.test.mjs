/**
 * Implementation tests for `scripts/codeops_repo.py`.
 *
 * These cases cover internals and edge conditions that the specification suite
 * intentionally leaves open: the timeout seam, the argument-list contract, host
 * pinning on provider subcommands, the closed schema subset, result shapes, the
 * entropy boundary, and temporary-file cleanup. They still drive the real
 * command line against fake `gh` and `git` executables.
 *
 * @module codeops_repo.impl.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { after, describe, it } from "node:test"
import { fileURLToPath } from "node:url"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const SCRIPT = join(ROOT, "scripts", "codeops_repo.py")
const TMP_BASE = process.env.CODEOPS_TMPDIR || tmpdir()
const PYTHON = spawnSync("python3", ["-c", "import sys; print(sys.executable)"], {
  encoding: "utf8",
}).stdout.trim()

const fixtures = []

after(() => {
  while (fixtures.length > 0) rmSync(fixtures.pop(), { recursive: true, force: true })
})

/** Create a tracked temporary directory. */
function tempDir(prefix) {
  const dir = mkdtempSync(join(TMP_BASE, prefix))
  fixtures.push(dir)
  return dir
}

/** Create a fixture repository directory. */
function makeRepo({ remotes = {}, config = null, branch = "main", files = {} } = {}) {
  const repo = tempDir("codeops-repo-impl-")
  if (config !== null) {
    mkdirSync(join(repo, "codeops"), { recursive: true })
    writeFileSync(join(repo, "codeops", "codeops.json"), JSON.stringify(config), "utf8")
  }
  for (const [path, content] of Object.entries(files)) {
    const full = join(repo, path)
    mkdirSync(dirname(full), { recursive: true })
    writeFileSync(full, content, "utf8")
  }
  return { repo, gitState: { toplevel: repo, branch, remotes, config: {} } }
}

/** Install the fake executables and return their environment. */
function makeBin({ gitState, ghState }) {
  const bin = tempDir("codeops-repo-impl-bin-")
  const env = {
    FAKE_GIT_STATE: join(bin, "git-state.json"),
    FAKE_GIT_LOG: join(bin, "git.log"),
    FAKE_GH_STATE: join(bin, "gh-state.json"),
    FAKE_GH_LOG: join(bin, "gh.log"),
    FAKE_GH_COUNTER: join(bin, "gh.counter"),
    GH_HOST: "",
    GH_REPO: "",
  }
  writeFileSync(env.FAKE_GIT_STATE, JSON.stringify(gitState), "utf8")
  writeFileSync(env.FAKE_GH_STATE, JSON.stringify({ version: "2.103.0", signedIn: true, ...ghState }), "utf8")
  writeFileSync(join(bin, "git"), fakeGit(), "utf8")
  writeFileSync(join(bin, "gh"), fakeGh(), "utf8")
  chmodSync(join(bin, "git"), 0o755)
  chmodSync(join(bin, "gh"), 0o755)
  return { bin, env }
}

/** Replace the fake `gh` state between two runs. */
function setGhState(bin, state) {
  writeFileSync(
    bin.env.FAKE_GH_STATE,
    JSON.stringify({ version: "2.103.0", signedIn: true, ...state }),
    "utf8",
  )
}

/** Read a JSON-lines log. */
function readLog(path) {
  try {
    return readFileSync(path, "utf8")
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line))
  } catch {
    return []
  }
}

/** Run the adapter once. */
function run(fixture, bin, args, extraEnv = {}) {
  const { env: nested, ...direct } = extraEnv
  const result = spawnSync(PYTHON, [SCRIPT, ...args], {
    cwd: fixture.repo,
    encoding: "utf8",
    input: "",
    timeout: 30000,
    env: {
      ...process.env,
      ...bin.env,
      ...direct,
      ...(nested || {}),
      PATH: `${bin.bin}:${process.env.PATH}`,
    },
  })
  return {
    status: result.status,
    stdout: result.stdout,
    stderr: result.stderr,
    json: () => JSON.parse(result.stdout),
  }
}

/**
 * Build a complete `repo` section, deep-merging overrides into the defaults.
 *
 * @param {object} [partial] - Fields that replace the defaults.
 * @returns {object} A complete `repo` object.
 */
function repoSection(partial = {}) {
  const base = {
    enabled: true,
    provider: "github",
    labels: {
      bug: "bug",
      gap: "enhancement",
      "tech-debt": "tech-debt",
      task: "task",
      provenance: "codeops",
    },
    pinDashboard: false,
  }
  return {
    ...base,
    ...partial,
    labels: { ...base.labels, ...(partial.labels || {}) },
  }
}

/** Minimal valid configuration with integration enabled. */
function validConfig(extra = {}) {
  const { repo, ...rest } = extra
  return {
    schema: 1,
    mode: "strict",
    artifacts: { layout: "flat", root: "." },
    repo: repoSection(repo || {}),
    ...rest,
  }
}

/** Standard repository metadata. */
function metadata(visibility = "private") {
  return { visibility, permissions: { pull: true, push: true, triage: true } }
}

/** Build one workflow-job object. */
function jobFixture({ id, name, conclusion = "failure" }) {
  return { id, name, status: "completed", conclusion }
}

/** One workflow-run fixture for the watch seam. */
function watchRun({
  id,
  name,
  status = "completed",
  conclusion = "success",
  createdAt = "2026-01-01T00:00:00Z",
}) {
  return {
    id,
    name,
    status,
    conclusion,
    html_url: `https://github.com/me/fork/actions/runs/${id}`,
    head_sha: "4f1c2a9b8d03b77c0ffee1abcdef0123456789ab",
    created_at: createdAt,
  }
}

/** Standard fake state. */
function githubGh(responses = {}) {
  return {
    responses: {
      "api:GET /user": { json: { login: "alice" } },
      "api:GET /repos/org/proj": { json: metadata() },
      "api:GET /repos/org/proj/issues": { json: [] },
      "api:GET /repos/org/proj/issues/101": {
        json: {
          number: 101,
          state: "open",
          state_reason: null,
          title: "Created issue",
          body: "",
          labels: [{ name: "bug" }, { name: "codeops" }],
        },
      },
      ...responses,
    },
  }
}

/** The standard fork fixture. */
function forkFixture(options = {}) {
  return makeRepo({
    remotes: {
      origin: "git@github.com:me/fork.git",
      upstream: "https://github.com/org/proj.git",
    },
    config: validConfig(),
    ...options,
  })
}

/** Source of the fake git executable. */
function fakeGit() {
  return `#!${PYTHON}
import json, os, sys
state = json.load(open(os.environ["FAKE_GIT_STATE"]))
argv = sys.argv[1:]
def out(text):
    sys.stdout.write(text); sys.exit(0)
if argv[:2] == ["rev-parse", "--show-toplevel"]:
    out(state["toplevel"] + "\\n")
if argv[:2] == ["rev-parse", "--abbrev-ref"]:
    out(state.get("branch", "main") + "\\n")
if argv[:1] == ["symbolic-ref"]:
    value = state.get("remoteHead")
    if value is None:
        sys.exit(1)
    out(value + "\\n")
if argv[:1] == ["remote"] and argv[1:2] == ["-v"]:
    out("".join(name + "\\t" + url + " (fetch)\\n" for name, url in state.get("remotes", {}).items()))
if argv[:2] == ["config", "--get"]:
    value = state.get("config", {}).get(argv[2])
    if value is None:
        sys.exit(1)
    out(value + "\\n")
sys.exit(1)
`
}

/** Source of the fake gh executable. */
function fakeGh() {
  return `#!${PYTHON}
import json, os, sys, time
state = json.load(open(os.environ["FAKE_GH_STATE"]))
log = os.environ.get("FAKE_GH_LOG")
counter_path = os.environ.get("FAKE_GH_COUNTER")
try:
    stdin_text = sys.stdin.read()
except Exception:
    stdin_text = ""
argv = sys.argv[1:]
def record(key, request=None):
    if log:
        with open(log, "a", encoding="utf-8") as handle:
            handle.write(json.dumps({"argv": argv, "stdin": stdin_text, "key": key,
                                     "request": request or key}) + "\\n")
def api_key(argv):
    method = "GET"; path = None; index = 0
    while index < len(argv):
        item = argv[index]
        if item in ("--method", "-X"):
            method = argv[index + 1]; index += 2; continue
        if item.startswith("-"):
            index += 2 if item in ("--hostname", "--input", "-f", "-F", "--jq") else 1; continue
        if path is None:
            path = item
        index += 1
    return method.upper(), path or ""
if argv[:1] == ["--version"]:
    record("--version"); sys.stdout.write("gh version " + state.get("version", "2.103.0") + " (2026-01-01)\\n"); sys.exit(0)
if argv[:2] == ["auth", "status"]:
    record("auth status")
    sys.exit(0 if state.get("signedIn", True) else 1)
if argv[:1] == ["api"]:
    method, path = api_key(argv[1:])
    key = "api:" + method + " " + path
    base = key.split("?", 1)[0]
    responses = state.get("responses", {})
    chosen = key if key in responses else base
    value = responses.get(chosen)
    if value is None:
        record(chosen, key); sys.stderr.write("gh: Not Found (HTTP 404)\\n"); sys.exit(1)
    counter = {}
    if counter_path and os.path.exists(counter_path):
        try:
            counter = json.load(open(counter_path))
        except Exception:
            counter = {}
    index = counter.get(chosen, 0)
    counter[chosen] = index + 1
    if counter_path:
        json.dump(counter, open(counter_path, "w", encoding="utf-8"))
    if isinstance(value, list):
        value = value[min(index, len(value) - 1)]
    record(chosen, key)
    if value.get("delay"):
        time.sleep(value["delay"])
    if value.get("json") is not None:
        sys.stdout.write(json.dumps(value["json"]))
    else:
        sys.stdout.write(value.get("stdout", ""))
    if value.get("stderr"):
        sys.stderr.write(value["stderr"])
    sys.exit(int(value.get("exit", 0)))
if argv[:1] in (["issue"], ["label"]):
    key = argv[0] + " " + (argv[1] if len(argv) > 1 else "")
    value = state.get("responses", {}).get(key, {})
    record(key)
    if value.get("delay"):
        time.sleep(value["delay"])
    if argv[:2] == ["issue", "create"] and not value.get("stdout"):
        sys.stdout.write("https://github.com/org/proj/issues/101\\n")
    elif argv[:2] == ["issue", "comment"] and not value.get("stdout"):
        sys.stdout.write("https://github.com/org/proj/issues/7#issuecomment-1\\n")
    else:
        sys.stdout.write(value.get("stdout", ""))
    if value.get("stderr"):
        sys.stderr.write(value["stderr"])
    sys.exit(int(value.get("exit", 0)))
record(" ".join(argv))
sys.stderr.write("gh: Not Found (HTTP 404)\\n")
sys.exit(1)
`
}

describe("timeout seam", () => {
  it("should map a timed-out read to cli-error without waiting the production timeout", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues": { json: [], delay: 3 },
      }),
    })
    const started = Date.now()
    const result = run(fixture, bin, ["--test-clock", "issue", "list"], {
      CODEOPS_REPO_TEST_TIMEOUT: "1.0",
    })
    const elapsed = Date.now() - started
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "cli-error")
    assert.ok(elapsed < 15000, `read timeout took ${elapsed} ms`)
  })

  it("should map a timed-out mutation to exit 4 and timeout-unknown", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "issue create": { stdout: "https://github.com/org/proj/issues/101\n", delay: 5 },
      }),
    })
    const payload = join(fixture.repo, "issue.json")
    writeFileSync(payload, JSON.stringify({ title: "T", body: "B", kind: "bug" }), "utf8")
    const started = Date.now()
    const result = run(fixture, bin, ["--test-clock", "issue", "create", "--payload", payload], {
      CODEOPS_REPO_TEST_TIMEOUT: "1.0",
    })
    const elapsed = Date.now() - started
    assert.equal(result.status, 4)
    assert.equal(result.json().error.code, "timeout-unknown")
    assert.ok(elapsed < 15000, `mutation timeout took ${elapsed} ms`)
  })
})

describe("argument lists and host pinning", () => {
  it("should pass a shell-metacharacter title as one literal argument", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const payload = join(fixture.repo, "issue.json")
    writeFileSync(
      payload,
      JSON.stringify({ title: "$(rm -rf ~)", body: "B", kind: "bug" }),
      "utf8",
    )
    const result = run(fixture, bin, ["issue", "create", "--payload", payload])
    assert.equal(result.status, 0)
    const create = readLog(bin.env.FAKE_GH_LOG).find((entry) => entry.key === "issue create")
    assert.ok(create)
    const index = create.argv.indexOf("--title")
    assert.ok(index >= 0)
    assert.equal(create.argv[index + 1], "$(rm -rf ~)")
    assert.equal(create.argv.includes("$(rm -rf ~)"), true)
  })

  it("should pin an enterprise host on the provider subcommand target", () => {
    const fixture = makeRepo({
      remotes: { origin: "git@ghe.acme.test:org/proj.git" },
      config: validConfig({ repo: { host: "ghe.acme.test" } }),
    })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const payload = join(fixture.repo, "issue.json")
    writeFileSync(payload, JSON.stringify({ title: "T", body: "B", kind: "bug" }), "utf8")
    const result = run(fixture, bin, ["issue", "create", "--payload", payload])
    assert.equal(result.status, 0)
    const create = readLog(bin.env.FAKE_GH_LOG).find((entry) => entry.key === "issue create")
    const index = create.argv.indexOf("-R")
    assert.ok(index >= 0)
    assert.equal(create.argv[index + 1], "ghe.acme.test/org/proj")
  })

  it("should leave no body file behind after a create", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const scratch = tempDir("codeops-repo-tmp-")
    const payload = join(fixture.repo, "issue.json")
    writeFileSync(payload, JSON.stringify({ title: "T", body: "B", kind: "bug" }), "utf8")
    const result = run(fixture, bin, ["issue", "create", "--payload", payload], {
      TMPDIR: scratch,
      env: { CODEOPS_TMPDIR: scratch },
    })
    assert.equal(result.status, 0)
    assert.deepEqual(readdirSync(scratch), [])
  })
})

describe("schema subset and result shapes", () => {
  it("should fail a config that misses a nested required key", () => {
    const fixture = makeRepo({
      remotes: { origin: "git@github.com:org/proj.git" },
      config: { schema: 1, mode: "strict", artifacts: { layout: "flat" } },
    })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const body = run(fixture, bin, ["doctor"]).json()
    const row = body.result.checks.find((check) => check.name === "repo-config")
    assert.equal(row.status, "fail")
    assert.match(row.detail, /root/)
  })

  it("should fail a config with a wrong nested type", () => {
    const fixture = makeRepo({
      remotes: { origin: "git@github.com:org/proj.git" },
      config: validConfig({ quality: { independentReview: "yes" } }),
    })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const body = run(fixture, bin, ["doctor"]).json()
    const row = body.result.checks.find((check) => check.name === "repo-config")
    assert.equal(row.status, "fail")
    assert.match(row.detail, /independentReview/)
  })

  it("should publish exactly the documented issue item fields", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues": {
          json: [
            {
              number: 7,
              state: "open",
              state_reason: null,
              title: "T",
              body: "B",
              user: { login: "alice" },
              author_association: "CONTRIBUTOR",
              labels: [{ name: "bug" }],
              html_url: "https://github.com/org/proj/issues/7",
              created_at: "2026-01-01T00:00:00Z",
              updated_at: "2026-01-02T00:00:00Z",
            },
          ],
        },
      }),
    })
    const result = run(fixture, bin, ["issue", "list"])
    assert.equal(result.status, 0)
    const item = result.json().result.items[0]
    assert.deepEqual(Object.keys(item).sort(), [
      "assignees",
      "author",
      "authorAssociation",
      "blockedBy",
      "blocking",
      "body",
      "createdAt",
      "external",
      "labels",
      "milestone",
      "number",
      "parent",
      "state",
      "stateReason",
      "subIssues",
      "title",
      "type",
      "updatedAt",
      "url",
    ])
    assert.equal(item.external, true)
  })
})

describe("lookup and allowlist internals", () => {
  it("should follow one duplicate hop and stop at a self or repeat", () => {
    const value = (() => {
      const normalized = "duplicate issue"
      const digest = createHash("sha256").update(`bug\n${normalized}\nsrc/a.ts`).digest("hex")
      return `v1:${digest.slice(0, 16)}`
    })()
    const marker = `<!-- codeops:fp=${value} -->`
    const fixture = forkFixture()
    const payload = join(fixture.repo, "find.json")
    writeFileSync(payload, JSON.stringify({ kind: "bug", title: "Duplicate issue", path: "src/a.ts" }), "utf8")

    const chain = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues": {
          json: [{ number: 7, state: "closed", body: `${marker}\n\nDuplicate of #3` }],
        },
        "api:GET /repos/org/proj/issues/3": {
          json: { number: 3, state: "closed", state_reason: "completed", body: "" },
        },
      }),
    })
    const followed = run(fixture, chain, ["issue", "find", "--payload", payload]).json().result
    assert.deepEqual(followed.match, { number: 3, state: "closed", stateReason: "completed" })

    const self = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues": {
          json: [{ number: 7, state: "open", body: `${marker}\n\nDuplicate of #7` }],
        },
      }),
    })
    const selfEnvelope = run(fixture, self, ["issue", "find", "--payload", payload]).json()
    assert.equal(selfEnvelope.result.match.number, 7)
    assert.match(selfEnvelope.warnings.join("\n"), /self-reference/)
  })

  it("should search the labeled and unlabeled listings before creating", () => {
    const fixture = forkFixture({
      config: validConfig({ repo: { labels: { provenance: "codeops" } } }),
    })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const payload = join(fixture.repo, "issue.json")
    writeFileSync(payload, JSON.stringify({ title: "T", body: "B", kind: "bug" }), "utf8")
    run(fixture, bin, ["issue", "create", "--payload", payload])
    const listingKeys = readLog(bin.env.FAKE_GH_LOG)
      .filter((entry) => entry.request.startsWith("api:GET /repos/org/proj/issues"))
      .map((entry) => entry.request)
    assert.ok(listingKeys.some((key) => key.includes("labels=codeops")))
    assert.ok(listingKeys.some((key) => !key.includes("labels=")))
  })

  it("should reject an advisory vulnerability with the wrong field names", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const payload = join(fixture.repo, "advisory.json")
    writeFileSync(
      payload,
      JSON.stringify({
        summary: "S",
        description: "D",
        severity: "medium",
        vulnerabilities: [{ package_name: "x", patched_version: "1.0.1" }],
      }),
      "utf8",
    )
    const result = run(fixture, bin, ["advisory", "draft", "--payload", payload])
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "invalid-input")
    assert.equal(
      readLog(bin.env.FAKE_GH_LOG).some((entry) => entry.key.includes("POST")),
      false,
    )
  })

  it("should reject an API method or path outside the allowlist", () => {
    const script = `
import importlib.util
import sys
from pathlib import Path
spec = importlib.util.spec_from_file_location("codeops_repo", ${JSON.stringify(SCRIPT)})
module = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = module
spec.loader.exec_module(module)
runner = module.Runner(module.Settings(root=Path(".")))
runner._check_allowlist("GET", "/repos/org/proj/issues")
try:
    runner._check_allowlist("DELETE", "/repos/org/proj/issues/1")
except module.RepoError as error:
    print(error.code)
`
    const result = spawnSync(PYTHON, ["-c", script], { encoding: "utf8", timeout: 30000 })
    assert.equal(result.status, 0, result.stderr)
    assert.equal(result.stdout.trim(), "invalid-input")
  })
})

describe("log safety bounds", () => {
  it("should refuse an unterminated private key and write no file", () => {
    const fixture = forkFixture()
    const scratch = tempDir("codeops-repo-unsafe-")
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/me/fork/actions/runs/60/jobs": {
          json: { total_count: 1, jobs: [jobFixture({ id: 1, name: "job" })] },
        },
        "api:GET /repos/me/fork/actions/jobs/1/logs": {
          stdout: "-----BEGIN RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEA\n",
        },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "logs", "60", "--failed"], {
      env: { CODEOPS_TMPDIR: scratch },
    })
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "cli-error")
    assert.deepEqual(readdirSync(scratch), [])
  })

  it("should cap the full-log file at five megabytes", () => {
    const fixture = forkFixture()
    const scratch = tempDir("codeops-repo-biglog-")
    const log = Array.from({ length: 200000 }, (_, index) => `line ${index} padding padding`).join("\n")
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/me/fork/actions/runs/61/jobs": {
          json: { total_count: 1, jobs: [jobFixture({ id: 1, name: "job" })] },
        },
        "api:GET /repos/me/fork/actions/jobs/1/logs": { stdout: log },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "logs", "61", "--failed"], {
      env: { CODEOPS_TMPDIR: scratch },
    }).json()
    assert.equal(result.result.truncated, true)
    assert.ok(statSync(result.result.fullLogPath).size <= 5 * 1024 * 1024)
    assert.equal(result.result.fullLogPath.startsWith(scratch), true)
  })

  it("should include a cancelled job in the failed-job selection", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/me/fork/actions/runs/62/jobs": {
          json: {
            total_count: 1,
            jobs: [jobFixture({ id: 1, name: "platform-cancelled", conclusion: "cancelled" })],
          },
        },
        "api:GET /repos/me/fork/actions/jobs/1/logs": {
          stdout: "The job was canceled by the platform\n",
        },
      }),
    })
    const result = run(fixture, bin, ["pipeline", "logs", "62", "--failed"]).json()
    assert.equal(result.ok, true, result.error?.message)
    assert.deepEqual(result.result.jobs.map((job) => job.name), ["platform-cancelled"])
  })

  it("should reject an out-of-range --lines value", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const result = run(fixture, bin, ["pipeline", "logs", "63", "--failed", "--lines", "0"])
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "invalid-input")
  })
})

describe("read-only discovery composition", () => {
  it("ST-20 — composes --host and --remote on every API call", () => {
    const fixture = makeRepo({
      remotes: {
        origin: "git@github.com:me/fork.git",
        upstream: "https://github.com/org/proj.git",
      },
      config: validConfig(),
    })
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({ "api:GET /repos/me/fork": { json: metadata("private") } }),
    })
    const detected = run(fixture, bin, ["detect", "--host", "ghe.example.com", "--remote", "origin"]).json()
    assert.equal(detected.provider, "github")
    assert.equal(detected.result.host, "ghe.example.com")
    assert.equal(detected.result.issueRepository, "me/fork")
    assert.equal(detected.result.issueRemote, "origin")
    const apiCalls = readLog(bin.env.FAKE_GH_LOG).filter((entry) => entry.argv[0] === "api")
    assert.ok(apiCalls.length > 0)
    for (const call of apiCalls) {
      const index = call.argv.indexOf("--hostname")
      assert.ok(index >= 0, "api call lacks --hostname")
      assert.equal(call.argv[index + 1], "ghe.example.com")
    }
  })

  it("ST-20 — a GHE detection yields the per-user consent identity", () => {
    const fixture = makeRepo({
      remotes: { origin: "git@ghe.example.com:acme/shop.git" },
      config: validConfig(),
    })
    const init = spawnSync("git", ["init", "--quiet"], { cwd: fixture.repo, encoding: "utf8" })
    assert.equal(init.status, 0, init.stderr)
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({ "api:GET /repos/acme/shop": { json: metadata("private") } }),
    })
    const detected = run(fixture, bin, ["detect", "--host", "ghe.example.com"]).json()
    assert.equal(detected.result.visibility, "private")
    assert.equal(detected.result.issueRepository, "acme/shop")
    const dataDirectory = tempDir("codeops-repo-impl-consent-")
    const consent = spawnSync(
      PYTHON,
      [
        join(ROOT, "scripts", "codeops_config.py"),
        "consent",
        "get",
        "--root",
        ".",
        "--host",
        detected.result.host,
        "--owner",
        "acme",
        "--name",
        "shop",
      ],
      { cwd: fixture.repo, encoding: "utf8", env: { ...process.env, CODEOPS_DATA_DIR: dataDirectory } },
    )
    assert.equal(consent.status, 0, consent.stderr)
    assert.equal(JSON.parse(consent.stdout).key, "ghe.example.com/acme/shop")
  })

  it("ST-22 — --ignore-repo-config still stops for a non-repo error", () => {
    const fixture = makeRepo({
      remotes: { origin: "git@github.com:org/proj.git" },
      config: validConfig({ quality: { independentReview: "yes" } }),
    })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const result = run(fixture, bin, ["label", "list", "--ignore-repo-config"])
    assert.equal(result.status, 1)
    assert.match(result.json().error.message, /quality/)
  })

  it("ST-23 — a missing configured remote falls back to the git default", () => {
    const fixture = makeRepo({
      remotes: { origin: "git@github.com:org/proj.git" },
      config: validConfig({ repo: { remote: "nope" } }),
    })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const result = run(fixture, bin, ["detect"])
    assert.equal(result.status, 0)
    assert.match(result.json().warnings.join("\n"), /nope/)
    assert.equal(result.json().result.issueRemote, "origin")
  })

  it("ST-20 — an unknown --remote is an invalid input", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const result = run(fixture, bin, ["detect", "--remote", "nope"])
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "invalid-input")
  })

  it("ST-24 — a token in a config value is redacted from the envelope", () => {
    const fixture = makeRepo({
      remotes: { origin: "git@github.com:org/proj.git" },
      config: validConfig({ repo: { remote: "ghp_CFGTOKEN9876543210XYZ12" } }),
    })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const result = run(fixture, bin, ["detect"])
    assert.equal(result.status, 0)
    assert.doesNotMatch(result.stdout, /ghp_CFGTOKEN9876543210XYZ12/)
    assert.match(result.stdout, /redacted github-token/)
  })

  it("ST-24 — a credential remote never reaches the detect envelope", () => {
    const fixture = makeRepo({
      remotes: { origin: "https://user:token@github.com/org/proj.git" },
      config: validConfig(),
    })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const result = run(fixture, bin, ["detect"])
    assert.equal(result.status, 0)
    assert.doesNotMatch(result.stdout, /token/)
    assert.doesNotMatch(result.stdout, /https?:\/\//)
  })
})

describe("stub login and forged marker", () => {
  it("should dedupe only the running account and post for a forged marker", () => {
    const fixture = forkFixture()
    const body = "Dedupe me"
    const marker = `<!-- codeops:op=v1:${createHash("sha256").update(`7\n${body}`).digest("hex").slice(0, 16)} -->`
    const issue = {
      number: 7,
      state: "open",
      state_reason: null,
      title: "Stub",
      body: "",
      user: { login: "alice" },
      author_association: "MEMBER",
      labels: [],
      html_url: "https://github.com/org/proj/issues/7",
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    }
    const payload = join(fixture.repo, "stub-comment.json")
    writeFileSync(payload, JSON.stringify({ body }), "utf8")
    const forgedBin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues/7": { json: issue },
        "api:GET /repos/org/proj/issues/7/comments": {
          json: [{ id: 1, body: `${body}\n\n${marker}`, user: { login: "bob" }, author_association: "NONE" }],
        },
      }),
    })
    const forged = run(fixture, forgedBin, ["issue", "comment", "7", "--payload", payload]).json()
    assert.equal(forged.result.changed, true)
    assert.equal(readLog(forgedBin.env.FAKE_GH_LOG).filter((entry) => entry.key === "issue comment").length, 1)

    const ownBin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues/7": { json: issue },
        "api:GET /repos/org/proj/issues/7/comments": {
          json: [{ id: 1, body: `${body}\n\n${marker}`, user: { login: "alice" }, author_association: "MEMBER" }],
        },
      }),
    })
    const own = run(fixture, ownBin, ["issue", "comment", "7", "--payload", payload]).json()
    assert.equal(own.result.changed, false)
    assert.equal(readLog(ownBin.env.FAKE_GH_LOG).filter((entry) => entry.key === "issue comment").length, 0)
  })
})

describe("mocked full flow", () => {
  it("should run detect, doctor, create, find, comment, pipeline status, and scrub", () => {
    const fixture = forkFixture({
      config: validConfig({
        repo: { labels: { bug: "codeops:bug", provenance: "codeops" } },
      }),
    })
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues/101": {
          json: {
            number: 101,
            state: "open",
            state_reason: null,
            title: "E2E issue",
            body: "E2E body",
            user: { login: "alice" },
            author_association: "OWNER",
            labels: [{ name: "codeops:bug" }, { name: "codeops" }],
            html_url: "https://github.com/org/proj/issues/101",
            created_at: "2026-01-01T00:00:00Z",
            updated_at: "2026-01-01T00:00:00Z",
          },
        },
        "api:GET /repos/org/proj/issues/7/comments": { json: [] },
        "api:GET /repos/me/fork/rules/branches/main": { json: [] },
        "api:GET /repos/org/proj/commits/4f1c2a9b8d03b77c0ffee1abcdef0123456789ab/pulls": { json: [] },
        "api:GET /repos/org/proj/commits/4f1c2a9b8d03b77c0ffee1abcdef0123456789ab/branches-where-head": { json: [] },
        "api:GET /repos/me/fork/actions/runs": {
          json: {
            total_count: 1,
            workflow_runs: [
              {
                id: 1,
                name: "CI",
                status: "completed",
                conclusion: "success",
                html_url: "https://github.com/org/proj/actions/runs/1",
                head_sha: "4f1c2a9b8d03b77c0ffee1abcdef0123456789ab",
                created_at: "2026-01-01T00:00:00Z",
              },
            ],
          },
        },
        "api:GET /repos/org/proj/issues/7": {
          json: {
            number: 7,
            state: "open",
            state_reason: null,
            title: "Comment target",
            body: "",
            user: { login: "alice" },
            author_association: "MEMBER",
            labels: [],
            html_url: "https://github.com/org/proj/issues/7",
            created_at: "2026-01-01T00:00:00Z",
            updated_at: "2026-01-01T00:00:00Z",
          },
        },
      }),
    })

    const detected = run(fixture, bin, ["detect"]).json()
    assert.equal(detected.provider, "github")
    assert.equal(detected.result.issueRepository, "org/proj")

    const doctor = run(fixture, bin, ["doctor"]).json()
    assert.equal(doctor.ok, true)
    assert.equal(doctor.result.checks.every((check) => check.status !== "fail"), true)

    const issuePayload = join(fixture.repo, "e2e-issue.json")
    writeFileSync(
      issuePayload,
      JSON.stringify({ title: "E2E issue", body: "E2E body", kind: "bug", path: "src/a.ts" }),
      "utf8",
    )
    const created = run(fixture, bin, ["issue", "create", "--payload", issuePayload]).json()
    assert.equal(created.result.created, true)
    assert.equal(created.result.number, 101)
    assert.equal(created.result.labelsApplied, true)

    const normalized = "e2e issue"
    const digest = createHash("sha256").update(`bug\n${normalized}\nsrc/a.ts`).digest("hex")
    const marker = `<!-- codeops:fp=v1:${digest.slice(0, 16)} -->`
    setGhState(
      bin,
      githubGh({
        "api:GET /repos/org/proj/issues": {
          json: [
            {
              number: 101,
              state: "open",
              state_reason: null,
              title: "E2E issue",
              body: `E2E body\n\n${marker}`,
              user: { login: "alice" },
              author_association: "OWNER",
              labels: [{ name: "codeops:bug" }, { name: "codeops" }],
              html_url: "https://github.com/org/proj/issues/101",
              created_at: "2026-01-01T00:00:00Z",
              updated_at: "2026-01-01T00:00:00Z",
            },
          ],
        },
        "api:GET /repos/org/proj/issues/7/comments": { json: [] },
        "api:GET /repos/org/proj/issues/7": {
          json: {
            number: 7,
            state: "open",
            state_reason: null,
            title: "Comment target",
            body: "",
            user: { login: "alice" },
            author_association: "MEMBER",
            labels: [],
            html_url: "https://github.com/org/proj/issues/7",
            created_at: "2026-01-01T00:00:00Z",
            updated_at: "2026-01-01T00:00:00Z",
          },
        },
        "api:GET /repos/me/fork/rules/branches/main": { json: [] },
        "api:GET /repos/org/proj/commits/4f1c2a9b8d03b77c0ffee1abcdef0123456789ab/pulls": { json: [] },
        "api:GET /repos/org/proj/commits/4f1c2a9b8d03b77c0ffee1abcdef0123456789ab/branches-where-head": { json: [] },
        "api:GET /repos/me/fork/actions/runs": {
          json: {
            total_count: 1,
            workflow_runs: [
              {
                id: 1,
                name: "CI",
                status: "completed",
                conclusion: "success",
                html_url: "https://github.com/org/proj/actions/runs/1",
                head_sha: "4f1c2a9b8d03b77c0ffee1abcdef0123456789ab",
                created_at: "2026-01-01T00:00:00Z",
              },
            ],
          },
        },
      }),
    )
    const findPayload = join(fixture.repo, "e2e-find.json")
    writeFileSync(
      findPayload,
      JSON.stringify({ kind: "bug", title: "E2E issue", path: "src/a.ts" }),
      "utf8",
    )
    const found = run(fixture, bin, ["issue", "find", "--payload", findPayload]).json()
    assert.equal(found.result.match.number, 101)

    const commentPayload = join(fixture.repo, "e2e-comment.json")
    writeFileSync(commentPayload, JSON.stringify({ body: "E2E comment" }), "utf8")
    const commented = run(fixture, bin, ["issue", "comment", "7", "--payload", commentPayload]).json()
    assert.equal(commented.result.changed, true)

    const status = run(fixture, bin, ["pipeline", "status", "--commit", "4f1c2a9b8d03b77c0ffee1abcdef0123456789ab"]).json()
    assert.equal(status.result.state, "success")

    const scrubPayload = join(fixture.repo, "e2e-scrub.json")
    writeFileSync(scrubPayload, JSON.stringify({ body: "token=supersecretvalue1234567890" }), "utf8")
    const scrubbed = run(fixture, bin, ["scrub", "--payload", scrubPayload]).json()
    assert.equal(scrubbed.result.scrubbed, true)
    assert.match(scrubbed.result.payload.body, /\[REDACTED:credential\]/)
  })
})

describe("scrub boundary", () => {
  /** Scrub one payload. */
  function scrub(fixture, bin, payload) {
    const file = join(fixture.repo, "scrub.json")
    writeFileSync(file, JSON.stringify(payload), "utf8")
    return run(fixture, bin, ["scrub", "--payload", file]).json()
  }

  it("should keep a 31-character token and redact a 32-character token", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const short = "Zx9Q2wEr7Ty1Up3As5Df7Gh9Jk2Lm4N"
    const long = "Zx9Q2wEr7Ty1Up3As5Df7Gh9Jk2Lm4Np"
    assert.equal(scrub(fixture, bin, short).result.scrubbed, false)
    const redacted = scrub(fixture, bin, long)
    assert.equal(redacted.result.scrubbed, true)
    assert.match(redacted.result.payload, /\[REDACTED:high-entropy\]/)
  })

  it("should not redact a low-entropy long word", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const word = "zz".repeat(32)
    assert.equal(scrub(fixture, bin, word).result.scrubbed, false)
  })
})

describe("watch and supersession seams", () => {
  const COMMIT = "4f1c2a9b8d03b77c0ffee1abcdef0123456789ab"

  /** Standard pipeline responses for a direct push on me/fork. */
  function watchBase(responses = {}) {
    return {
      "api:GET /repos/me/fork": { json: { default_branch: "main" } },
      [`api:GET /repos/org/proj/commits/${COMMIT}/pulls`]: { json: [] },
      [`api:GET /repos/org/proj/commits/${COMMIT}/branches-where-head`]: { json: [] },
      "api:GET /repos/me/fork/rules/branches/main": { json: [] },
      "api:GET /repos/me/fork/branches/main/protection": {
        exit: 1,
        stderr: "gh: HTTP 404: Not Found\n",
      },
      ...responses,
    }
  }

  it("should wait through the grace for a run that appears on the next poll", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh(
        watchBase({
          "api:GET /repos/me/fork/actions/runs": [
            { json: { total_count: 0, workflow_runs: [] } },
            { json: { total_count: 1, workflow_runs: [watchRun({ id: 1, name: "CI" })] } },
          ],
        }),
      ),
    })
    const result = run(
      fixture,
      bin,
      ["--test-clock", "pipeline", "watch", "--commit", COMMIT, "--timeout", "30", "--grace", "30"],
    ).json()
    assert.equal(result.ok, true, result.error?.message)
    assert.equal(result.result.state, "success")
    assert.doesNotMatch(result.warnings.join("\n"), /did not trigger/)
  })

  it("should reject a watch timeout over thirty minutes", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh(watchBase()) })
    const result = run(
      fixture,
      bin,
      ["pipeline", "watch", "--commit", COMMIT, "--timeout", "31"],
    )
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "invalid-input")
  })

  it("should ignore a superseded failure and warn", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh(
        watchBase({
          "api:GET /repos/me/fork/actions/runs": {
            json: {
              total_count: 2,
              workflow_runs: [
                watchRun({ id: 1, name: "ci/test", conclusion: "failure" }),
                watchRun({
                  id: 2,
                  name: "ci/test",
                  conclusion: "success",
                  createdAt: "2026-01-02T00:00:00Z",
                }),
              ],
            },
          },
        }),
      ),
    })
    const result = run(fixture, bin, ["pipeline", "status", "--commit", COMMIT]).json()
    assert.equal(result.ok, true, result.error?.message)
    assert.equal(result.result.state, "success")
    assert.match(result.warnings.join("\n"), /superseded or cancelled/)
  })

  it("should ignore a cancelled run when a usable run has the same name", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh(
        watchBase({
          "api:GET /repos/me/fork/actions/runs": {
            json: {
              total_count: 2,
              workflow_runs: [
                watchRun({ id: 1, name: "ci/test", conclusion: "success" }),
                watchRun({
                  id: 2,
                  name: "ci/test",
                  conclusion: "cancelled",
                  createdAt: "2026-01-02T00:00:00Z",
                }),
              ],
            },
          },
        }),
      ),
    })
    const result = run(fixture, bin, ["pipeline", "status", "--commit", COMMIT]).json()
    assert.equal(result.ok, true, result.error?.message)
    assert.equal(result.result.state, "success")
    assert.match(result.warnings.join("\n"), /superseded or cancelled/)
  })
})
