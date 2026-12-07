/** Required independent repository authority for all runtime scratch operations. */
export interface RepositoryContext {
  /** Repository or worktree directory; Git resolves the canonical owning root. */
  repositoryRoot: string
}

/** Resolve a canonical Git worktree root from an explicit directory, without fallback. */
export declare function resolveRepositoryRoot(directory: string): string | undefined

/** Compute the validated repository's scratch root without provisioning it. */
export declare function codeopsTmpRoot(context: RepositoryContext): string

/** Validate a runtime ID as one strict path component; never rewrite invalid IDs. */
export declare function sanitizeSessionId(runtimeID: string): string

/** Compute the exact runtime-child path with required repository context. */
export declare function sessionTmpDir(runtimeID: string, context: RepositoryContext): string

/** Provision private, effectively ignored storage without adopting foreign runtimes. */
export declare function ensureSessionTmpDir(runtimeID: string, context: RepositoryContext): string

/** Validate existing usable scratch without creating it; unsafe storage throws. */
export declare function validateSessionTmpDir(runtimeID: string, context: RepositoryContext): string
