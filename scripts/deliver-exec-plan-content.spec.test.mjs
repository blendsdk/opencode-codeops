/**
 * Specification tests for exec-plan deliver wiring.
 *
 * Pins all-[x] hook resume, completion evidence grammar, blocked task
 * restore, pause records, spec-first red-phase handling, candidate override,
 * CI override reference, Refs wording, and the parking commit exception.
 *
 * @module deliver-exec-plan-content.spec.test
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, it } from "node:test"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const flat = (value) => value.replace(/\s+/g, " ").trim()
const read = (path) => flat(readFileSync(join(ROOT, path), "utf8"))
const skill = () => read("skills/exec-plan/SKILL.md")
const protocol = () => read("skills/exec-plan/execution-protocol.md")
const modes = () => read("skills/exec-plan/commit-modes.md")

describe("ST-51 exec-plan deliver resume and completion evidence", () => {
  it("should define all-[x] hook resume for deliver and completion evidence grammar", () => {
    const s = skill()
    const p = protocol()
    assert.match(s, /all-`\[x\]` plan invoked by deliver with missing plan-end completion evidence/i)
    assert.match(s, /runs the idempotent plan-end hooks/i)
    assert.match(s, /final verify if not recorded for the verified head/i)
    assert.match(s, /keep the normal all-`\[x\]` stop for non-deliver callers/i)
    assert.match(p, /## Delivery verification/)
    assert.match(p, /- final-verify: pass/)
    assert.match(p, /- verified-head: <40-64 lowercase hex>/)
    assert.match(p, /- verified-at: <YYYY-MM-DD HH:MM>/)
    assert.match(p, /- ci-closure: settled\|active\|red/)
    assert.match(p, /no `outcome-pushed` flag is stored/i)
    assert.match(p, /derives `--outcome-pushed` for `stage` by comparing the local/i)
    assert.match(p, /after worktree\/evidence cleanliness is established/i)
    assert.match(protocol(), /verified-head` equals it or is an ancestor with only ledger-only commits/i)
    assert.match(p, /`05-findings\.md` under the plan folder and the resolved plan\/feature roadmap file/i)
    assert.match(p, /malformed\/missing evidence is treated as final verify missing \(`exec`\)/i)
    assert.match(p, /all-`\[x\]` resume re-runs final verify unless the evidence is current and passing/i)
    assert.match(p, /committed and pushed before `stage` claims done/i)
  })

  it("should define blocked task notes, restoration, pause records, and routine hooks", () => {
    const s = skill()
    const p = protocol()
    assert.match(p, /when a deliver question blocks task\(s\), exec-plan marks them `\[!\]` with `Blocked: <short reason>` and reports the task IDs/i)
    assert.match(p, /deliver rewrites the note with `deliver: Q<n>\/AR-<n>` references after `park` allocates IDs/i)
    assert.match(p, /uses the existing sanctioned hand edit \(`\[ \]`, drop blocked suffix\)/i)
    assert.match(p, /do not add a parser mutation state/i)
    assert.match(p, /restore only when every `deliver:` reference names a resolved deliver question\/AR, otherwise leave `\[!\]` and stop `blocked-task`/i)
    assert.match(s, /pauses use the question tool and return the shared pending-question record to deliver/i)
    assert.match(s, /non-interactive decision → park/i)
    assert.match(s, /non-interactive routine → skip\/list/i)
    assert.match(s, /non-interactive failure → stop/i)
    assert.match(s, /interactive cancellation → re-ask\/stop locally/i)
    assert.match(s, /`kind: "routine"` records \(`exec-plan\/techdocs`, `exec-plan\/analyze-project`\)/i)
    assert.match(s, /non-interactive runs skip\/list them while TUI asks them inline/i)
    assert.match(s, /normal-mode chat wording intact/i)
  })
})

describe("ST-51 exec-plan spec-first, candidate, CI, Refs, and parking wiring", () => {
  it("should define the deliver plan Red verify and evidence-task rule", () => {
    const p = protocol()
    const m = modes()
    assert.match(p, /deliver plan Step with `\*\*Red verify\*\*` and tasks tagged `\[spec-author\]`\/`\[red-phase\]`/i)
    assert.match(p, /`\[spec-author\]` tasks author the declared spec from ST-cases/i)
    assert.match(p, /`\[red-phase\]` tasks are verified by observing the expected failures from `Red verify` only/i)
    assert.match(p, /a red-phase evidence pass, not a green test run/i)
    assert.match(p, /Both are evidence tasks marked complete without committing/i)
    assert.match(p, /the slice's green task runs `Task verify` green, promotes `\[x\]`, and commits the spec and implementation together/i)
    assert.match(m, /deliver plan execution rule/i)
    assert.match(m, /Red verify/i)
    assert.match(p, /Candidate batch/i)
  })

  it("should include candidate override, CI override, Refs wording, and parking commit exception", () => {
    const s = skill()
    const p = protocol()
    const m = modes()
    assert.match(m, /in `--auto-commit`, no batch question is asked, nothing is filed or auto-created, and candidates stay pending in the plan\/report ledger and are listed/i)
    assert.match(m, /TUI batch remains unchanged/i)
    assert.match(p, /deliver uses the bounded-watch override in \[ci-watch\]\(\.\.\/\.\.\/_shared\/ci-watch\.md\)/i)
    assert.match(p, /wait only an already-running session watcher; otherwise one status check; `watching` stops `ci-watch-active`/i)
    assert.match(p, /keep `Refs: #12` \/ `Refs: owner\/repo#N` as the trailer/i)
    assert.match(p, /keep PR-body line `Refs <issue ref>` distinct/i)
    assert.match(p, /no closing keyword/i)
    assert.match(m, /while a task is `\[~\]`\/blocked or the worktree has uncommitted `\[~\]` leftovers, deliver may commit and push only deliver-owned plan\/register\/question artifacts/i)
    assert.match(m, /must never stage implementation files or mark a task verified/i)
    assert.match(m, /must preserve hooks/i)
    assert.match(m, /pushed commit contains no code change/i)
    assert.match(m, /explicit owner exception to "never commit while `\[~\]`"/i)
    assert.match(m, /normal commit gating otherwise stays unchanged/i)
    assert.match(s, /deliver/i)
  })
})
