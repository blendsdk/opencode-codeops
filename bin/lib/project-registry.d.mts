/**
 * Type declarations for the per-user project registry.
 */

/** One registered project. */
export interface RegistryEntry {
  path: string
  registeredAt: string
  lastSeen: string
}

/** The registry file content. */
export interface Registry {
  schema: number
  projects: RegistryEntry[]
}

/** Result of reading or changing the registry. */
export type RegistryResult = { ok: true; registry: Registry } | { ok: false; reason: string }

export declare const REGISTRY_SCHEMA: number
export declare const DEFAULT_SCAN_DEPTH: number
export declare const REGISTER_USAGE: string

export declare function registryPath(home?: string): string
export declare function readRegistry(home?: string): RegistryResult
export declare function updateRegistry(home: string, mutate: (registry: Registry) => Registry): RegistryResult
export declare function projectRoot(directory: string): string | undefined
export declare function isMainWorktree(root: string): boolean
export declare function isCodeOpsProject(root: string): boolean
export declare function installedVersion(root: string): { installed: boolean; version: string | undefined }
export declare function contains(folder: string, path: string): boolean
export declare function folderState(path: string): string
export declare function scanFolders(
  folders: string[],
  options?: { depth?: number }
): { projects: string[]; missingFolders: string[]; unreachableFolders: string[]; unreadable: number; scanned: string[] }
export declare function registerProject(root: string | undefined, options?: { home?: string }): boolean
export declare function registerProjectsCommand(
  args: string[],
  io?: { home?: string; log?: (line: string) => void; error?: (line: string) => void }
): number
