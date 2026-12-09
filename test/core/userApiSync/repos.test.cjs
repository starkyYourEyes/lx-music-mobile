const test = require('node:test')
const assert = require('node:assert/strict')
const {
  GITHUB_USER_API_REPOS, getGitHubUserApiRepo, requireGitHubUserApiRepo, getGitHubUserApiSourceGroup,
  formatUserApiName, formatGitHubUserApiName, createGitHubUserApiIds,
} = require('../../../src/core/userApiSync/repos')
const { canonicalizeRemote } = require('../../../src/core/userApiSync/remote')
const {
  parseGitHubUserApiSnapshot, parseGitHubUserApiRelease, downloadGitHubUserApiScripts,
  buildGitHubUserApiRawUrl, buildGitHubUserApiCdnUrl,
} = require('../../../src/core/userApiSync/github')

const pdone = 'pdone/lx-music-source'
const ikun = 'Macrohard0001/lx-ikun-music-sources'
const guoyue = 'guoyue2010/lxmusic-'
const version = 'v250101'
const commitSha = 'a'.repeat(40)
const blobSha = 'b'.repeat(40)
const invalidResponse = { code: 'GITHUB_INVALID_RESPONSE' }

test('registry values match desktop', () => {
  assert.deepEqual(GITHUB_USER_API_REPOS.map(r => [r.key, r.repository, r.label, r.branch, r.layout]), [
    ['pdone', pdone, 'pdone', 'main', 'latest'],
    ['ikun', ikun, 'ikun', 'main', 'versioned'],
    ['guoyue', guoyue, 'guoyue', 'main', 'release'],
  ])
  for (const repo of GITHUB_USER_API_REPOS) assert.equal(requireGitHubUserApiRepo(repo.repository), repo)
  for (const unknown of ['other/repo', 'ikun', null, {}]) {
    assert.equal(getGitHubUserApiRepo(unknown), null)
    assert.throws(() => requireGitHubUserApiRepo(unknown), invalidResponse)
  }
})

test('source group per layout', () => {
  for (const [repo, tag, path, expected] of [
    [pdone, 'main', 'grp/latest.js', 'grp'], [pdone, 'main', 'grp/other.js', null],
    [pdone, 'main', '.github/latest.js', null], [pdone, version, 'grp/latest.js', null],
    [ikun, version, 'v250101/grp/x.js', 'grp'], [ikun, version, 'v250101/x.js', version],
    [guoyue, 'V250201', 'V250201/推荐/历史/x.JS', '推荐'], [guoyue, version, 'v250101/../x.js', null],
    ['someone/else', 'main', 'grp/latest.js', null],
  ]) assert.equal(getGitHubUserApiSourceGroup(repo, tag, path), expected)
})

test('display names', () => {
  assert.equal(formatUserApiName('aya `https://t.me/x`'), 'aya')
  assert.equal(formatUserApiName('aya `live`'), 'aya `live`')
  assert.equal(formatGitHubUserApiName('aya `www.test`', { repository: pdone }), 'aya · pdone')
  assert.equal(formatGitHubUserApiName('aya', undefined), 'aya')
})

test('ids are stable across versions', () => {
  // Literal vectors from the desktop ID keys at 027afb69, hashed with Node crypto.
  assert.deepEqual(createGitHubUserApiIds(pdone, 'main', ['星海/latest.js']), ['user_api_github_13aa9647dd299812'])
  const expected = ['user_api_github_5da4ffaca46fc1a3', 'user_api_github_54f4806e07dda250', 'user_api_github_ff4c60cd5eff6b9c']
  assert.deepEqual(createGitHubUserApiIds(ikun, version, ['v250101/A/001_[AA]_星海.js', 'v250101/A/002_[S]同名.js', 'v250101/B/同名.js']), expected)
  assert.deepEqual(createGitHubUserApiIds(ikun, 'V250201', ['V250201/B/009_[B]星海.js']), expected.slice(0, 1))
  assert.deepEqual(createGitHubUserApiIds(guoyue, version, ['A/009_[B]星海.js']), ['user_api_github_d0656d37d7fa78b3'])
})

