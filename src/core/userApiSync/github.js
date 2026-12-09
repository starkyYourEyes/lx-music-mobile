const { sha1 } = require('@noble/hashes/sha1')
const { sha256 } = require('@noble/hashes/sha256')
const { bytesToHex } = require('@noble/hashes/utils')
const { VERSION_RXP, requireGitHubUserApiRepo, getGitHubUserApiSourceGroup, createGitHubUserApiError } = require('./repos')
const { readZipEntries } = require('./zipReader')

const SHA_RXP = /^[0-9a-f]{40}$/i
const SHA256_DIGEST_RXP = /^sha256:([0-9a-f]{64})$/i
const ENTRY_TYPES = new Set(['blob', 'tree', 'commit'])

const GITHUB_USER_API_LIMITS = Object.freeze({
  maxScriptBytes: 9_000_000,
  maxFiles: 200,
  maxTotalBytes: 50_000_000,
  maxConcurrency: 4,
  maxArchiveBytes: 50_000_000,
  maxArchiveEntries: 500,
})

const assertTreeEntry = item => {
  if (!item || !ENTRY_TYPES.has(item.type) || typeof item.path != 'string' || !item.path) {
    throw createGitHubUserApiError('GITHUB_INVALID_RESPONSE', 'tree entry')
  }
  if ((item.type == 'commit' || item.type == 'tree') && !SHA_RXP.test(item.sha ?? '')) {
    throw createGitHubUserApiError('GITHUB_INVALID_RESPONSE', item.path)
  }
  if (item.type == 'blob' &&
    (!SHA_RXP.test(item.sha ?? '') || !Number.isSafeInteger(item.size) || item.size < 0)) {
    throw createGitHubUserApiError('GITHUB_INVALID_RESPONSE', item.path)
  }
}

const assertBatchLimits = files => {
  if (files.length > GITHUB_USER_API_LIMITS.maxFiles) {
    throw createGitHubUserApiError('GITHUB_BATCH_LIMIT', 'file count')
  }

  let totalBytes = 0
  for (const file of files) {
    if (file.size > GITHUB_USER_API_LIMITS.maxScriptBytes) {
      throw createGitHubUserApiError('GITHUB_BATCH_LIMIT', file.path)
    }
    totalBytes += file.size
    if (totalBytes > GITHUB_USER_API_LIMITS.maxTotalBytes) {
      throw createGitHubUserApiError('GITHUB_BATCH_LIMIT', 'total bytes')
    }
  }
}

const exceedsBatchLimits = files => {
  if (files.length > GITHUB_USER_API_LIMITS.maxFiles) return true
  let totalBytes = 0
  for (const file of files) totalBytes += file.size
  return totalBytes > GITHUB_USER_API_LIMITS.maxTotalBytes
}

const getPathDepth = file => file.path.split('/').length

/**
 * Repositories change shape without notice. When everything found is too much to import, drop the
 * deepest folder level and try again: a top-level folder such as A级 holds the current sources,
 * while deeper ones such as 全版本收集/<series>/ hold archived versions. A list that is already
 * within the limits is returned as is.
 */
const fitWithinBatchLimits = files => {
  let kept = files
  while (exceedsBatchLimits(kept)) {
    const deepest = kept.reduce((depth, file) => Math.max(depth, getPathDepth(file)), 0)
    const shallower = kept.filter(file => getPathDepth(file) < deepest)
    if (!shallower.length) break
    kept = shallower
  }
  return kept
}

const parseGitHubUserApiSnapshot = (repository, branchData, treeData) => {
  const repo = requireGitHubUserApiRepo(repository)
  if (repo.layout == 'release') throw createGitHubUserApiError('GITHUB_INVALID_RESPONSE', 'repository layout')
  const commitSha = branchData?.commit?.sha
  if (!SHA_RXP.test(commitSha ?? '')) {
    throw createGitHubUserApiError('GITHUB_INVALID_RESPONSE', 'commit SHA')
  }
  if (!treeData || !Array.isArray(treeData.tree) || typeof treeData.truncated != 'boolean') {
    throw createGitHubUserApiError('GITHUB_INVALID_RESPONSE', 'tree')
  }
  if (treeData.truncated) throw createGitHubUserApiError('GITHUB_TREE_TRUNCATED')

  treeData.tree.forEach(assertTreeEntry)

  let version = repo.branch
  if (repo.layout == 'versioned') {
    const versions = treeData.tree.flatMap(item => {
      if (item.type != 'tree' || item.path.includes('/')) return []
      const match = VERSION_RXP.exec(item.path)
      return match ? [{ path: item.path, number: Number(match[1]) }] : []
    }).sort((a, b) => b.number - a.number || b.path.localeCompare(a.path))
    if (!versions.length) throw createGitHubUserApiError('GITHUB_VERSION_NOT_FOUND')
    version = versions[0].path
  }

  const files = fitWithinBatchLimits(treeData.tree.flatMap(item => {
    if (item.type != 'blob') return []
    const group = getGitHubUserApiSourceGroup(repo.repository, version, item.path)
    if (!group) return []
    return [{
      path: item.path,
      blobSha: item.sha,
      size: item.size,
      group,
    }]
  }))
  if (!files.length) throw createGitHubUserApiError('GITHUB_SCRIPTS_NOT_FOUND')

  assertBatchLimits(files)
  return { repository: repo.repository, commitSha, version, files }
}

