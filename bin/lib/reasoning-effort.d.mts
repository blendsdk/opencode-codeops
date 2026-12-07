/**
 * Type declarations for the CodeOps adaptive reasoning-effort helper.
 *
 * The helper is plain JavaScript so `node --test` can exercise it directly;
 * these declarations give the TypeScript plugin entry point typed access.
 */
import type { RepositoryContext } from "./tmp-hygiene.mjs"

/** A level from the five-level suggestion vocabulary. */
export type EffortLevel = "low" | "medium" | "high" | "xhigh" | "max"

/** How a requested level reached its applied variant, or why it did not. */
export type EffortMapping = "exact" | "alias" | "nearest" | "fail-open"

/** Outcome of resolving one requested level against a model's variants. */
export interface EffortVariantResolution {
  /** Variant key to apply, or `undefined` for a fail-open outcome. */
  variant: RoutingReasoning | undefined
  /** Source of the mapping decision. */
  mapping: EffortMapping
}

/** A reasoning value accepted by `routing.roles.<agent>.reasoning`. */
export type RoutingReasoning =
  | "none"
  | "minimal"
  | "low"
  | "medium"
  | "high"
  | "xhigh"
  | "max"

/** The five levels a plan or skill may suggest. */
export declare const EFFORT_LEVELS: readonly EffortLevel[]

/** Check whether a value is one of the five suggestion levels. */
export declare function isEffortLevel(value: unknown): value is EffortLevel

/** Every accepted mapping source, including the fail-open outcome. */
export declare const EFFORT_MAPPINGS: readonly EffortMapping[]

/** The reasoning values accepted by routing role entries. */
export declare const ROUTING_REASONING_VALUES: readonly RoutingReasoning[]

/** Check whether a value is a valid routing reasoning entry. */
export declare function isRoutingReasoning(value: unknown): value is RoutingReasoning

/** Find the first valid dispatch marker across message text parts. */
export declare function findEffortMarker(texts: unknown): EffortLevel | undefined

/** Candidate sources for {@link resolveEffort}. */
export interface ResolveEffortInput {
  marker?: unknown
  session?: unknown
  routing?: unknown
}

/** Resolve the effective level from the explicit sources, most specific first. */
export declare function resolveEffort(
  input?: ResolveEffortInput
): EffortLevel | RoutingReasoning | undefined

/** Compute the session state-file path inside the session temp directory. */
export declare function sessionEffortPath(sessionID: string, context: RepositoryContext): string

/** Parse session state-file text into a validated level. */
export declare function parseStateFile(text: string): EffortLevel | undefined

/** Read the session's reasoning-effort state file. */
export declare function readSessionEffort(
  sessionID: string,
  context: RepositoryContext
): EffortLevel | undefined

/** Check whether the optional trace environment switch is on. */
export declare function isEffortTraceEnabled(value: unknown): boolean

/** Compute the trace-file path inside the session temp directory. */
export declare function sessionEffortTracePath(sessionID: string, context: RepositoryContext): string

/** Append one content-free trace entry to the session trace file. */
export declare function appendEffortTrace(
  sessionID: string,
  entry: unknown,
  context: RepositoryContext
): boolean

/** Read an agent's explicit reasoning entry from the project routing config. */
export declare function readRoutingReasoning(
  config: unknown,
  agent: unknown
): RoutingReasoning | undefined

/** Extract the model's runtime variant record, when the host exposes one. */
export declare function extractModelVariants(
  model: unknown
): Record<string, unknown> | undefined

/** Normalize a host variant collection (v2 array or v1 record) into a record. */
export declare function normalizeModelVariants(
  variants: unknown
): Record<string, unknown>

/** Check whether a model advertises reasoning support. */
export declare function modelSupportsReasoning(model: unknown): boolean

/** Choose the model variant key to apply for a requested level. */
export declare function selectEffortVariant(
  level: unknown,
  model: unknown
): RoutingReasoning | undefined

/** Resolve the model variant and the disclosure source for a requested level. */
export declare function resolveEffortVariant(
  level: unknown,
  model: unknown
): EffortVariantResolution

/** Restrict one identifier to the capability-line allowlist. */
export declare function sanitizeEffortIdentifier(value: unknown, maxLength?: number): string

/** Input facts for one capability-line disclosure. */
export interface EffortCapabilityInput {
  providerID?: unknown
  modelID?: unknown
  variants?: unknown
  contextLimit?: unknown
  requested?: unknown
  applied?: unknown
  mapping?: unknown
}

/** Build the one-line, content-free effort capability disclosure. */
export declare function buildEffortCapabilityLine(input?: EffortCapabilityInput): string

/** Merge the model's variant options for a level into the request options. */
export declare function applyEffort(
  options: Record<string, unknown>,
  level: unknown,
  model: unknown
): Record<string, unknown>

/** Recursively merge plain objects into a new object. */
export declare function deepMergePlain(
  target: unknown,
  source: unknown
): Record<string, unknown>
