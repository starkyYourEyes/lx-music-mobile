const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')

const { compareVer } = load('src/utils/index.ts', { './common': {}, he: {}, '@/utils/simplify-chinese-main': {} })
const policy = load('src/core/versionPolicy.ts', { '@/utils': { compareVer } })
const H = 3600000
const settle = () => new Promise(resolve => setImmediate(resolve))
const deferred = () => {
  let settleWith
  const promise = new Promise(resolve => { settleWith = resolve })
  return { promise, resolve: value => settleWith(value) }
}

const setup = ({ versionInfo = async() => ({ version: '2.1.0', desc: 'notes', history: [], sizes: { x86_64: 7 } }), ignoreVersion = null, download, install } = {}) => {
  global.state_event = new Proxy({}, { get: () => () => {} })
  const state = load('src/store/version/state.ts', { '../../../package.json': { version: '2.0.0' } })
  const actions = load('src/store/version/action.ts', { './state': state })
  const calls = { check: 0, presented: [], downloads: [], installs: 0, savedIgnore: [] }
  let appStateListener
  const api = load('src/core/version.ts', {
    'react-native': { AppState: { addEventListener: (name, fn) => { assert.equal(name, 'change'); appStateListener = fn } } },
    '@/store/version/action': actions,
    '@/store/version/state': state,
    '@/utils': { compareVer },
    '@/core/versionPolicy': policy,
    '@/navigation/dialogHost': { presentDialog: request => { calls.presented.push(request); return calls.presented.length } },
    '@/utils/data': { getIgnoreVersion: async() => ignoreVersion, saveIgnoreVersion: version => calls.savedIgnore.push(version) },
    '@/utils/version': {
      getVersionInfo: async() => { calls.check++; return versionInfo() },
      getTargetAbi: async() => 'x86_64',
      downloadNewVersion: async(version, abi, onProgress) => { calls.downloads.push([version, abi]); onProgress(10, 5); return download?.() },
      updateApp: async() => { calls.installs++; return install?.() },
    },
  })
  return { api, state: state.default, calls, foreground: s => appStateListener(s) }
}

test('auto check prompts once for a new version and stays silent on failure', async() => {
  const ok = setup()
  await ok.api.checkUpdate()
  assert.equal(ok.calls.presented.length, 1)
  assert.equal(ok.calls.presented[0].type, 'version')
  assert.equal(ok.state.versionInfo.newVersion.version, '2.1.0')
  assert.equal(ok.state.versionInfo.apkSize, 7)
  assert.equal(ok.state.versionInfo.status, 'idle')

  const offline = setup({ versionInfo: async() => { throw new Error('offline') } })
  await offline.api.checkUpdate()
  assert.equal(offline.calls.presented.length, 0)
  assert.equal(offline.state.versionInfo.isUnknown, true)
  assert.equal(offline.state.versionInfo.status, 'error')
})

test('up to date check does not prompt', async() => {
  const latest = setup({ versionInfo: async() => ({ version: '2.0.0', desc: '', history: [] }) })
  await latest.api.checkUpdate()
  assert.equal(latest.calls.presented.length, 0)
  assert.equal(latest.state.versionInfo.isLatest, true)
})

test('ignored version is not auto prompted but manual open still shows it', async() => {
  const env = setup({ ignoreVersion: '2.1.0' })
  await env.api.checkUpdate()
  assert.equal(env.calls.presented.length, 0)
  assert.equal(env.state.ignoreVersion, '2.1.0')
  env.api.showModal()
  await settle()
  assert.equal(env.calls.presented.length, 1)
  assert.equal(env.calls.check, 2)
})

test('overlapping checks share one request and one dialog', async() => {
  const pending = deferred()
  const env = setup({ versionInfo: () => pending.promise })
  env.api.initAutoUpdateCheck()
  env.api.showModal()
  pending.resolve({ version: '2.1.0', desc: 'notes', history: [] })
  await settle()
  await settle()
  assert.equal(env.calls.check, 1)
  assert.equal(env.calls.presented.length, 1)
})

