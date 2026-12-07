/**
 * Installer source-boundary hardening with real temporary packages.
 * Filesystem failure injection covers errors that permissions alone cannot reproduce.
 * @module install-agent-root.impl.test
 */
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { dirname, join, resolve } from "node:path"
import { describe, it } from "node:test"
import { fileURLToPath } from "node:url"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
/** Python setup creates isolated source/output trees and always removes owned fixtures. */
const PRELUDE = `
import contextlib, io, json, os, pathlib, shutil, subprocess, sys, tempfile
from unittest.mock import patch
sys.path.insert(0, ${JSON.stringify(join(ROOT, "scripts"))})
import install_agents as ia

with tempfile.TemporaryDirectory(prefix="agent-root-impl-", dir=os.environ.get("CODEOPS_TMPDIR")) as temporary:
    base = pathlib.Path(temporary)
    local = base / "local"
    fallback = base / "fallback"
    project = base / "output"
    project.mkdir()
    for package in (local, fallback):
        (package / "scripts").mkdir(parents=True)
        shutil.copyfile(${JSON.stringify(join(ROOT, "scripts", "install_agents.py"))}, package / "scripts" / "install_agents.py")
        (package / "agent-templates").mkdir()
    ia.__file__ = str(local / "scripts" / "install_agents.py")
    os.environ["CODEOPS_PLUGIN_ROOT"] = str(fallback)
`

/**
 * Run an internal-boundary probe in an isolated Python process.
 * @param {string} body - Python statements executed inside the owned fixture context.
 * @returns {unknown} JSON printed by the probe.
 */
function probe(body) {
  const code = PRELUDE + body.split("\n").map((line) => `    ${line}`).join("\n")
  const result = spawnSync("python3", ["-c", code], {
    encoding: "utf8",
    timeout: 10000,
    env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" },
  })
  assert.ifError(result.error)
  assert.equal(result.status, 0, result.stderr)
  return JSON.parse(result.stdout)
}

