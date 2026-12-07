/**
 * Filesystem failure and typed-state hardening for the Python effort helper.
 * Real Git validates the fixture; only operating-system failure boundaries are injected.
 * @module effort.impl.test
 */
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, it } from "node:test"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
/** The outer fixture context still cleans residue after injected cleanup failures are restored. */
const PRELUDE = `
import contextlib, io, json, os, pathlib, stat, subprocess, sys, tempfile
from unittest.mock import patch
sys.path.insert(0, ${JSON.stringify(join(ROOT, "scripts"))})
import codeops_effort as effort
with tempfile.TemporaryDirectory(prefix="codeops-effort-impl-", dir=os.environ.get("CODEOPS_TMPDIR")) as temporary:
    root = pathlib.Path(temporary).resolve()
    env = {key: value for key, value in os.environ.items() if not key.upper().startswith("GIT_")}
    subprocess.run(["git", "init", "--quiet"], cwd=root, env=env, check=True)
    directory = root / "codeops" / "tmp" / "runtime"
    directory.mkdir(parents=True, mode=0o700)
    (directory.parent / ".gitignore").write_text("*\\n", encoding="utf-8")
    assert effort.resolve_session_dir(str(directory), effort.resolve_repository_root(str(root))) == directory
    state = directory / "reasoning-effort.json"
`

/**
 * Run one probe with real filesystem lifetime and return its final JSON line.
 * @param {string} body - Python statements executed inside the owned fixture.
 * @returns {unknown} Final JSON result emitted by the probe.
 */
function probe(body) {
  const result = spawnSync("python3", ["-c", PRELUDE + body.split("\n").map((line) => `    ${line}`).join("\n")], {
    encoding: "utf8", timeout: 15000, env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" },
  })
  assert.ifError(result.error)
  assert.equal(result.status, 0, result.stderr)
  return JSON.parse(result.stdout.trim().split("\n").pop())
}

describe("effort helper failure boundaries", () => {
  it("refuses a replaced regular runtime before overwriting or cleaning its foreign state", () => {
    const result = probe(`
state.write_text('{"schema":1,"reasoning":"low"}\\n', encoding="utf-8")
retired = directory.with_name("retired")
original = effort.tempfile.mkstemp
def replace_then_allocate(*args, **kwargs):
    directory.rename(retired)
    directory.mkdir()
    state.write_text("foreign state", encoding="utf-8")
    return original(*args, **kwargs)
with patch.object(effort.tempfile, "mkstemp", side_effect=replace_then_allocate), contextlib.redirect_stderr(io.StringIO()):
    status = effort.set_level(directory, "high", root)
print(json.dumps({"status": status, "foreign": state.read_text(),
                  "original": (retired / state.name).read_text()}))
`)
    assert.deepEqual(result, { status: 2, foreign: "foreign state", original: '{"schema":1,"reasoning":"low"}\n' })
  })

  it("reports unavailable storage rather than a successful clear when the runtime vanished", () => {
    const result = probe(`
directory.rmdir()
with contextlib.redirect_stdout(io.StringIO()) as output, contextlib.redirect_stderr(io.StringIO()):
    status = effort.clear_level(directory, root)
print(json.dumps({"status": status, "claimed": "cleared" in output.getvalue()}))
`)
    assert.deepEqual(result, { status: 2, claimed: false })
  })

  it("rejects empty independent roots for every command without changing existing state", () => {
    const result = probe(`
state.write_text('{"schema":1,"reasoning":"low"}\\n', encoding="utf-8")
before = state.read_bytes()
statuses = []
for command in ("set", "status", "clear"):
    args = [sys.executable, effort.__file__, command, "--root", "", "--dir", str(directory)]
    if command == "set":
        args += ["--reasoning", "high"]
    statuses.append(subprocess.run(args, cwd=root, env=env, capture_output=True).returncode)
print(json.dumps({"statuses": statuses, "unchanged": state.read_bytes() == before}))
`)
    assert.deepEqual(result, { statuses: [2, 2, 2], unchanged: true })
  })

  it("reports failed temporary cleanup without changing old state or leaving files outside its runtime", () => {
    const result = probe(`
state.write_text('{"schema":1,"reasoning":"low"}\\n', encoding="utf-8")
before = state.read_bytes()
with patch.object(effort.os, "replace", side_effect=OSError("replace failed")), patch.object(
        effort.os, "unlink", side_effect=OSError("cleanup failed")), contextlib.redirect_stderr(io.StringIO()) as errors:
    status = effort.set_level(directory, "high", root)
print(json.dumps({"status": status, "unchanged": state.read_bytes() == before,
                  "leftovers": len(list(directory.glob("reasoning-effort.json.*.tmp"))),
                  "warning": "could not clean" in errors.getvalue(), "bounded": len(errors.getvalue()) < 2048,
                  "rootFiles": sorted(path.name for path in root.iterdir())}))
`)
    assert.deepEqual(result, {
      status: 2, unchanged: true, leftovers: 1, warning: true, bounded: true, rootFiles: [".git", "codeops"],
    })
  })

  it("preserves state and reports exit 2 when clear cannot unlink its target", () => {
    const result = probe(`
state.write_text('{"schema":1,"reasoning":"low"}\\n', encoding="utf-8")
before = state.read_bytes()
with patch.object(effort.os, "unlink", side_effect=OSError("read-only target")), contextlib.redirect_stderr(io.StringIO()) as errors:
    status = effort.clear_level(directory, root)
print(json.dumps({"status": status, "unchanged": state.read_bytes() == before,
                  "bounded": 0 < len(errors.getvalue()) < 2048}))
`)
    assert.deepEqual(result, { status: 2, unchanged: true, bounded: true })
  })

  it("does not interpret JSON booleans as the numeric state schema", () => {
    const result = probe(`
state.write_text('{"schema":true,"reasoning":"high"}\\n', encoding="utf-8")
with contextlib.redirect_stdout(io.StringIO()) as output:
    status = effort.show_status(directory, root)
print(json.dumps({"status": status, "empty": "No session reasoning effort set." in output.getvalue()}))
`)
    assert.deepEqual(result, { status: 0, empty: true })
  })

  it("writes private state while preserving pre-existing directory permissions", () => {
    const result = probe(`
before = stat.S_IMODE(directory.stat().st_mode)
with contextlib.redirect_stdout(io.StringIO()):
    status = effort.set_level(directory, "high", root)
print(json.dumps({"status": status, "stateMode": stat.S_IMODE(state.stat().st_mode),
                  "parentUnchanged": stat.S_IMODE(directory.stat().st_mode) == before,
                  "files": sorted(path.name for path in directory.iterdir())}))
`)
    assert.deepEqual(result, { status: 0, stateMode: 0o600, parentUnchanged: true, files: ["reasoning-effort.json"] })
  })

  it("reports unavailable storage if runtime permissions change before status reads it", (t) => {
    if (process.platform === "win32" || process.getuid?.() === 0) {
      return t.skip("requires unprivileged POSIX permission checks")
    }
    const result = probe(`
state.write_text('{"schema":1,"reasoning":"high"}\\n', encoding="utf-8")
os.chmod(directory, 0o555)
try:
    with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()) as errors:
        status = effort.show_status(directory, root)
finally:
    os.chmod(directory, 0o700)
print(json.dumps({"status": status, "diagnostic": 0 < len(errors.getvalue()) < 2048,
                  "unchanged": state.read_text() == '{"schema":1,"reasoning":"high"}\\n'}))
`)
    assert.deepEqual(result, { status: 2, diagnostic: true, unchanged: true })
  })
})
