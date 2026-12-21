/**
 * Specification tests for deliver auto-design and layout wiring.
 *
 * Pins the deliver root workflow, downward-only context inheritance, the
 * narrow minor-note clause, preserved token-only rules, and layout awareness.
 *
 * @module deliver-auto-design-layout-content.spec.test
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, it } from "node:test"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const flat = (value) => value.replace(/\s+/g, " ").trim()
const read = (path) => readFileSync(join(ROOT, path), "utf8")

describe("ST-48 auto-design deliver root workflow", () => {
  it("should list deliver as a supported workflow and define its root context", () => {
    const text = flat(read("_shared/auto-design.md"))
    assert.match(text, /closed allowlist is `make-requirements`, `make-plan`, `preflight`, `exec-plan`, and `deliver`/)
    assert.match(text, /deliver invocation itself is the root workflow activation/i)
    assert.match(text, /no `--auto-design` token is required on the deliver entry/i)
    assert.match(text, /assigns the root invocation ID/i)
    assert.match(text, /downward-only context/i)
    assert.match(text, /make-plan, preflight, and exec-plan/i)
    assert.match(text, /inherit that root context instead of minting a second root ID/i)
    assert.match(text, /passes `--auto-design`/i)
    assert.match(text, /reserved categories and permission state remain unchanged/i)
  })

  it("should carry no client-mode field and amend only the narrow minor-note risk wording", () => {
    const text = flat(read("_shared/auto-design.md"))
    assert.match(text, /no interactivity or client\/mode field/i)
    assert.match(text, /learned only from the question tool's classified result/i)
    assert.match(text, /deliver \+ auto-design/i)
    assert.match(text, /eligible minor \(🟡\) preflight plan-document notes/i)
    assert.match(text, /delegated provenance/i)
    assert.match(text, /technical report-note class, not risk acceptance/i)
    assert.match(text, /reserved, security, and scope risks remain unchanged/i)
    assert.match(text, /never silently accept or waive risk/i)
    assert.match(text, /narrow deliver\+auto-design minor plan-document note clause/i)
  })

  it("should preserve token-only rules for other workflows", () => {
    const text = flat(read("_shared/auto-design.md"))
    assert.match(text, /Only exactly one standalone token `--auto-design` before the first `--` end-of-options sentinel activates this policy/)
    assert.match(text, /A child may narrow authority but never widen it/)
    assert.match(text, /An unsupported child fails closed/)
    assert.match(text, /A later independent invocation is in \*\*Default mode\*\* unless its own arguments contain `--auto-design`/)
  })
})

describe("ST-48 layout convention deliver awareness", () => {
  it("should list deliver as layout-aware and resolve its folders and nested feature", () => {
    const text = flat(read("_shared/layout-convention.md"))
    assert.match(text, /Every layout-aware skill \(`roadmap`, `make-requirements`, `make-plan`, `exec-plan`, `preflight`, `upgrade-plan`, `retro-requirements`, `techdocs`, `deliver`\)/)
    assert.match(text, /deliver resolves flat and nested plan folders, registers, and the nested feature before branch or file changes/i)
  })
})
