import type { GitHubUserApiSnapshot, GitHubUserApiDownload, GitHubUserApiSnapshotFile } from './github'
export function createGitHubClient(request?: typeof fetch): {
  getSnapshot: (repository: string) => Promise<GitHubUserApiSnapshot>
  downloadSnapshot: (snapshot: GitHubUserApiSnapshot) => Promise<GitHubUserApiDownload[]>
  testRepository: (repository: string) => Promise<{ version: string, count: number }>
}
export function buildGitHubReplacement(existing: LX.UserApi.UserApiInfo[], items: GitHubUserApiDownload[], repository: string): {
  nextApis: LX.UserApi.UserApiInfo[]
  scriptsToSave: Array<[string, string]>
  skipped: string[]
  idMap: Record<string, string>
}
export function verifyScriptBlob(file: GitHubUserApiSnapshotFile, script: string): string
export function verifyScriptBlob(file: GitHubUserApiSnapshotFile, script: Uint8Array): Uint8Array