test('remote canonicalization accepts registered repos and keeps old ikun remotes', () => {
  const old = { provider: 'github', repository: ikun, version, path: 'v250101/grp/x.js', group: 'grp', blobSha, commitSha }
  const latest = { ...old, repository: pdone, version: 'main', path: 'grp/latest.js' }
  for (const remote of [old, latest, { ...old, repository: guoyue }]) assert.deepEqual(canonicalizeRemote(remote), remote)
  for (const override of [{ repository: 'other/repo' }, { group: 'other' }, { path: '.github/latest.js' }]) {
    assert.throws(() => canonicalizeRemote({ ...latest, ...override }), /remote/)
  }
})

const branch = { commit: { sha: commitSha } }
const blob = (path, size = 1) => ({ path, size, sha: blobSha, type: 'blob' })

test('latest snapshot selects group scripts and carries the repository through download', async() => {
  const tree = { truncated: false, tree: ['a/latest.js', 'b/latest.js', '.github/latest.js', 'c/other.js'].map(path => blob(path)) }
  const snapshot = parseGitHubUserApiSnapshot(pdone, branch, tree)
  assert.deepEqual(snapshot, { repository: pdone, commitSha, version: 'main', files: ['a', 'b'].map(group => ({
    path: `${group}/latest.js`, group, size: 1, blobSha,
  })) })
  const items = await downloadGitHubUserApiScripts(snapshot, () => 'x')
  assert.deepEqual(items.map(item => item.remote.repository), [pdone, pdone])
  assert.throws(() => parseGitHubUserApiSnapshot(guoyue, branch, tree), invalidResponse)
  for (const build of [buildGitHubUserApiRawUrl, buildGitHubUserApiCdnUrl]) {
    assert.throws(() => build('other/repo', commitSha, 'a/latest.js'), invalidResponse)
  }
  assert.equal(buildGitHubUserApiRawUrl(pdone, commitSha, 'my group/latest.js'), `https://raw.githubusercontent.com/${pdone}/${commitSha}/my%20group/latest.js`)
  assert.equal(buildGitHubUserApiCdnUrl(pdone, commitSha, 'my group/latest.js'), `https://cdn.jsdelivr.net/gh/${pdone}@${commitSha}/my%20group/latest.js`)
})

test('versioned snapshots drop the deepest folders only when over budget', () => {
  const root = { path: version, type: 'tree', sha: commitSha }
  const current = blob(`${version}/A/current.js`)
  const archive = Array.from({ length: 200 }, (_, i) => blob(`${version}/history/A/${i}.js`))
  const parse = files => parseGitHubUserApiSnapshot(ikun, branch, { truncated: false, tree: [root, ...files] }).files
  assert.deepEqual(parse([current, archive[0]]).map(f => f.path), [current.path, archive[0].path])
  assert.deepEqual(parse([current, ...archive]).map(f => f.path), [current.path])
  assert.throws(() => parse(Array.from({ length: 201 }, (_, i) => blob(`${version}/A/${i}.js`))), { code: 'GITHUB_BATCH_LIMIT' })
})

test('release metadata selects the tagged or sole zip and validates its provenance', () => {
  const url = `https://github.com/${guoyue}/releases/download/${version}/${version}.zip`
  const digest = 'A'.repeat(64)
  const asset = { name: `${version}.zip`, size: 10, browser_download_url: url, digest: `sha256:${digest}` }
  const other = { ...asset, name: 'other.zip', digest: null }
  const parse = (assets, overrides) => parseGitHubUserApiRelease(guoyue, { tag_name: version, assets, ...overrides })
  assert.deepEqual(parse([other, asset]), { version, asset: { name: asset.name, size: 10, url, sha256: digest.toLowerCase() } })
  assert.deepEqual(parse([other]).asset, { name: 'other.zip', size: 10, url, sha256: null })
  assert.throws(() => parse([asset], { draft: true }), invalidResponse)
  assert.throws(() => parse([other, { ...other, name: 'another.zip' }]), { code: 'GITHUB_SCRIPTS_NOT_FOUND' })
  assert.throws(() => parse([asset], { tag_name: 'main' }), { code: 'GITHUB_VERSION_NOT_FOUND' })
  assert.throws(() => parse([{ ...asset, browser_download_url: url.replace(guoyue, ikun) }]), invalidResponse)
  assert.throws(() => parse([{ ...asset, size: 50_000_001 }]), { code: 'GITHUB_BATCH_LIMIT' })
  assert.throws(() => parse([{ ...asset, digest: 'sha256:abcd' }]), invalidResponse)
})
