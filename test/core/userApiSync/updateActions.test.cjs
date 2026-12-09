const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')
const helpers = require('../../../src/core/userApiSync/helpers')
const { buildGitHubReplacement } = require('../../../src/core/userApiSync/githubClient')
const { IKUN_REPOSITORY: ikun } = require('../../../src/core/userApiSync/repos')
const sourceSettings = load('src/core/music/sourceSettings.ts')
const constants = load('src/config/constant.ts')

const catalogKey = '@user_api_catalog_v1'
const settingKey = constants.storageDataPrefix.setting
const oldId = 'user_api_old'
const removedId = 'user_api_removed'
const item = (version, group, name) => ({
  remote: { provider: 'github', repository: ikun, version, group, path: [version, group, name].join('/'), blobSha: 'a'.repeat(40), commitSha: 'b'.repeat(40) },
  script: '/*\n * @name test\n */',
})
const downloads = [item('v250201', 'grp', 'same.js'), item('v250201', 'other', 'same.js'), { ...item('v250201', 'grp', 'bad.js'), script: 'invalid' }]
const initialApis = [
  { id: oldId, remoteSource: 'desktop', remote: item('v250101', 'grp', 'same.js').remote },
  { id: removedId, remoteSource: 'desktop', remote: item('v250101', 'grp', 'gone.js').remote },
  { id: 'user_api_local' },
]
const initialSetting = {
  'common.apiSource': oldId,
  'common.apiSourceByPlatform': { kw: oldId, wy: 'gdstudio', tx: removedId },
  'player.fallbackSources': [removedId, 'gdstudio', oldId],
  'player.disabledFallbackSources': [oldId, removedId],
  'player.playQuality': '128k',
}
function fixture(options = {}) {
  const state = { list: structuredClone(initialApis) }
  const settings = { setting: structuredClone(initialSetting) }
  const scripts = Object.fromEntries(initialApis.map(({ id }) => [id, (options.generationKeys ? ':generation:' : 'legacy:') + id]))
  const disk = new Map([[catalogKey, { apis: structuredClone(initialApis), scripts }], [settingKey, structuredClone(initialSetting)],
    ...Object.values(scripts).map(key => [key, 'old script'])])
  const writes = []
  const requests = []
  const selected = []
  const saveDataMultiple = async(rows, requireAll) => {
    writes.push(rows.map(([key]) => key))
    if (options.suspended?.(rows)) {
      if (requireAll) throw new Error('write suspended')
      return
    }
    if (options.fail?.(rows)) throw new Error('disk failure')
    for (const [key, value] of rows) disk.set(key, structuredClone(value))
  }
  const storage = {
    getData: async key => structuredClone(disk.get(key)), saveDataMultiple,
    saveData: (key, value) => saveDataMultiple([[key, value]]), removeData: async key => { await options.remove?.(key); disk.delete(key) },
  }
  const utils = { throttle: fn => fn }
  const data = load('src/utils/data.ts', {
    '@/plugins/storage': storage, '@/config/constant': constants, './common': utils,
    '@/core/userApiSync/helpers': helpers, '@/core/userApiSync/repository': require('../../../src/core/userApiSync/repository'),
    './atomicSnapshot': load('src/utils/atomicSnapshot.ts', { '@/plugins/storage': storage }),
  })
  const runtime = { invalidateSourceRuntimes: async ids => options.invalidate?.(ids), loadPrimarySource: async() => ({}) }
  const common = load('src/core/common.ts', {
    '@/core/sourceRuntime': runtime, '@/core/music/playbackSession': {}, '@/store/listeningTime/action': {},
    './desktopLyric': {}, '@/utils/nativeModules/utils': {}, '@/plugins/player/utils': {}, '@/config/setting': {},
    '@/lang/i18n': {}, '@/store/common/action': {}, '@/store/common/state': {}, '@/navigation': {},
    '@/utils/nativeModules/lyricDesktop': {}, '@/utils/fs': {}, '@/core/party': {},
    '@/store/setting/action': { updateSetting(patch) { settings.setting = { ...settings.setting, ...patch } } },
    '@/store/setting/state': settings, '@/config/constant': constants, '@/plugins/storage': storage, '@/utils/common': utils, '@/utils/data': data,
  })
  const client = {
    async getSnapshot(repository) { requests.push(repository); return { repository, version: 'v250201', files: downloads.map(i => i.remote) } },
    async downloadSnapshot(snapshot) { requests.push(snapshot); return options.items ?? downloads },
    async testRepository(repository) { requests.push(repository); return { version: 'main', count: 7 } },
  }
  const api = load('src/core/userApi.ts', {
    '@/store/userApi': { state, action: { setUserApiList(list) { state.list = list } } },
    '@/utils/data': data, '@/core/sourceRuntime': runtime, '@/utils/log': { log: console },
    '@/core/music/playbackSession': { playbackCoordinator: { invalidate() {} } }, '@/store/setting/state': settings,
    '@/core/music/sourceSettings': sourceSettings, '@/core/music/sourceRegistry': { getAvailableSourceIds: (list = state.list) => new Set(['gdstudio', ...list.map(i => i.id)]) },
    './common': common, './apiSource': { setApiSource: id => selected.push(id) },
    '@/core/userApiSync/githubClient': { createGitHubClient: () => client, buildGitHubReplacement }, '@/core/userApiSync/helpers': helpers,
  })
  const sync = load('src/core/userApiSync.ts', {
    '@/core/userApi': api, '@/plugins/sync/client': { getClient: () => ({ isReady: true, moduleReadys: { userApi: true }, remoteQueueUserApi: { user_api_pull: options.pull } }) },
  })
  return { state, settings, disk, writes, requests, selected, api, sync, data, common }
}

