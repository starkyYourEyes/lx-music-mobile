export interface GitHubUserApiLimits {
  readonly maxScriptBytes: number
  readonly maxFiles: number
  readonly maxTotalBytes: number
  readonly maxConcurrency: number
  readonly maxArchiveBytes: number
  readonly maxArchiveEntries: number
}

export interface GitHubUserApiSnapshotFile {
  path: string
  blobSha: string
  size: number
  group: string
}

export interface GitHubUserApiRelease {
  version: string
  asset: {
    name: string
    url: string
    size: number
    sha256: string | null
  }
}

export interface GitHubUserApiSnapshot {
  repository: string
  commitSha: string
  version: string
  files: GitHubUserApiSnapshotFile[]
}

export interface GitHubUserApiRemoteInfo {
  provider: 'github'
  repository: string
  version: string
  group: string
  path: string
  blobSha: string
  commitSha: string
}

export interface GitHubUserApiDownload {
  invalidReason?: string
  script: string
  remote: GitHubUserApiRemoteInfo
}

export interface GitHubUserApiError extends Error {
  code: string
  detail: string
}

export const GITHUB_USER_API_LIMITS: Readonly<GitHubUserApiLimits>

export const createGitHubUserApiError: (
  code: string,
  detail?: string,
) => GitHubUserApiError

export const parseGitHubUserApiSnapshot: (
  repository: string,
  branchData: unknown,
  treeData: unknown,
) => GitHubUserApiSnapshot

export const parseGitHubUserApiRelease: (repository: string, releaseData: unknown) => GitHubUserApiRelease

export const parseGitHubUserApiReleaseArchive: (
  repository: string,
  release: GitHubUserApiRelease,
  commitSha: string,
  archive: Uint8Array,
) => { snapshot: GitHubUserApiSnapshot, scripts: Map<string, Uint8Array> }

export const computeGitBlobSha: (data: Uint8Array) => string

export const buildGitHubUserApiRawUrl: (
  repository: string,
  commitSha: string,
  filePath: string,
) => string

export const buildGitHubUserApiCdnUrl: (
  repository: string,
  commitSha: string,
  filePath: string,
) => string

export const downloadGitHubUserApiScripts: (
  snapshot: GitHubUserApiSnapshot,
  fetchScript: (file: GitHubUserApiSnapshotFile) => string | Promise<string>,
) => Promise<GitHubUserApiDownload[]>
