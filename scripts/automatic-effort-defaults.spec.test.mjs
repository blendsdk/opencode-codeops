/**
 * Content specifications for automatic effort defaults and contribution-only opt-out.
 * Documents are read as data: these checks do not execute Markdown instructions
 * or claim to prove live option parsing, state mutation, or model application.
 */
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { describe, it } from "node:test"
import { fileURLToPath } from "node:url"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
/** Complete supported set; other skills keep reference-only effort advice. */
const SKILLS = [
  "make-requirements", "make-plan", "preflight", "grill-me",
  "exec-plan", "retro-requirements", "upgrade-plan",
]
const CONTRACT = "_shared/reasoning-effort.md"

/** Read shipped instructions without importing or executing them. */
function read(path) {
  return readFileSync(join(ROOT, path), "utf8")
}

/**
 * Isolate the existing effort option block, so another option's default or
 * sentinel rules cannot accidentally satisfy an effort assertion.
 * The following peer heading ends the block; subsection headings remain inside.
 */
function effortBlock(path) {
  const content = read(path)
  const heading = /^## [^\n]*auto[- ]effort[^\n]*$/im.exec(content)
  assert.ok(heading, `${path}: needs its existing effort option block`)
  const rest = content.slice(heading.index + heading[0].length)
  const end = rest.search(/^## /m)
  return end === -1 ? rest : rest.slice(0, end)
}

/**
 * Check related contract clauses with separate, useful failure messages.
 * Patterns allow normal wording changes; they deliberately require relationships,
 * not just an unrelated mention of each keyword somewhere in the document.
 * Whitespace normalization makes editorial line wrapping irrelevant.
 */
function clauses(content, expectations, label) {
  const text = content.replace(/\s+/g, " ")
  for (const [meaning, pattern] of expectations) {
    assert.ok(pattern.test(text), `${label}: ${meaning}`)
  }
}

/**
 * Flatten Markdown decoration so stale opt-in claims can be checked across wraps.
 * Only positive opt-in claims are matched; contribution-only opt-out is valid.
 */
function hasStaleOptIn(content) {
  const text = content.replace(/[`*_]/g, "").replace(/\s+/g, " ")
  return [
    /only (?:with|when (?:given|using)|if (?:given|using)) --auto-effort/i,
    /--auto-effort (?:is|remains) (?:strictly )?opt[- ]in/i,
    /(?:automatic|auto)[- ]effort (?:is|remains) (?:strictly )?opt[- ]in/i,
    /(?:without|with no) (?:the )?(?:--auto-effort|effort (?:flag|option))[^.!?]{0,100}(?:advise[- ]only|does not (?:set|apply)|no (?:automatic|state))/i,
    /zero occurrences[^.!?]{0,180}suggestion[- ]only|zero occurrences[^.!?]{0,180}suggestion only/i,
  ].some(pattern => pattern.test(text))
}

describe("stale effort wording detector controls", () => {
  it("should reject old opt-in claims but accept default-on and contribution-only limits", () => {
    for (const text of [
      "Plan authoring applies them only with `--auto-effort`.",
      "Automatic effort is opt-in.",
      "With no effort flag, continue advise-only.",
      "Zero occurrences means the recommended level is a suggestion only.",
    ]) assert.equal(hasStaleOptIn(text), true, text)
    for (const text of [
      "Automatic effort is on by default; --no-auto-effort is contribution-only.",
      "Only with --no-auto-effort, omit automatic child markers.",
      "Without --no-auto-effort, apply the normal automatic policy.",
      "Without capability evidence, actual application is unknown.",
      "Zero occurrences means the normal automatic policy is active.",
    ]) assert.equal(hasStaleOptIn(text), false, text)
  })
})

describe("supported skill instruction contracts", () => {
  for (const skill of SKILLS) {
    const path = `skills/${skill}/SKILL.md`
    it(`should activate ${skill}'s normal policy by default and retain bare enable`, () => {
      clauses(effortBlock(path), [
        ["default activation", /(?:on|enabled|automatic(?:ally)?|apply)[^\n.]{0,100}by default|(?:no|without)[^\n.]{0,50}(?:effort flag|effort option)[\s\S]{0,180}(?:apply|automatic|normal policy)/i],
        ["bare enable is the same policy", /--auto-effort`?[^\n.]{0,180}(?:same|normal|default|backward[- ]compatible)/i],
        ["shared contract link", /_shared\/reasoning-effort\.md/],
        ["normal level", skill === "exec-plan" ? /(?:current|each)[\s\S]{0,100}phase[\s\S]{0,100}(?:suggestion|declared reasoning)/i : /`high`/],
      ], path)
      assert.equal(hasStaleOptIn(effortBlock(path)), false, `${path}: no stale opt-in claim`)
    })

    it(`should reject ${skill}'s malformed pre-sentinel switches before mutation`, () => {
      clauses(effortBlock(path), [
        ["duplicates and conflicts", /(?:duplicate|repeat)[\s\S]{0,160}conflict|conflict[\s\S]{0,160}(?:duplicate|repeat)/i],
        ["empty and invalid values", /empty[\s\S]{0,150}invalid|invalid[\s\S]{0,150}empty/i],
        ["invalid value forms", /(?:invalid|reject)[\s\S]{0,150}(?:value forms?|forms?|spellings?|assignment)/i],
        ["error before state changes", /(?:error|reject)[\s\S]{0,200}before[\s\S]{0,100}(?:mutat|state|set|clear)/i],
        ["first sentinel boundary", /(?:first|before)[^\n.]{0,80}`--`|`--`[^\n.]{0,80}(?:first|before)/i],
        ["post-sentinel content", /after[\s\S]{0,100}`--`[\s\S]{0,180}(?:target|content|not .*option)/i],
      ], path)
    })

    it(`should retain ${skill}'s forced level for the whole run`, () => {
      const content = effortBlock(path)
      clauses(content, [
        ["explicit override", /--auto-effort=(?:<level>|level)/],
        ["whole-run precedence", /(?:forc|explicit)[\s\S]{0,180}(?:whole|entire)[- ]run|(?:whole|entire) run[\s\S]{0,180}(?:forc|explicit)/i],
      ], path)
      for (const level of ["low", "medium", "high", "xhigh", "max"]) {
        assert.match(content, new RegExp("`" + level + "`"), `${path}: accepts ${level}`)
      }
    })

    it(`should make ${skill}'s opt-out contribution-only at entry, dispatch and completion`, () => {
      clauses(effortBlock(path), [
        ["opt-out switch", /--no-auto-effort/],
        ["no set or clear", /(?:neither|do not|must not|never|no)[\s\S]{0,100}set[\s\S]{0,100}clear/i],
        ["automatic child markers suppressed", /(?:suppress|omit|no |do not|must not)[\s\S]{0,140}automatic[\s\S]{0,100}(?:child|dispatch|packet)[\s\S]{0,70}marker/i],
        ["independent explicit choices survive", /(?:preserv|retain|keep)[\s\S]{0,100}explicit[\s\S]{0,100}(?:marker|dispatch)[\s\S]{0,100}routing/i],
        ["shared influence notice", /(?:shared|concurrent)[\s\S]{0,180}(?:influenc|affect|effective effort|change)/i],
        ["cleanup only after own activation", /(?:only|if)[\s\S]{0,100}(?:invocation|run)[\s\S]{0,100}(?:successfully set|activated|activation)/i],
        ["remember successful activation locally", /(?:local|track|remember)[\s\S]{0,160}(?:success|activat|set)/i],
        ["opt-out does not clear on entry or exit", /(?:opt[- ]out|opted[- ]out|--no-auto-effort)[\s\S]{0,220}(?:entry|start)[\s\S]{0,100}(?:exit|completion|end)/i],
      ], path)
    })

    it(`should report ${skill}'s request honestly and fail advise-only without fallback`, () => {
      const content = effortBlock(path)
      clauses(content, [
        ["request notice", /automatic effort requested/i],
        ["recorded is not applied", /record[\s\S]{0,180}(?:not|separat|unknown)[\s\S]{0,100}(?:appl|variant)/i],
        ["capability evidence", /(?:capability|CodeOps effort:)[\s\S]{0,200}(?:appl|mapping|evidence)/i],
        ["no application inference without evidence", /(?:without|absent|no)[\s\S]{0,100}(?:evidence|capability)[\s\S]{0,180}(?:unknown|unavailable|not infer)/i],
        ["failure notice and continuation", /(?:fail|unavailable)[\s\S]{0,180}advise[- ]only/i],
        ["no OS-temp fallback", /(?:no|without|never|do not)[^\n.]{0,100}(?:OS[- ]temp|system temp)[^\n.]{0,70}fallback/i],
      ], path)
      assert.doesNotMatch(content, /Auto-effort active[^`\n]*applied for this run/i)
    })
  }

  it("should leave an unsupported skill without automatic state contribution", () => {
    const content = read("skills/techdocs/SKILL.md")
    assert.doesNotMatch(content, /codeops_effort\.py["']?\s+(?:set|clear)/)
    assert.doesNotMatch(content, /automatic effort (?:is )?(?:on|enabled) by default/i)
  })

  it("should use xhigh for thorough preflight without implicitly selecting canonical max", () => {
    clauses(read("skills/preflight/SKILL.md"), [
      ["thorough level", /--thorough[^\n.]{0,100}`xhigh`|`xhigh`[^\n.]{0,100}--thorough/],
    ], "preflight")
    clauses(read(CONTRACT), [
      ["max guard", /(?:canonical )?`max`[^\n.]{0,100}explicit[- ]only|explicit[- ]only[^\n.]{0,100}`max`/i],
      ["provider alias exception", /DeepSeek[\s\S]{0,160}xhigh\s*(?:→|->)\s*max/i],
    ], CONTRACT)
  })
})

describe("phase lifecycle and shared effort contract", () => {
  for (const path of [CONTRACT, "skills/exec-plan/SKILL.md", "skills/exec-plan/execution-protocol.md"]) {
    it(`should document phase-following cleanup and forced precedence in ${path}`, () => {
      clauses(read(path), [
        ["no-suggestion phase", /(?:without|no|missing)[^\n.]{0,70}(?:suggestion|reasoning)/i],
        ["default and bare mode", /(?:default|bare)[\s\S]{0,100}(?:bare|phase[- ]following)/i],
        ["clear preceding contribution then inherit", /clear[\s\S]{0,120}(?:preceding|previous|contribution)[\s\S]{0,120}(?:then|and)[\s\S]{0,70}inherit/i],
        ["clear only this run's preceding contribution", /(?:this run|this invocation|own)[\s\S]{0,120}(?:preceding|previous|contribution)|(?:preceding|previous|contribution)[\s\S]{0,120}(?:this run|this invocation|own)/i],
        ["no invented level", /(?:do not|must not|never|without)[^\n.]{0,100}(?:invent|fabricat)/i],
        ["forced exception for no suggestion", /(?:forc|--auto-effort=<level>)[\s\S]{0,260}(?:retain|keep|precedence)[\s\S]{0,180}(?:no[- ]suggestion|without a suggestion|without .*suggestion)/i],
        ["forced automatic child markers", /(?:forc|--auto-effort=<level>)[\s\S]{0,350}(?:automatic(?:ally)?)[\s\S]{0,100}(?:child|marker)/i],
      ], path)
    })
  }

  it("should disclose both shared influence and the unconditional completion-clear limitation", () => {
    clauses(read(CONTRACT), [
      ["shared state", /(?:runtime[- ]shared|shared[^\n.]{0,80}(?:state|runtime))/i],
      ["opt-out cannot isolate effort", /(?:concurrent|another run)[\s\S]{0,180}(?:opted[- ]out|opt[- ]out)[\s\S]{0,100}(?:effort|influenc)|opt[- ]out[\s\S]{0,180}concurrent/i],
      ["completion may clear newer contribution", /completion[\s\S]{0,200}clear[\s\S]{0,160}(?:newer|concurrent)[\s\S]{0,100}(?:contribution|state)/i],
      ["no ownership-safe claim", /(?:not|no|neither)[^\n.]{0,100}(?:ownership[- ]safe|session[- ]isolat)/i],
      ["avoid simultaneous workflows", /avoid[\s\S]{0,100}(?:simultaneous|concurrent)[\s\S]{0,100}(?:workflow|automatic[- ]effort)/i],
    ], CONTRACT)
  })

  it("should list exactly the supported seven skill policies in the shared table", () => {
    const tables = read(CONTRACT).match(/(?:^\|.*\|\s*$\n?)+/gm) ?? []
    const table = tables.find(text => text.includes("| `make-requirements` |"))
    assert.ok(table, "shared contract needs the supported-skill policy table")
    const names = [...table.matchAll(/^\| `([a-z-]+)` \|/gm)].map(match => match[1])
    assert.deepEqual(names.sort(), [...SKILLS].sort())
    assert.match(table, /`preflight`[^\n]*`xhigh`[^\n]*--thorough/)
    assert.match(table, /`exec-plan`[^\n]*(?:phase|suggestion)/i)
  })
})

describe("owning instruction consistency", () => {
  for (const path of [
    "_shared/quality-profile.md", "_shared/coverage-hunt.md",
    "skills/exec-plan/execution-protocol.md",
  ]) {
    it(`should retain explicit routing but suppress automatically selected opt-out markers in ${path}`, () => {
      clauses(read(path), [
        ["opt-out exception", /--no-auto-effort/],
        ["coverage or phase selection is automatic", /(?:coverage|phase)[\s\S]{0,160}(?:derived|select|automatic)/i],
        ["suppress automatic marker", /(?:suppress|omit|do not|must not)[\s\S]{0,180}(?:automatic|derived)[\s\S]{0,120}(?:marker|effort=)/i],
        ["preserve explicit markers and routing", /(?:preserv|retain|keep)[\s\S]{0,100}explicit[\s\S]{0,120}(?:marker|effort)[\s\S]{0,100}routing/i],
      ], path)
    })
  }

  it("should state the opt-out exception in coverage packet and allocation rules", () => {
    const content = read("_shared/coverage-hunt.md")
    for (const area of ["packet", "allocation"]) {
      const nearbyOptOut = new RegExp(
        `${area}[\\s\\S]{0,1200}--no-auto-effort|--no-auto-effort[\\s\\S]{0,1200}${area}`, "i",
      )
      assert.match(content, nearbyOptOut, `${area} rules must include the opt-out exception`)
    }
  })

  it("should give forced whole-run effort precedence over automatic coverage allocation", () => {
    clauses(read("_shared/coverage-hunt.md"), [
      ["forced level wins", /(?:forc|--auto-effort=<level>)[\s\S]{0,220}(?:precedence|overrid|instead|retain|use)/i],
      ["coverage child markers use that override", /(?:forc|--auto-effort=<level>)[\s\S]{0,350}(?:child|packet|marker)/i],
    ], "coverage allocation")
  })

  for (const path of [
    CONTRACT, "_shared/quality-profile.md", "_shared/coverage-hunt.md",
    "skills/exec-plan/execution-protocol.md", "skills/setup-routing/routing.md", "README.md",
  ]) {
    it(`should remove active opt-in contradictions from ${path}`, () => {
      assert.equal(hasStaleOptIn(read(path)), false, path)
    })
  }

  it("should document defaults and contribution-only opt-out in README and routing guidance", () => {
    for (const path of ["README.md", "skills/setup-routing/routing.md"]) {
      clauses(read(path), [
        ["default-on policy", /(?:automatic|auto)[- ]effort[\s\S]{0,160}(?:by default|default[- ]on)/i],
        ["opt-out switch", /--no-auto-effort/],
        ["bounded opt-out", /contribution[- ]only|(?:opt[- ]out|--no-auto-effort)[\s\S]{0,220}(?:shared|concurrent)/i],
      ], path)
    }
  })

  it("should correct the current authoring policy clause without using historical registers as an oracle", () => {
    const content = read("requirements/RD-03-independence-and-effort.md")
    const clause = content.match(/\*\*FR-13\b[\s\S]*?(?=\n- \[|\n###|$)/)?.[0]
    assert.ok(clause, "current policy clause must remain present")
    assert.equal(hasStaleOptIn(clause), false, "authoring must no longer require explicit enable")
    clauses(clause, [
      ["default activation", /(?:by default|default[- ]on)/i],
      ["explicit opt-out", /--no-auto-effort/],
      ["thorough and provider mapping retained", /--thorough[\s\S]*xhigh[\s\S]*DeepSeek[\s\S]*max/],
    ], "current authoring policy")
  })
})