test('prepare does not write until commit', async() => {
  const f = fixture()
  const { commit, ...preview } = await f.api.prepareGitHubUserApiUpdate(ikun)
  assert.deepEqual(preview, { repository: ikun, version: 'v250201', localCount: 2, remoteCount: 3 })
  assert.equal(f.requests[0], ikun)
  assert.equal(f.requests[1].repository, ikun)
  assert.deepEqual(f.writes, [])
  assert.deepEqual(f.state.list, initialApis)
  assert.deepEqual(f.settings.setting, initialSetting)
  const result = await commit()
  assert.equal(result.imported, 2)
  assert.match(result.skipped[0], /bad\.js/)
  assert.equal(f.requests.length, 2)
})

test('prepare rejects an invalid batch before offering a commit', async() => {
  const f = fixture({ items: [downloads.at(-1)] })
  await assert.rejects(f.api.prepareGitHubUserApiUpdate(ikun), /No valid GitHub sources/)
  assert.deepEqual(f.writes, [])
})

test('repository test uses the requested repository without writing', async() => {
  const f = fixture()
  const repository = 'pdone/lx-music-source'
  assert.deepEqual(await f.api.testGitHubUserApiRepository(repository), { version: 'main', count: 7 })
  assert.deepEqual(f.requests, [repository])
  assert.deepEqual(f.writes, [])
})

test('commit remaps primary, platform and fallback ids', async() => {
  const f = fixture()
  const prepared = await f.api.prepareGitHubUserApiUpdate(ikun)
  await f.data.userApiRepository.mutate(list => ({ nextApis: [...list, { id: 'added-later' }] }))
  await prepared.commit()
  const nextId = f.state.list.find(api => api.remote?.group == 'grp').id
  assert.notEqual(nextId, oldId)
  assert.ok(f.state.list.some(api => api.id == 'added-later'))
  assert.deepEqual(f.settings.setting, {
    ...initialSetting, 'common.apiSource': nextId, 'common.apiSourceByPlatform': { kw: nextId, wy: 'gdstudio' },
    'player.fallbackSources': ['gdstudio', nextId], 'player.disabledFallbackSources': [nextId],
  })
  assert.deepEqual(f.disk.get(settingKey), f.settings.setting)
  assert.deepEqual(f.disk.get(catalogKey).apis, f.state.list)
})

test('failed commit leaves list and settings unchanged', async() => {
  for (const failure of ['script', catalogKey, settingKey]) {
    let staged = 0
    const f = fixture({ fail: rows => rows.some(([key]) => failure == 'script' ? key.includes(':generation:') && ++staged == 2 : key == failure) })
    const before = structuredClone(f.disk)
    const prepared = await f.api.prepareGitHubUserApiUpdate(ikun)
    await assert.rejects(prepared.commit(), /disk failure/)
    assert.deepEqual(f.disk, before)
    assert.deepEqual(await f.data.getUserApiList(), initialApis)
    assert.deepEqual(f.state.list, initialApis)
    assert.deepEqual(f.settings.setting, initialSetting)
    assert.deepEqual(f.selected, [])
  }
})