const parseGitHubUserApiRelease = (repository, releaseData) => {
  const repo = requireGitHubUserApiRepo(repository)
  if (repo.layout != 'release') throw createGitHubUserApiError('GITHUB_INVALID_RESPONSE', 'repository layout')
  if (!releaseData || typeof releaseData != 'object' || releaseData.draft || !Array.isArray(releaseData.assets)) {
    throw createGitHubUserApiError('GITHUB_INVALID_RESPONSE', 'release')
  }
  const version = releaseData.tag_name
  if (typeof version != 'string' || !VERSION_RXP.test(version)) {
    throw createGitHubUserApiError('GITHUB_VERSION_NOT_FOUND', String(version ?? ''))
  }

  const zipAssets = releaseData.assets.filter(asset => typeof asset?.name == 'string' && /\.zip$/i.test(asset.name))
  const asset = zipAssets.find(item => item.name == `${version}.zip`) ?? (zipAssets.length == 1 ? zipAssets[0] : null)
  if (!asset) throw createGitHubUserApiError('GITHUB_SCRIPTS_NOT_FOUND', `${version}.zip`)

  const url = asset.browser_download_url
  const downloadPrefix = `https://github.com/${repo.repository}/releases/download/`
  if (typeof url != 'string' || !url.startsWith(downloadPrefix) ||
    !Number.isSafeInteger(asset.size) || asset.size <= 0) {
    throw createGitHubUserApiError('GITHUB_INVALID_RESPONSE', asset.name)
  }
  if (asset.size > GITHUB_USER_API_LIMITS.maxArchiveBytes) {
    throw createGitHubUserApiError('GITHUB_BATCH_LIMIT', asset.name)
  }
  let sha256 = null
  if (asset.digest != null) {
    const match = typeof asset.digest == 'string' ? SHA256_DIGEST_RXP.exec(asset.digest) : null
    if (!match) throw createGitHubUserApiError('GITHUB_INVALID_RESPONSE', `${asset.name} digest`)
    sha256 = match[1].toLowerCase()
  }
  return { version, asset: { name: asset.name, url, size: asset.size, sha256 } }
}

const computeGitBlobSha = data => bytesToHex(sha1.create()
  .update(Buffer.from(`blob ${data.length}\0`))
  .update(data)
  .digest())

const parseGitHubUserApiReleaseArchive = (repository, release, commitSha, archive) => {
  const repo = requireGitHubUserApiRepo(repository)
  if (repo.layout != 'release') throw createGitHubUserApiError('GITHUB_INVALID_RESPONSE', 'repository layout')
  if (!SHA_RXP.test(commitSha ?? '')) {
    throw createGitHubUserApiError('GITHUB_INVALID_RESPONSE', 'commit SHA')
  }
  const { version, asset } = release
  if (!(archive instanceof Uint8Array) || archive.length != asset.size) {
    throw createGitHubUserApiError('GITHUB_INVALID_RESPONSE', `${asset.name} size`)
  }
  if (archive.length > GITHUB_USER_API_LIMITS.maxArchiveBytes) {
    throw createGitHubUserApiError('GITHUB_BATCH_LIMIT', asset.name)
  }
  if (asset.sha256 != null && bytesToHex(sha256(archive)) != asset.sha256) {
    throw createGitHubUserApiError('GITHUB_INVALID_RESPONSE', `${asset.name} digest`)
  }

  let entries
  try {
    entries = readZipEntries(archive, {
      maxEntries: GITHUB_USER_API_LIMITS.maxArchiveEntries,
      maxEntryBytes: GITHUB_USER_API_LIMITS.maxScriptBytes,
      maxTotalBytes: GITHUB_USER_API_LIMITS.maxTotalBytes,
    })
  } catch (err) {
    if (err?.code != 'ZIP_INVALID') throw err
    throw createGitHubUserApiError('GITHUB_BATCH_LIMIT', `${asset.name}: ${err.detail}`)
  }

  const selected = fitWithinBatchLimits(entries.flatMap(entry => {
    // Releases normally wrap everything in a folder named after the tag; tolerate archives that do not.
    const path = entry.path.startsWith(`${version}/`) ? entry.path : `${version}/${entry.path}`
    const group = getGitHubUserApiSourceGroup(repo.repository, version, path)
    if (!group) return []
    return [{ path, group, size: entry.data.length, data: entry.data }]
  }))
  if (!selected.length) throw createGitHubUserApiError('GITHUB_SCRIPTS_NOT_FOUND')

  assertBatchLimits(selected)
  const scripts = new Map()
  const files = selected.map(({ path, group, size, data }) => {
    const blobSha = computeGitBlobSha(data)
    scripts.set(blobSha, data)
    return { path, group, size, blobSha }
  })
  return { snapshot: { repository: repo.repository, commitSha, version, files }, scripts }
}