test('foreground after six hours rechecks, earlier does not', async(t) => {
  let now = 0
  t.mock.method(Date, 'now', () => now)
  const env = setup()
  env.api.initAutoUpdateCheck()
  env.api.initAutoUpdateCheck()
  await settle()
  assert.equal(env.calls.check, 1)
  env.api.hideModal()
  now = 5 * H
  env.foreground('active')
  await settle()
  assert.equal(env.calls.check, 1)
  now = 6 * H
  env.foreground('background')
  await settle()
  assert.equal(env.calls.check, 1)
  env.foreground('active')
  await settle()
  assert.equal(env.calls.check, 2)
  assert.equal(env.calls.presented.length, 2)
  now = 7 * H
  env.foreground('active')
  await settle()
  assert.equal(env.calls.check, 2)
})

test('download success installs, failure shows retry state', async() => {
  const ok = setup()
  await ok.api.checkUpdate()
  await ok.api.downloadUpdate()
  assert.deepEqual(ok.calls.downloads, [['2.1.0', 'x86_64']])
  assert.equal(ok.state.versionInfo.status, 'downloaded')
  assert.deepEqual(ok.state.progress, { total: 10, current: 5 })
  assert.equal(ok.calls.installs, 1)

  const failed = setup({ download: () => { throw new Error('404') } })
  await failed.api.checkUpdate()
  await failed.api.downloadUpdate()
  assert.equal(failed.state.versionInfo.status, 'error')
  assert.equal(failed.state.versionInfo.isUnknown, false)
  assert.equal(failed.calls.installs, 0)
})

test('checks are skipped while downloading or downloaded', async() => {
  const pending = deferred()
  const env = setup({ download: () => pending.promise })
  await env.api.checkUpdate()
  const downloading = env.api.downloadUpdate()
  await env.api.checkUpdate(true)
  env.api.showModal()
  assert.equal(env.calls.check, 1)
  pending.resolve()
  await downloading
  await env.api.checkUpdate(true)
  assert.equal(env.calls.check, 1)
})

test('ignoring saves the version and updates the store', () => {
  const env = setup()
  env.api.setIgnoreVersion('2.1.0')
  assert.deepEqual(env.calls.savedIgnore, ['2.1.0'])
  assert.equal(env.state.ignoreVersion, '2.1.0')
})

test('showModal presents a version dialog through the host', async() => {
  const env = setup()
  env.api.showModal()
  env.api.showModal()
  assert.deepEqual(env.calls.presented.map(request => request.type), ['version'])
  await settle()
  env.calls.presented[0].onClosed()
  env.api.showModal()
  assert.equal(env.calls.presented.length, 2)
})

test('tearing down the dialog host closes a shown version dialog so it can open again', async() => {
  const host = load('src/navigation/dialogHost.ts')
  const env = setup()
  let rendered = []
  const detach = host.attachDialogHost(dialogs => { rendered = dialogs })
  const mocked = env.calls.presented
  env.calls.presented = { push: request => { mocked.push(request); return host.presentDialog(request) }, get length() { return mocked.length } }
  env.api.showModal()
  await settle()
  assert.equal(rendered.length, 1)
  detach()
  assert.equal(env.state.showModal, false)
  env.api.showModal()
  assert.equal(mocked.length, 2)
})

test('a finished background download brings the dialog back with the install button', async() => {
  const hidden = setup()
  await hidden.api.checkUpdate()
  assert.equal(hidden.calls.presented.length, 1)
  hidden.calls.presented[0].onClosed()
  await hidden.api.downloadUpdate()
  assert.equal(hidden.state.versionInfo.status, 'downloaded')
  assert.equal(hidden.calls.presented.length, 2)
  assert.equal(hidden.calls.installs, 1)

  const shown = setup()
  await shown.api.checkUpdate()
  await shown.api.downloadUpdate()
  assert.equal(shown.calls.presented.length, 1)
})