test('remapSourceSettingIds ignores unrelated keys', () => {
  const setting = structuredClone(initialSetting)
  setting['player.playQuality'] = oldId
  assert.deepEqual(sourceSettings.remapSourceSettingIds(setting, { [oldId]: 'new' }), {
    'common.apiSource': 'new', 'common.apiSourceByPlatform': { kw: 'new', wy: 'gdstudio', tx: removedId },
    'player.fallbackSources': [removedId, 'gdstudio', 'new'], 'player.disabledFallbackSources': ['new', removedId],
  })
  assert.deepEqual(sourceSettings.remapSourceSettingIds(setting, { [removedId]: removedId }), {})
  assert.deepEqual(setting, { ...initialSetting, 'player.playQuality': oldId })
})

test('sync overwrite removing the primary falls back like manual removal', async() => {
  const manual = fixture()
  await manual.api.removeUserApi([oldId, removedId])
  const data = { source: 'desktop', updatedAt: 1, apis: [] }
  let refreshing
  const started = new Promise(resolve => { refreshing = resolve })
  let finish
  const closing = new Promise(resolve => { finish = resolve })
  const f = fixture({ pull: async mode => { assert.equal(mode, 'overwrite'); return data }, invalidate: () => { refreshing(); return closing } })
  const pull = f.sync.pullUserApiFromServer('overwrite')
  await started
  try {
    assert.deepEqual(f.state.list, manual.state.list)
    assert.deepEqual(f.settings.setting, manual.settings.setting)
    assert.deepEqual(f.disk.get(settingKey), manual.settings.setting)
  } finally {
    finish()
    await pull
  }
  assert.deepEqual(f.selected, manual.selected)
})

test('a denied pull reports the translated reason without writing', async() => {
  const f = fixture({ pull: async() => { throw new Error('remote: user_api_pull_not_allowed') } })
  const previous = global.i18n
  const translations = require('../../../src/lang/zh-cn.json')
  global.i18n = { t: key => translations[key] }
  try {
    await assert.rejects(f.sync.pullUserApiFromServer('overwrite'), { message: '对端未允许拉取自定义源' })
    assert.deepEqual(f.writes, [])
  } finally { global.i18n = previous }
})

test('a temporarily suspended script write cannot publish a missing generation', async() => {
  let resumed = false
  const f = fixture({ suspended: rows => {
    if (resumed || !rows.some(([key]) => key.includes(':generation:'))) return false
    resumed = true
    return true
  } })
  const before = structuredClone(f.disk)
  const update = await f.api.prepareGitHubUserApiUpdate(ikun)
  await assert.rejects(update.commit(), /write suspended/)
  assert.deepEqual(f.disk, before)
  assert.deepEqual(f.state.list, initialApis)
  assert.deepEqual(f.settings.setting, initialSetting)
})

test('sync publishes the new list before cleaning up old script generations', async() => {
  let startCleanup, finishCleanup
  const started = new Promise(resolve => { startCleanup = resolve })
  const blocked = new Promise(resolve => { finishCleanup = resolve })
  const f = fixture({ generationKeys: true, remove: () => { startCleanup(); return blocked } })
  const overwrite = f.api.setUserApiSyncData({ source: 'desktop', updatedAt: 1, apis: [] })
  await started
  try {
    assert.deepEqual(f.state.list, [{ id: 'user_api_local' }])
    assert.equal(f.settings.setting['common.apiSource'], '')
  } finally {
    finishCleanup()
    await overwrite
  }
})

test('catalog overwrite invalidates capabilities for rewritten and removed scripts at publication', async() => {
  const invalidated = []
  let release
  let cleanup
  const started = new Promise(resolve => { cleanup = resolve })
  const pending = new Promise(resolve => { release = resolve })
  const f = fixture({ generationKeys: true, invalidate: ids => invalidated.push(ids),
    remove: () => { cleanup(); return pending },
  })
  const overwrite = f.api.setUserApiSyncData({ source: 'desktop', updatedAt: 2, apis: [{
    id: oldId, version: '', name: 'new', author: '', description: '', homepage: '',
    scriptEncoding: 'plain', script: '/* new platform support */',
  }] })
  await started
  try {
    assert.deepEqual(invalidated.map(ids => [...ids].sort()), [[oldId, removedId].sort()])
  } finally {
    release()
    await overwrite
  }
})