const buildGitHubUserApiRawUrl = (repository, commitSha, filePath) => {
  const repo = requireGitHubUserApiRepo(repository)
  if (!SHA_RXP.test(commitSha ?? '')) {
    throw createGitHubUserApiError('GITHUB_INVALID_RESPONSE', 'commit SHA')
  }
  if (typeof filePath != 'string' || !filePath) {
    throw createGitHubUserApiError('GITHUB_INVALID_RESPONSE', 'file path')
  }
  const encodedPath = filePath.split('/').map(encodeURIComponent).join('/')
  return `https://raw.githubusercontent.com/${repo.repository}/${commitSha}/${encodedPath}`
}

const buildGitHubUserApiCdnUrl = (repository, commitSha, filePath) => {
  const repo = requireGitHubUserApiRepo(repository)
  if (!SHA_RXP.test(commitSha ?? '')) {
    throw createGitHubUserApiError('GITHUB_INVALID_RESPONSE', 'commit SHA')
  }
  if (typeof filePath != 'string' || !filePath) {
    throw createGitHubUserApiError('GITHUB_INVALID_RESPONSE', 'file path')
  }
  const encodedPath = filePath.split('/').map(encodeURIComponent).join('/')
  return `https://cdn.jsdelivr.net/gh/${repo.repository}@${commitSha}/${encodedPath}`
}

const assertDownloadSnapshot = snapshot => {
  if (!snapshot || !SHA_RXP.test(snapshot.commitSha ?? '') ||
    typeof snapshot.version != 'string' ||
    !Array.isArray(snapshot.files)) {
    throw createGitHubUserApiError('GITHUB_INVALID_RESPONSE', 'snapshot')
  }
  requireGitHubUserApiRepo(snapshot.repository)
  if (!snapshot.files.length) throw createGitHubUserApiError('GITHUB_SCRIPTS_NOT_FOUND')

  for (const file of snapshot.files) {
    if (!file || typeof file.path != 'string' || !file.path ||
      typeof file.group != 'string' || !file.group || file.group !== getGitHubUserApiSourceGroup(snapshot.repository, snapshot.version, file.path) ||
      !SHA_RXP.test(file.blobSha ?? '') ||
      !Number.isSafeInteger(file.size) || file.size < 0) {
      throw createGitHubUserApiError('GITHUB_INVALID_RESPONSE', 'snapshot file')
    }
  }
  assertBatchLimits(snapshot.files)
}

const downloadGitHubUserApiScripts = async(snapshot, fetchScript) => {
  assertDownloadSnapshot(snapshot)
  if (typeof fetchScript != 'function') {
    throw createGitHubUserApiError('GITHUB_INVALID_RESPONSE', 'fetch script')
  }

  const results = new Array(snapshot.files.length)
  let nextIndex = 0
  let totalBytes = 0
  let hasError = false
  let firstError

  const worker = async() => {
    while (!hasError && nextIndex < snapshot.files.length) {
      const index = nextIndex++
      const file = snapshot.files[index]
      try {
        const script = await fetchScript(file)
        if (typeof script != 'string') {
          throw createGitHubUserApiError('GITHUB_INVALID_SCRIPT', file.path)
        }

        const bytes = Buffer.byteLength(script, 'utf8')
        if (bytes > GITHUB_USER_API_LIMITS.maxScriptBytes) {
          throw createGitHubUserApiError('GITHUB_BATCH_LIMIT', file.path)
        }
        totalBytes += bytes
        if (totalBytes > GITHUB_USER_API_LIMITS.maxTotalBytes) {
          throw createGitHubUserApiError('GITHUB_BATCH_LIMIT', 'total bytes')
        }

        results[index] = {
          script,
          remote: {
            provider: 'github',
            repository: snapshot.repository,
            version: snapshot.version,
            group: file.group,
            path: file.path,
            blobSha: file.blobSha,
            commitSha: snapshot.commitSha,
          },
        }
      } catch (err) {
        if (!hasError) {
          hasError = true
          firstError = err
        }
      }
    }
  }

  await Promise.all(Array.from(
    { length: Math.min(GITHUB_USER_API_LIMITS.maxConcurrency, snapshot.files.length) },
    worker,
  ))
  if (hasError) throw firstError
  return results
}

module.exports = {
  GITHUB_USER_API_LIMITS,
  createGitHubUserApiError,
  parseGitHubUserApiSnapshot,
  parseGitHubUserApiRelease,
  parseGitHubUserApiReleaseArchive,
  computeGitBlobSha,
  buildGitHubUserApiRawUrl,
  buildGitHubUserApiCdnUrl,
  downloadGitHubUserApiScripts,
}
