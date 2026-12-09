const { sha256 } = require('@noble/hashes/sha256')
const { bytesToHex } = require('@noble/hashes/utils')

const GITHUB_USER_API_BRANCH = 'main'
const VERSION_RXP = /^[vV](\d{6})$/

const GITHUB_USER_API_REPOS = Object.freeze([
  Object.freeze({
    key: 'pdone',
    repository: 'pdone/lx-music-source',
    label: 'pdone',
    branch: GITHUB_USER_API_BRANCH,
    layout: 'latest',
  }),
  Object.freeze({
    key: 'ikun',
    repository: 'Macrohard0001/lx-ikun-music-sources',
    label: 'ikun',
    branch: GITHUB_USER_API_BRANCH,
    layout: 'versioned',
  }),
  Object.freeze({
    key: 'guoyue',
    repository: 'guoyue2010/lxmusic-',
    label: 'guoyue',
    branch: GITHUB_USER_API_BRANCH,
    layout: 'release',
  }),
])

const createGitHubUserApiError = (code, detail = '') => Object.assign(
  new Error(detail ? `${code}: ${detail}` : code),
  { code, detail },
)

const getGitHubUserApiRepo = repository => (
  typeof repository == 'string'
    ? GITHUB_USER_API_REPOS.find(repo => repo.repository === repository) ?? null
    : null
)

const requireGitHubUserApiRepo = repository => {
  const repo = getGitHubUserApiRepo(repository)
  if (!repo) throw createGitHubUserApiError('GITHUB_INVALID_RESPONSE', 'repository')
  return repo
}

const getGitHubUserApiSourceGroup = (repository, version, filePath) => {
  const repo = getGitHubUserApiRepo(repository)
  if (!repo || typeof version != 'string' || typeof filePath != 'string' || filePath.includes('\\')) return null

  if (repo.layout == 'latest') {
    if (version !== repo.branch) return null
    const parts = filePath.split('/')
    if (parts.length != 2 || !parts[0] || parts[0].startsWith('.') || parts[1] != 'latest.js') return null
    return parts[0]
  }

  if (!VERSION_RXP.test(version) || !filePath.startsWith(`${version}/`)) return null
  const parts = filePath.substring(version.length + 1).split('/')
  if (parts.some(part => !part || part == '.' || part == '..')) return null
  const fileName = parts.at(-1)
  if (!/\.js$/i.test(fileName) || fileName.length <= 3) return null
  return parts.length > 1 ? parts[0] : version
}

// Matches a backtick-quoted link some scripts put in their @name, such as aya `https://t.me/...`.
const BACKTICK_LINK_RXP = /\s*`[^`]*(?:[a-z][a-z\d+.-]*:\/\/|www\.|t\.me\/)[^`]*`/gi

const formatUserApiName = name => {
  if (typeof name != 'string') return name
  const cleaned = name.replace(BACKTICK_LINK_RXP, '')
  if (cleaned == name) return name
  return cleaned.trim() || name
}

const formatGitHubUserApiName = (name, remote) => {
  const repo = getGitHubUserApiRepo(remote?.repository)
  const displayName = formatUserApiName(name)
  return repo ? `${displayName} · ${repo.label}` : displayName
}

const GRADED_NAME_PREFIX_RXP = /^\d+_\[[A-Z]+\]_?/

const getGitHubUserApiIdKeys = (repository, version, paths) => {
  const repo = getGitHubUserApiRepo(repository)
  if (!repo) throw new Error('Invalid GitHub user API repository')
  if (repo.layout == 'latest') return [...paths]
  const relativePaths = paths.map(item => item.startsWith(`${version}/`) ? item.substring(version.length + 1) : item)
  const nameCounts = new Map()
  // Graded collections prefix files with a rank and grade, such as 001_[A]星海音乐源.js. Both
  // change between releases, so they stay out of the ID to keep a source's ID stable.
  const names = relativePaths.map(item => item.substring(item.lastIndexOf('/') + 1).replace(GRADED_NAME_PREFIX_RXP, ''))
  for (const name of names) nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1)
  return relativePaths.map((item, index) => {
    const name = names[index]
    return `${repository}\n${(nameCounts.get(name) ?? 0) > 1 ? item : name}`
  })
}

const createGitHubUserApiIds = (repository, version, paths) => {
  return getGitHubUserApiIdKeys(repository, version, paths).map(key => {
    return 'user_api_github_' + bytesToHex(sha256(Buffer.from(key, 'utf8'))).substring(0, 16)
  })
}

module.exports = {
  GITHUB_USER_API_REPOS,
  IKUN_REPOSITORY: GITHUB_USER_API_REPOS.find(repo => repo.key == 'ikun').repository,
  VERSION_RXP,
  createGitHubUserApiError,
  getGitHubUserApiRepo,
  requireGitHubUserApiRepo,
  getGitHubUserApiSourceGroup,
  formatUserApiName,
  formatGitHubUserApiName,
  getGitHubUserApiIdKeys,
  createGitHubUserApiIds,
}