describe("installer template preflight hardening", () => {
  it("should reject a source-directory link cycle without selecting fallback", () => {
    const result = probe(`
directory = local / "agent-templates"
directory.rmdir()
directory.symlink_to("agent-templates")
try:
    ia.find_plugin_root()
except ia.BriefError as exc:
    print(json.dumps({"error": str(exc), "unchanged": not (project / ".opencode").exists()}))
`)
    assert.match(result.error, /agent-templates/)
    assert.equal(result.unchanged, true)
  })

  it("should reject a required-input link cycle with a bounded template error", () => {
    const result = probe(`
path = local / "agent-templates" / "plan-task-executor.md"
path.symlink_to(path.name)
try:
    ia.read_template(local, "plan-task-executor")
except ia.BriefError as exc:
    print(json.dumps(str(exc)))
`)
    assert.match(result, /agent template/)
  })

  it("should report open and read failures without creating output directories", () => {
    const result = probe(`
path = local / "agent-templates" / "plan-task-executor.md"
path.write_text("valid input", encoding="utf-8")
errors = []
for target in ("open", "fdopen"):
    with patch.object(ia.os, target, side_effect=OSError("injected filesystem failure")):
        try:
            ia.read_template(local, "plan-task-executor")
        except ia.BriefError as exc:
            errors.append(str(exc))
print(json.dumps({"errors": errors, "outputAbsent": not (project / ".opencode").exists()}))
`)
    assert.equal(result.errors.length, 2)
    for (const error of result.errors) assert.match(error, /cannot read agent template.*injected filesystem failure/)
    assert.equal(result.outputAbsent, true)
  })

  it("should read each catalog template once before rendering descriptions and bodies", () => {
    const result = probe(`
for name in ia.ROLE_TO_TEMPLATE.values():
    (local / "agent-templates" / (name + ".md")).write_text(
        "<!--\\ndescription: Stable source\\n-->\\n\\noriginal body\\n", encoding="utf-8")
counts = {}
real_open = ia.os.open
def counted_open(path, flags, *args, **kwargs):
    """Count real template opens and reject any read after preflight."""
    name = pathlib.Path(path).name
    counts[name] = counts.get(name, 0) + 1
    if counts[name] > 1:
        raise OSError("template was read more than once")
    return real_open(path, flags, *args, **kwargs)
sys.argv = ["install_agents.py", "--project", str(project)]
with patch.object(ia.os, "open", side_effect=counted_open), contextlib.redirect_stdout(io.StringIO()):
    status = ia.main()
files = sorted((project / ".opencode" / "agents").glob("*.md"))
print(json.dumps({"status": status, "counts": list(counts.values()), "files": len(files),
                  "bodies": all("original body" in path.read_text() for path in files)}))
`)
    assert.equal(result.status, 0)
    assert.deepEqual(result.counts, Array(12).fill(1))
    assert.equal(result.files, 12)
    assert.equal(result.bodies, true)
  })

  it("should close an opened descriptor if the UTF-8 reader cannot be constructed", () => {
    const result = probe(`
path = local / "agent-templates" / "plan-task-executor.md"
path.write_text("valid input", encoding="utf-8")
descriptor = os.open(path, os.O_RDONLY)
with patch.object(ia.os, "open", return_value=descriptor), patch.object(
        ia.os, "fdopen", side_effect=OSError("reader construction failed")):
    try:
        ia.read_template(local, "plan-task-executor")
    except ia.BriefError:
        pass
try:
    os.fstat(descriptor)
except OSError:
    closed = True
else:
    closed = False
    os.close(descriptor)
print(json.dumps({"closed": closed}))
`)
    assert.deepEqual(result, { closed: true })
  })

  it("should render from validated bytes even if a source changes after preflight", () => {
    const result = probe(`
path = local / "agent-templates" / "plan-task-executor.md"
path.write_text("<!--\\ndescription: Before\\n-->\\n\\noriginal body\\n", encoding="utf-8")
templates = {"plan-task-executor": ia.read_template(local, "plan-task-executor")}
path.write_text("replacement body\\n", encoding="utf-8")
rendered = ia.generate_agent_file(local, "executor", {}, templates)
print(json.dumps({"original": "original body" in rendered, "replacement": "replacement body" in rendered,
                  "description": "description: \\"Before\\"" in rendered}))
`)
    assert.deepEqual(result, { original: true, replacement: false, description: true })
  })

  it("should preflight specialist inputs during check without altering an existing managed catalog", () => {
    const result = probe(`
path = local / "agent-templates" / "plan-task-executor.md"
path.write_text("catalog body\\n", encoding="utf-8")
agents = project / ".opencode" / "agents"
agents.mkdir(parents=True)
catalog = agents / "executor.md"
catalog.write_text(ia.generate_agent_file(local, "executor", {}), encoding="utf-8")
before = catalog.read_bytes()
brief = project / "codeops" / "specialists" / "source-reviewer.md"
brief.parent.mkdir(parents=True)
brief.write_text("---\\nrole: source-reviewer\\nkind: reviewer\\ndescription: Source check\\n---\\n\\nBody\\n", encoding="utf-8")
sys.argv = ["install_agents.py", "--project", str(project), "--roles", "executor", "--check"]
with contextlib.redirect_stdout(io.StringIO()) as output:
    status = ia.main()
print(json.dumps({"status": status, "unchanged": catalog.read_bytes() == before,
                  "files": sorted(path.name for path in agents.iterdir()),
                  "missingReported": "MISSING: source-reviewer" in output.getvalue()}))
`)
    assert.deepEqual(result, { status: 1, unchanged: true, files: ["executor.md"], missingReported: true })
  })

  it("should reject a FIFO brief before reading it during custom dry-run", () => {
    const result = probe(`
brief = project / "codeops" / "specialists" / "source-reviewer.md"
brief.parent.mkdir(parents=True)
os.mkfifo(brief)
try:
    completed = subprocess.run(
        [sys.executable, ia.__file__, "--project", str(project), "--custom", "source-reviewer", "--dry-run"],
        capture_output=True, text=True, timeout=3)
except subprocess.TimeoutExpired:
    result = {"timedOut": True}
else:
    result = {"timedOut": False, "status": completed.returncode, "error": completed.stderr,
              "outputAbsent": not (project / ".opencode").exists()}
print(json.dumps(result))
`)
    assert.equal(result.timedOut, false, "non-regular briefs must be rejected without waiting for input")
    assert.equal(result.status, 1)
    assert.match(result.error, /brief/i)
    assert.equal(result.outputAbsent, true)
  })

  it("should allow a template-directory link to the selected package root", () => {
    const result = probe(`
(local / "agent-templates").rmdir()
(local / "agent-templates").symlink_to(".")
(local / "plan-task-executor.md").write_text("root-local body\\n", encoding="utf-8")
selected = ia.find_plugin_root()
print(json.dumps({"selected": selected == local,
                  "body": "root-local body" in ia.generate_agent_file(selected, "executor", {})}))
`)
    assert.deepEqual(result, { selected: true, body: true })
  })

  it("should reject a relative environment fallback instead of binding it to CWD", () => {
    const result = probe(`
(local / "agent-templates").rmdir()
(fallback / "agent-templates" / "plan-task-executor.md").write_text("fallback body\\n", encoding="utf-8")
os.chdir(base)
os.environ["CODEOPS_PLUGIN_ROOT"] = "fallback"
sys.argv = ["install_agents.py", "--project", str(project), "--roles", "executor", "--dry-run"]
with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()) as errors:
    status = ia.main()
print(json.dumps({"status": status, "error": errors.getvalue(),
                  "outputAbsent": not (project / ".opencode").exists()}))
`)
    assert.equal(result.status, 1)
    assert.match(result.error, /CODEOPS_PLUGIN_ROOT.*absolute/i)
    assert.equal(result.outputAbsent, true)
  })

  it("should report missing and hand-authored outputs without demanding unused templates", () => {
    const result = probe(`
brief = project / "codeops" / "specialists" / "source-reviewer.md"
brief.parent.mkdir(parents=True)
brief.write_text("---\\nrole: source-reviewer\\nkind: reviewer\\ndescription: Source check\\n---\\n\\nBody\\n", encoding="utf-8")
agents = project / ".opencode" / "agents"
agents.mkdir(parents=True)
catalog = agents / "executor.md"
custom = agents / "source-reviewer.md"
states = []
for existing in (False, True):
    if existing:
        catalog.write_text("hand-authored catalog", encoding="utf-8")
        custom.write_text("hand-authored specialist", encoding="utf-8")
    sys.argv = ["install_agents.py", "--project", str(project), "--roles", "executor", "--check"]
    with contextlib.redirect_stdout(io.StringIO()) as output:
        status = ia.main()
    states.append({"status": status, "output": output.getvalue()})
print(json.dumps(states))
`)
    assert.equal(result.length, 2)
    assert.equal(result[0].status, 1)
    assert.match(result[0].output, /MISSING:.*executor\.md/)
    assert.match(result[0].output, /MISSING: source-reviewer/)
    assert.equal(result[1].status, 1)
    assert.match(result[1].output, /HAND-AUTHORED.*executor\.md/)
    assert.match(result[1].output, /HAND-AUTHORED: source-reviewer/)
  })
})
