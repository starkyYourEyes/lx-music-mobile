const { createGitHubRequest } = require('./githubRequest')
const { readGitHubGitSnapshot } = require('./githubGit')
const { canonicalizeRemote } = require('./remote')
const { requireGitHubUserApiRepo, getGitHubUserApiIdKeys, createGitHubUserApiIds, createGitHubUserApiError } = require('./repos')
const { computeGitBlobSha, parseGitHubUserApiSnapshot, parseGitHubUserApiRelease, parseGitHubUserApiReleaseArchive, downloadGitHubUserApiScripts, buildGitHubUserApiRawUrl, buildGitHubUserApiCdnUrl, GITHUB_USER_API_LIMITS } = require('./github')

const verifyScriptBlob = (file, script) => {
  const bytes = typeof script == 'string' ? Buffer.from(script, 'utf8') : script
  const actual = computeGitBlobSha(bytes)
  if (bytes.length != file.size || actual != file.blobSha.toLowerCase()) throw new Error(`GitHub file verification failed: ${file.path}`)
  return script
}
const createGitHubClient = (request = fetch) => {
  const fetchContent = createGitHubRequest(request)
  const gitScripts = new WeakMap()
  const fetchJson = async(url, limit = 1_000_000) => JSON.parse(await fetchContent(url, limit))
  const cacheScripts = ({ snapshot, scripts }) => {
    gitScripts.set(snapshot, scripts)
    return snapshot
  }
  const checkedCommit = sha => {
    if (typeof sha != 'string' || !/^[a-f0-9]{40}$/i.test(sha)) throw createGitHubUserApiError('GITHUB_INVALID_RESPONSE', 'commit SHA')
    return sha
  }
  const getSnapshot = async repository => {
    const repo = requireGitHubUserApiRepo(repository)
    const base = `https://api.github.com/repos/${repository}`
    if (repo.layout == 'release') {
      const release = parseGitHubUserApiRelease(repository, await fetchJson(`${base}/releases/latest`))
      const commit = await fetchJson(`${base}/commits/${encodeURIComponent(release.version)}`)
      const commitSha = checkedCommit(commit?.sha)
      const archive = await fetchContent(release.asset.url, GITHUB_USER_API_LIMITS.maxArchiveBytes, { binary: true })
      return cacheScripts(parseGitHubUserApiReleaseArchive(repository, release, commitSha, archive))
    }

    let commitSha
    try {
      const branch = await fetchJson(`${base}/branches/${repo.branch}`)
      commitSha = checkedCommit(branch?.commit?.sha)
      const tree = await fetchJson(`${base}/git/trees/${commitSha}?recursive=1`, 10_000_000)
      return parseGitHubUserApiSnapshot(repository, branch, tree)
    } catch (error) {
      // Protocol/size validation errors must not be bypassed through another transport.
      if (!['GITHUB_RATE_LIMIT', 'GITHUB_FORBIDDEN', 'GITHUB_NOT_FOUND', 'GITHUB_HTTP_ERROR', 'GITHUB_TIMEOUT', 'GITHUB_NETWORK_ERROR'].includes(error.code)) throw error
      try {
        return cacheScripts(await readGitHubGitSnapshot(fetchContent, repository, commitSha))
      } catch (fallbackError) {
        throw Object.assign(new Error(`${error.message}\n${fallbackError.message}`), { code: 'GITHUB_SNAPSHOT_FAILED', failures: [error, fallbackError] })
      }
    }
  }
  return {
    getSnapshot,
    async testRepository(repository) {
      const { version, files } = await getSnapshot(repository)
      return { version, count: files.length }
    },
    async downloadSnapshot(snapshot) {
      const repo = requireGitHubUserApiRepo(snapshot?.repository)
      const cached = gitScripts.get(snapshot)
      const invalid = new Map()
      const items = await downloadGitHubUserApiScripts(snapshot, async file => {
        const read = async url => verifyScriptBlob(file, await fetchContent(url, GITHUB_USER_API_LIMITS.maxScriptBytes, { binary: true, attempts: 2 }))
        let bytes = cached?.get(file.blobSha)
        if (!bytes && repo.layout == 'release') throw createGitHubUserApiError('GITHUB_INVALID_RESPONSE', file.path)
        if (bytes) verifyScriptBlob(file, bytes)
        const failures = []
        for (const url of [buildGitHubUserApiRawUrl(repo.repository, snapshot.commitSha, file.path), buildGitHubUserApiCdnUrl(repo.repository, snapshot.commitSha, file.path)]) {
          if (bytes) break
          try { bytes = await read(url); break } catch (error) { failures.push(error) }
        }
        if (!bytes) {
          // The official blob endpoint avoids raw/CDN routing and missing CDN cache entries.
          // Decode the pinned blob, then apply the same byte length and Git SHA checks.
          try {
            const data = JSON.parse(await fetchContent(`https://api.github.com/repos/${repo.repository}/git/blobs/${file.blobSha}`, Math.ceil(file.size * 1.5) + 4096))
            if (data.encoding != 'base64' || data.sha != file.blobSha || typeof data.content != 'string') throw new Error('Invalid GitHub blob response')
            bytes = verifyScriptBlob(file, Buffer.from(data.content, 'base64'))
          } catch (error) {
            failures.push(error)
            throw Object.assign(new Error(`${file.path}\n${failures.map(item => item.message).join('\n')}`), { code: 'GITHUB_DOWNLOAD_FAILED', failures, path: file.path })
          }
        }
        const script = Buffer.from(bytes).toString('utf8')
        if (bytes.includes(0) || !Buffer.from(script, 'utf8').equals(Buffer.from(bytes))) {
          invalid.set(file.path, 'not a UTF-8 text source')
          return ''
        }
        return script.replace(/^\uFEFF/, '')
      })
      return items.map(item => invalid.has(item.remote.path) ? { ...item, invalidReason: invalid.get(item.remote.path) } : item)
    },
  }
}
const createIdAllocator = (preserved, matched, getId) => {
  const used = new Set(preserved.map(getId))
  const reserved = new Set(matched.map(getId))
  return (previous, generated) => {
    const previousId = previous && getId(previous)
    let id = previousId ?? generated
    while (used.has(id) || (reserved.has(id) && id != previousId)) id += '_1'
    used.add(id)
    return id
  }
}
const buildGitHubReplacement = (existing, items, repository) => {
  const repo = requireGitHubUserApiRepo(repository)
  if (!Array.isArray(items) || !items.length || items.length > GITHUB_USER_API_LIMITS.maxFiles) throw new Error('Invalid GitHub source batch')
  const skipped = []
  const incoming = []
  const paths = new Set()
  let snapshot
  let size = 0
  for (const [index, item] of items.entries()) {
    const remote = canonicalizeRemote(item.remote)
    if (remote?.repository != repository || typeof item.script != 'string' || paths.has(remote.path)) throw new Error('Invalid or duplicate GitHub source')
    const key = remote.commitSha + remote.version
    if (snapshot && snapshot != key) throw new Error('Mixed GitHub snapshots')
    snapshot = key
    paths.add(remote.path)
    const bytes = Buffer.byteLength(item.script, 'utf8')
    size += bytes
    if (bytes > GITHUB_USER_API_LIMITS.maxScriptBytes || size > GITHUB_USER_API_LIMITS.maxTotalBytes) throw new Error('GitHub source batch exceeds size limit')
    if (item.invalidReason) { skipped.push(`${remote.path}: ${item.invalidReason}`); continue }
    const header = /^\/\*[\s\S]+?\*\//.exec(item.script)
    if (!header) { skipped.push(`${remote.path}: missing source header`); continue }
    const info = { name: '', description: '', author: '', homepage: '', version: '' }
    for (const line of header[0].split(/\r?\n/)) {
      const match = /^\s?\*\s?@(\w+)\s(.+)$/.exec(line)
      if (match && Object.hasOwn(info, match[1])) info[match[1]] = match[2].trim().slice(0, match[1] == 'homepage' ? 1024 : 200)
    }
    if (!info.name) info.name = remote.path.split('/').pop()
    incoming.push({ index, remote, info, script: item.script })
  }
  if (!incoming.length) throw new Error(`No valid GitHub sources; existing sources retained. ${skipped.join('; ')}`)
  const version = incoming[0].remote.version
  const batchPaths = [...paths]
  const keys = getGitHubUserApiIdKeys(repository, version, batchPaths)
  const generatedIds = createGitHubUserApiIds(repository, version, batchPaths)
  if (new Set(generatedIds).size != generatedIds.length) throw new Error('Invalid or duplicate GitHub source')

  const preserved = []
  const previousVersions = new Map()
  for (const api of existing) {
    let remote
    try { remote = canonicalizeRemote(api.remote) } catch {}
    if (remote?.repository != repository) {
      preserved.push(api)
      continue
    }
    if (!previousVersions.has(remote.version)) previousVersions.set(remote.version, [])
    previousVersions.get(remote.version).push(api)
  }
  // Filename disambiguation depends on the other paths in the same version.
  const previousByKey = new Map()
  const previousKeys = new Map()
  for (const [oldVersion, apis] of previousVersions) {
    const oldKeys = getGitHubUserApiIdKeys(repository, oldVersion, apis.map(api => api.remote.path))
    apis.forEach((api, index) => {
      previousByKey.set(oldKeys[index], api)
      previousKeys.set(api, oldKeys[index])
    })
  }
  const matched = incoming.map(({ index }) => previousByKey.get(keys[index])).filter(Boolean)
  const allocateLocalId = createIdAllocator(preserved, matched, api => api.id)
  const allocateSyncId = createIdAllocator(preserved, matched, api => api.remoteId ?? api.id)
  const idsByKey = new Map()
  const idsByPath = new Map()
  const scriptsToSave = []
  const managed = incoming.map(({ index, info, remote, script }) => {
    const key = keys[index]
    const previous = previousByKey.get(key)
    const id = allocateLocalId(previous, generatedIds[index])
    const remoteId = allocateSyncId(previous, generatedIds[index])
    idsByKey.set(key, id)
    idsByPath.set(remote.path, id)
    scriptsToSave.push([id, script])
    return { ...info, id, remoteId, remoteSource: 'desktop', allowShowUpdateAlert: previous?.allowShowUpdateAlert ?? true, remote }
  })
  const changes = []
  for (const [api, oldKey] of previousKeys) {
    // Adding or removing a namesake changes the key of a script still at the same relative path.
    const { path, version: oldVersion } = api.remote
    const newPath = repo.layout == 'latest' ? path : version + path.slice(oldVersion.length)
    const id = idsByKey.get(oldKey) ?? idsByPath.get(newPath)
    if (id && id != api.id) changes.push([api.id, id])
  }
  return { nextApis: [...preserved, ...managed], scriptsToSave, skipped, idMap: Object.fromEntries(changes) }
}
module.exports = { createGitHubClient, buildGitHubReplacement, verifyScriptBlob }
