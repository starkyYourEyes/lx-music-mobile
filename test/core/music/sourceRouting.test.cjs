const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')
function fixture() {
  const setting = { 'common.apiSource': 'user_api_A', 'common.apiSourceByPlatform': { wy: 'gdstudio', tx: 'user_api_B' }, 'player.fallbackSources': [], 'player.disabledFallbackSources': [], 'player.playQuality': '320k' }
  const scripts = { list: [{ id: 'user_api_A', version: '1' }, { id: 'user_api_B', version: '1' }] }
  const calls = []; const probes = []
  let candidates = []; let gdResponse = { url: 'https://gd.test/audio', br: 192 }; let delayed
  const gdModule = load('src/utils/musicSdk/gdstudio.ts')
  const client = gdModule.createGdStudioClient({ now: () => 0, fetchImpl: async(url) => { calls.push(['gdstudio', url]); if (delayed) await delayed; return new Response(JSON.stringify(gdResponse)) } })
  const runtime = { sourceFingerprint: info => info.id + ':' + info.version, getKnownSourceCapabilities: () => ({ wy: ['320k', '192k', '128k'], tx: ['320k', '192k', '128k'], kw: ['320k', '192k', '128k'] }), requestSource: async(id, platform, action, info, quality) => { calls.push([id, platform, quality]); return { data: { url: 'https://script.test/' + info.id, quality, headers: { Referer: 'https://script.test/' } } } } }
  const util = { toOldMusicInfo: info => info }
  const registry = load('src/core/music/sourceRegistry.ts', { '@/store/userApi': { state: scripts }, '@/core/sourceRuntime': runtime, '@/utils': util, '@/utils/musicSdk/gdstudio': { ...gdModule, default: client, __esModule: true } })
  const session = load('src/core/music/playbackSession.ts')
  const resolver = load('src/core/music/orderedSource.ts', {
    'react-native-background-timer': { setTimeout, clearTimeout },
    'react-native': { NativeModules: { MediaProbe: { validate: async(id, ...args) => probes.push(args), cancel() {} } } },
    '@/store/setting/state': { setting }, '@/store/userApi': { state: scripts }, '@/core/sourceRuntime': runtime, '@/utils': util,
    './audioCacheKey': load('src/core/music/audioCacheKey.ts'),
    './sourceRegistry': registry, './sourceSettings': load('src/core/music/sourceSettings.ts'), '@/utils/musicSdk/gdstudio': gdModule,
    './utils': { getOtherSource: async() => candidates }, './playbackSession': session,
  })
  const song = platform => ({ source: platform, id: platform + '_123', name: 'song', singer: 'artist', meta: { songId: '123', _qualitys: { '192k': {}, '320k': {} } } })
  return { ...resolver, ...session, calls, probes, scripts, setting, song, candidates: value => { candidates = value }, gdResponse: value => { gdResponse = value }, delayed: value => { delayed = value } }
}
test('real resolver routes original platforms, including built-in-only cold start without global init', async() => {
  const f = fixture()
  assert.equal((await f.resolveOrderedSource({ musicInfo: f.song('wy') })).sourceId, 'gdstudio')
  assert.equal((await f.resolveOrderedSource({ musicInfo: f.song('tx') })).sourceId, 'user_api_B')
  assert.equal((await f.resolveOrderedSource({ musicInfo: f.song('kw') })).sourceId, 'user_api_A')
  f.scripts.list = []; f.setting['common.apiSource'] = 'missing'
  f.playbackCoordinator.invalidate()
  const gd = f.song('wy'); gd.meta._qualitys = {}
  const result = await f.resolveOrderedSource({ musicInfo: gd })
  assert.equal(result.sourceId, 'gdstudio')
  assert.equal(result.quality, '192k')
  assert.equal(result.availableQuality, '320k')
})
test('native validation receives the optional cache key and write flag', async() => {
  const f = fixture()
  await f.resolveOrderedSource({ musicInfo: f.song('tx') })
  assert.deepEqual(f.probes[0].slice(2), [null, true])
})
test('validation and reused URLs use the resolved quality and the current write policy', async() => {
  const f = fixture()
  const song = f.song('wy')
  const readOnly = await f.resolveOrderedSource({ musicInfo: song, cacheWrite: false })
  assert.deepEqual(f.probes[0].slice(2), ['wy_123_192k_gdstudio', false])
  assert.equal(readOnly.cacheKey, 'wy_123_192k_gdstudio')
  assert.equal(readOnly.cacheWrite, false)
  const writable = await f.resolveOrderedSource({ musicInfo: song, cacheWrite: true })
  assert.equal(writable.cacheKey, readOnly.cacheKey)
  assert.equal(writable.cacheWrite, true)
  const disabled = await f.resolveOrderedSource({ musicInfo: song })
  assert.equal(disabled.cacheKey ?? null, null)
  assert.equal(f.calls.length, 1)
  f.playbackCoordinator.invalidate()
  f.gdResponse({ url: 'https://gd.test/unknown' })
  const unknown = await f.resolveOrderedSource({ musicInfo: song, cacheWrite: true })
  assert.equal(unknown.quality, null)
  assert.equal(unknown.cacheKey, 'wy_123_320k_gdstudio')
})
test('media validation uses response headers and source cache is invalidated on generation changes', async() => {
  const f = fixture()
  await f.resolveOrderedSource({ musicInfo: f.song('tx') })
  assert.deepEqual(f.probes[0][1], { Referer: 'https://script.test/' })
  await f.resolveOrderedSource({ musicInfo: f.song('tx') })
  assert.equal(f.calls.length, 1)
  f.playbackCoordinator.invalidate()
  await f.resolveOrderedSource({ musicInfo: f.song('tx') })
  assert.equal(f.calls.length, 2)
})
test('source-wide GD failure proceeds straight to explicit fallback and preserves classification without fallback', async() => {
  const f = fixture(); f.gdResponse({ error: 'too many requests' }); f.candidates([f.song('tx')])
  f.setting['player.fallbackSources'] = ['user_api_B']
  assert.equal((await f.resolveOrderedSource({ musicInfo: f.song('wy') })).sourceId, 'user_api_B')
  assert.equal(f.calls.length, 2)
  f.setting['player.fallbackSources'] = []
  await assert.rejects(f.resolveOrderedSource({ musicInfo: f.song('wy') }), e => e.kind == 'rateLimit' && e.scope == 'source')
})
test('late resolution after settings invalidation cannot probe or commit old media', async() => {
  const f = fixture(); let finish; f.delayed(new Promise(resolve => { finish = resolve }))
  const promise = f.resolveOrderedSource({ musicInfo: f.song('wy') })
  await new Promise(resolve => setImmediate(resolve))
  f.playbackCoordinator.invalidate(); finish()
  await assert.rejects(promise, /cancel request/)
  assert.equal(f.probes.length, 0)
})
test('download purpose and item quality reach the same resolver even while another platform plays', async() => {
  const f = fixture()
  const download = load('src/core/music/download.ts', { './online': { getMusicUrl: f.resolveOrderedSource }, './utils': {} })
  const result = await download.getMusicUrl({ musicInfo: { metadata: { musicInfo: f.song('wy'), quality: '192k' } }, isRefresh: false })
  assert.equal(result.sourceId, 'gdstudio')
  assert.equal(result.targetQuality, '192k')
  assert.equal(new URL(f.calls[0][1]).searchParams.get('br'), '192')
})

test('late global primary initialization does not cancel a valid platform session; user changes do', async() => {
  const { EventEmitter } = require('node:events')
  const events = new EventEmitter(); global.state_event = events
  const coordinator = load('src/core/music/playbackSession.ts').createPlaybackCoordinator()
  const init = load('src/core/init/userApi/index.ts', {
    '@/core/player/playInfo': { setMusicInfo() { throw Error('current audio quality must stay unchanged') } },
    '@/core/music/playbackSession': { playbackCoordinator: coordinator }, '@/utils/data': { getUserApiList: async() => [] },
    '@/core/userApi': { setUserApiList() {} }, '@/core/sourceRuntime': { initSourceRuntime() {} },
  }).default
  await init({})
  const signal = coordinator.begin('play')
  events.emit('apiSourceUpdated', 'user_api_slow_primary')
  assert.equal(signal.aborted, false)
  events.emit('configUpdated', ['common.apiSourceByPlatform'])
  assert.equal(signal.aborted, true)
})
