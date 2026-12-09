const test = require('node:test')
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const { buildGitHubReplacement, createGitHubClient } = require('../../../src/core/userApiSync/githubClient')
const { createGitHubUserApiIds } = require('../../../src/core/userApiSync/repos')
const { buildUserApiSyncData, validateUserApiSyncData } = require('../../../src/core/userApiSync/helpers')
const buildZip = require('../../helpers/build-zip.cjs')

const ikun = 'Macrohard0001/lx-ikun-music-sources'
const pdone = 'pdone/lx-music-source'
const guoyue = 'guoyue2010/lxmusic-'
const commitSha = 'a'.repeat(40)
const script = '/*\n * @name 测试音源\n */\n'
const blobSha = createHash('sha1').update(`blob ${Buffer.byteLength(script)}\0${script}`).digest('hex')
const item = (repository, version, group, name) => ({
  script,
  remote: {
    provider: 'github', repository, version, group, blobSha, commitSha,
    path: repository == pdone ? `${group}/${name}` : `${version}/${group}/${name}`,
  },
})

test('replaces only the target repository', () => {
  const p = { id: 'p', remote: item(pdone, 'main', 'grp', 'latest.js').remote }
  const k1 = { id: 'k1', remote: item(ikun, 'v250101', 'grp', 'one.js').remote }
  const k2 = { id: 'k2', remote: item(ikun, 'v250101', 'grp', 'two.js').remote }
  const local = { id: 'local', name: 'Local' }
  const existing = [p, k1, local, k2]
  for (const [repository, download, kept] of [
    [ikun, item(ikun, 'v250201', 'grp', 'new.js'), [p, local]],
    [pdone, item(pdone, 'main', 'new', 'latest.js'), [k1, local, k2]],
  ]) {
    const { nextApis, scriptsToSave, skipped, idMap } = buildGitHubReplacement(existing, [download], repository)
    assert.deepEqual(nextApis.slice(0, -1), kept)
    const added = nextApis.at(-1)
    assert.deepEqual(added.remote, download.remote)
    assert.deepEqual([added.id], createGitHubUserApiIds(repository, download.remote.version, [download.remote.path]))
    assert.deepEqual(scriptsToSave, [[added.id, download.script]])
    assert.deepEqual(skipped, [])
    assert.deepEqual(idMap, {})
  }
})

test('keeps the selected primary source across an ikun version bump', () => {
  const old = item(ikun, 'v250101', 'grp', 'ikun.js')
  const selected = 'user_api_github_' + createHash('sha256').update(old.remote.path).digest('hex').slice(0, 16)
  const existing = [{ id: selected, remote: old.remote, allowShowUpdateAlert: false }]
  const next = item(ikun, 'v250201', 'grp', 'ikun.js')
  const { nextApis, scriptsToSave, idMap } = buildGitHubReplacement(existing, [next], ikun)
  assert.equal(nextApis[0].id, selected)
  assert.equal(nextApis[0].allowShowUpdateAlert, false)
  assert.deepEqual(nextApis[0].remote, next.remote)
  assert.deepEqual(scriptsToSave, [[selected, next.script]])
  assert.deepEqual(idMap, {})
})

test('rejects items from another repository', () => {
  const download = item(ikun, 'v250101', 'grp', 'ikun.js')
  assert.throws(() => buildGitHubReplacement([], [download], pdone), /Invalid.*GitHub source/)
})

test('remaps changed IDs when a duplicate filename changes the ID key', () => {
  const old = item(ikun, 'v250101', 'grp', 'same.js')
  const next = ['other', 'grp'].map(group => item(ikun, 'v250201', group, 'same.js'))
  const [otherId, groupId] = createGitHubUserApiIds(ikun, 'v250201', next.map(i => i.remote.path))
  const local = { id: groupId, name: 'Local' }
  const existing = [{ id: 'old-selection', remote: old.remote }, local]
  const result = buildGitHubReplacement(existing, next, ikun)
  assert.deepEqual(result.nextApis.map(i => i.id), [groupId, otherId, groupId + '_1'])
  assert.deepEqual(result.idMap, { 'old-selection': groupId + '_1' })
  const repeat = buildGitHubReplacement(result.nextApis, [...next].reverse(), ikun)
  assert.deepEqual(repeat.nextApis.map(i => i.id), [groupId, groupId + '_1', otherId])
  assert.deepEqual(repeat.idMap, {})
})

