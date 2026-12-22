export interface PrecacheFileEntry {
  path: string
  url: string
  bytes: number
}

export interface PrecacheManifest {
  version: string
  base: string
  urls: string[]
  files: PrecacheFileEntry[]
  totalBytes: number
}

export function normalizeBase(base?: string): string
export function shouldPrecacheFile(relPosixPath: string): boolean
export function toPrecacheUrl(relPosixPath: string, base?: string): string
export function resolveUrlForBase(scopeRelativeUrl: string, base?: string): string
export function computePrecacheVersion(
  entries: ReadonlyArray<{ path: string; content: Buffer | Uint8Array }>,
  base?: string,
): string
export function collectPrecacheManifest(
  distDir: string,
  options?: { base?: string },
): PrecacheManifest
export function renderServiceWorker(templateSource: string, manifest: PrecacheManifest): string
export function generateServiceWorker(options?: {
  distDir?: string
  templatePath?: string
  outPath?: string
  base?: string
}): PrecacheManifest
