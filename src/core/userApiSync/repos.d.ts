export interface GitHubUserApiRepo {
  readonly key: 'pdone' | 'ikun' | 'guoyue'
  readonly repository: string
  readonly label: string
  readonly branch: 'main'
  readonly layout: 'latest' | 'versioned' | 'release'
}

export const GITHUB_USER_API_REPOS: readonly GitHubUserApiRepo[]
export const IKUN_REPOSITORY: string
export const VERSION_RXP: RegExp
export { createGitHubUserApiError } from './github'
export function getGitHubUserApiRepo(repository: unknown): GitHubUserApiRepo | null
export function requireGitHubUserApiRepo(repository: unknown): GitHubUserApiRepo
export function getGitHubUserApiSourceGroup(repository: string, version: string, filePath: string): string | null
export function formatUserApiName(name: string): string
export function formatGitHubUserApiName(name: string, remote?: { repository?: string }): string
export function getGitHubUserApiIdKeys(repository: string, version: string, paths: readonly string[]): string[]
export function createGitHubUserApiIds(repository: string, version: string, paths: readonly string[]): string[]