test('rejects distinct paths that produce the same GitHub ID', () => {
  const version = 'v250201'
  const rootItem = item(ikun, version, version, '001_[A]_x.js')
  rootItem.remote.path = `${version}/001_[A]_x.js`
  const downloads = [rootItem, item(ikun, version, 'grp', 'x.js'), item(ikun, version, 'grp', '002_[B]_001_[A]_x.js')]
  assert.throws(() => buildGitHubReplacement([], downloads, ikun), /Invalid or duplicate GitHub source/)
})

test('keeps sync IDs unique after resolving a local ID collision', async() => {
  const download = item(pdone, 'main', 'grp', 'latest.js')
  const [base] = createGitHubUserApiIds(pdone, 'main', [download.remote.path])
  const existing = [{ id: base }, { id: 'synced', remoteId: base + '_1', remoteSource: 'desktop' }]
  const { nextApis } = buildGitHubReplacement(existing, [download], pdone)
  assert.equal(nextApis[2].id, base + '_1')
  const data = await buildUserApiSyncData(nextApis, async() => script)
  validateUserApiSyncData(data)
  assert.deepEqual(data.apis.map(api => api.id), [base, base + '_1', base + '_1_1'])
  assert.deepEqual(buildGitHubReplacement(nextApis, [download], pdone).nextApis, nextApis)
})

test('release layout does not fall back when rate limited', async() => {
  const calls = []
  const client = createGitHubClient(async url => {
    calls.push(url)
    return new Response(null, { status: 403, headers: { 'x-ratelimit-remaining': '0', 'retry-after': '45' } })
  })
  await assert.rejects(client.getSnapshot(guoyue), { code: 'GITHUB_RATE_LIMIT', status: 403, retryAfter: 45 })
  assert.deepEqual(calls, [`https://api.github.com/repos/${guoyue}/releases/latest`])
})

test('release snapshot downloads without further requests', async() => {
  const version = 'v250201'
  const zip = buildZip([{ path: 'grp/release.js', data: script }])
  const base = `https://api.github.com/repos/${guoyue}`
  const url = `https://github.com/${guoyue}/releases/download/${version}/${version}.zip`
  const asset = {
    name: `${version}.zip`, browser_download_url: url, size: zip.length,
    digest: 'sha256:' + createHash('sha256').update(zip).digest('hex'),
  }
  const calls = []
  const client = createGitHubClient(async(path, options) => {
    calls.push(path)
    if (path == base + '/releases/latest') return Response.json({ tag_name: version, assets: [asset] })
    if (path == base + '/commits/' + version) return Response.json({ sha: commitSha })
    if (path == url && options.headers.Accept == 'application/octet-stream') return new Response(zip)
    return new Response(null, { status: 404 })
  })
  const snapshot = await client.getSnapshot(guoyue)
  assert.deepEqual(await client.downloadSnapshot(snapshot), [item(guoyue, version, 'grp', 'release.js')])
  await assert.rejects(client.downloadSnapshot({ ...snapshot }), { code: 'GITHUB_INVALID_RESPONSE' })
  assert.deepEqual(calls, [base + '/releases/latest', base + '/commits/' + version, url])
})

test('tests and downloads the selected latest repository', async() => {
  const base = `https://api.github.com/repos/${pdone}`
  const path = 'grp/latest.js'
  const treeUrl = `${base}/git/trees/${commitSha}?recursive=1`
  const calls = []
  const client = createGitHubClient(async url => {
    calls.push(url)
    if (url == base + '/branches/main') return Response.json({ commit: { sha: commitSha } })
    if (url == treeUrl) return Response.json({ truncated: false, tree: [{ type: 'blob', path, sha: blobSha, size: Buffer.byteLength(script) }] })
    if (url == base + '/git/blobs/' + blobSha) return Response.json({ sha: blobSha, encoding: 'base64', content: Buffer.from(script).toString('base64') })
    return new Response(null, { status: 404 })
  })
  assert.deepEqual(await client.testRepository(pdone), { version: 'main', count: 1 })
  const snapshot = await client.getSnapshot(pdone)
  assert.deepEqual(await client.downloadSnapshot(snapshot), [item(pdone, 'main', 'grp', 'latest.js')])
  assert.deepEqual(calls, [base + '/branches/main', treeUrl, base + '/branches/main', treeUrl,
    `https://raw.githubusercontent.com/${pdone}/${commitSha}/${path}`,
    `https://cdn.jsdelivr.net/gh/${pdone}@${commitSha}/${path}`, base + '/git/blobs/' + blobSha])
})
