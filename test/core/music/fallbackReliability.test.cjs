const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const load = require('../../helpers/load-ts-module.cjs')
const { fixture: playback, listenForErrors, settle } = require('../../helpers/preload-playback.cjs')

const song = { source: 'tx', id: 'tx_123', name: 'song', singer: 'artist', meta: { songId: '123', _qualitys: { '320k': {} } } }
const musicUrl = { actions: ['musicUrl'], qualitys: ['320k', '128k'] }

function sources(clock = { now: Date.now, setTimeout, clearTimeout }) {
  const state = { list: ['main', 'platform', 'one', 'two', 'three', 'four'].map(id => ({ id, version: '1' })) }
  const setting = { 'common.apiSource': 'main', 'common.apiSourceByPlatform': {}, 'player.playQuality': '320k', 'player.fallbackSources': ['one'] }
  const native = new Map()
  const requests = []
  const probes = []
  const starts = []
  const hooks = {
    capabilities: () => ({ tx: musicUrl }),
    candidates: async() => [],
    request: async id => ({ data: { url: 'https://test/' + id } }),
    validate: async() => {},
  }
  let listener
  const runtime = load('src/core/sourceRuntime.ts', {
    '@/store/setting/state': { setting },
    '@/store/userApi': { state },
    '@/utils/data': { getUserApiScript: async() => '/* script */' },
    '@/core/init/userApi/request': {},
    'react-native-background-timer': clock,
    '@/utils/nativeModules/userApi': {
      onScriptAction: fn => { listener = fn },
      userApiNative: {
        async loadScript({ id, runtimeId }) {
          native.set(runtimeId, id)
          listener({ runtimeId, action: 'init', data: { status: true, info: { sources: hooks.capabilities(id) } } })
        },
        sendAction(runtimeId, action, value) {
          const { requestKey, data } = JSON.parse(value)
          const id = native.get(runtimeId)
          requests.push([id, data.info.type])
          const reply = result => listener({ runtimeId, action: 'response', data: { requestKey, ...result } })
          hooks.request(id, data.info.musicInfo).then(result => reply({ status: true, result }), () => reply({ status: false }))
        },
        async destroy(runtimeId) { native.delete(runtimeId) },
      },
    },
  })
  const gd = load('src/utils/musicSdk/gdstudio.ts')
  const registry = load('src/core/music/sourceRegistry.ts', {
    '@/store/userApi': { state }, '@/utils': { toOldMusicInfo: info => info }, '@/utils/musicSdk/gdstudio': gd,
    '@/core/sourceRuntime': { ...runtime, getSourceRuntime: async id => {
      starts.push(id)
      return runtime.getSourceRuntime(id)
    } },
  })
  const session = load('src/core/music/playbackSession.ts')
  const { resolveOrderedSource } = load('src/core/music/orderedSource.ts', {
    'react-native-background-timer': clock,
    'react-native': { NativeModules: { MediaProbe: {
      async validate(...args) { probes.push(args); await hooks.validate(...args) },
      cancel() {},
    } } },
    './audioCacheKey': load('src/core/music/audioCacheKey.ts'), './playbackSession': session,
    '@/store/setting/state': { setting }, './utils': { getOtherSource: () => hooks.candidates() },
    './sourceRegistry': registry, './sourceSettings': load('src/core/music/sourceSettings.ts'), '@/utils/musicSdk/gdstudio': gd,
  })
  return { hooks, runtime, registry, setting, state, starts, requests, probes, native, coordinator: session.playbackCoordinator,
    resolve: options => resolveOrderedSource({ musicInfo: song, clock, ...options }) }
}

test('unrecoverable media error skips to next', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  for (const enabled of [false, true]) {
    const f = playback()
    f.settings['player.autoSkipOnError'] = enabled
    f.state.isPlay = false
    let loaded = true
    let register
    const events = new Map()
    global.lx.playerStatus = {}
    load('src/plugins/player/service.ts', {
      'react-native-track-player': { __esModule: true, default: {
        registerPlaybackService: fn => { register = fn() },
        addEventListener: (event, fn) => events.set(event, fn), pause: async() => {},
      }, Event: { PlaybackTrackChanged: 'track' }, State: {} },
      './utils': { isEmpty: () => true }, '@/core/lyric': {}, '@/core/common': {},
      './playList': { getCurrentTrackId: async() => 'sentinel', getLoadedMusicIdentity: () => loaded ? 'kw:A' : '' },
      '@/core/player/player': f.player, '@/core/player/playingFavorite': {},
      '@/core/player/audioQuality': load('src/core/player/audioQuality.ts'), '@/core/player/playInfo': { setMusicInfo() {} },
    }).default()
    await register()
    global.app_event.on('playerEnded', () => { void f.player.playNext(true) })
    listenForErrors(f, { setStop: async() => { loaded = false } })
    for (let i = 0; i < 3; i++) {
      global.app_event.playerError()
      await settle()
    }
    t.mock.timers.tick(1)
    await events.get('track')({ track: 'A' })
    t.mock.timers.tick(5000)
    await settle()
    assert.ok(f.calls.includes('player__error'))
    assert.equal(f.state.playMusicInfo.musicInfo.id, enabled ? 'B' : 'A')
    f.dispose()
  }
})

test('mid-song error retries the full chain without wiping other cached qualities', async() => {
  const s = sources()
  const f = playback({}, s.coordinator)
  s.setting['common.apiSourceByPlatform'] = { tx: 'platform' }
  s.setting['player.fallbackSources'] = ['main', 'one']
  let failing = false
  s.hooks.request = async id => {
    if (id == 'platform' || (failing && id == 'main')) throw Error('unavailable')
    return { data: { url: 'https://test/' + id } }
  }
  const low = await s.resolve({ quality: '128k' })
  f.resolver((info, signal, purpose, cacheWrite, options) => s.resolve(options))
  await f.player.playMusicInfo(song)
  await settle()
  assert.equal(f.resources[0][1].sourceId, 'main')
  listenForErrors(f)
  s.requests.length = 0
  failing = true
  global.app_event.playerError()
  await settle()
  assert.deepEqual(s.requests, [['platform', '320k'], ['main', '320k'], ['one', '320k']])
  assert.equal(f.resources.at(-1)[1].sourceId, 'one')
  s.requests.length = 0
  assert.deepEqual(await s.resolve({ quality: '128k' }), low)
  assert.ok(s.requests.every(([id]) => id != 'main'))
  f.dispose()
})

test('another error while the new address is on its way does not cancel that request', async() => {
  const f = playback()
  let release
  f.resolver(async(info, signal, purpose) => purpose == 'recovery'
    ? new Promise(resolve => { release = () => { resolve({ url: 'https://test/fresh' }) } })
    : { url: 'https://test/' + info.id })
  await f.player.playMusicInfo(f.songs[0])
  await settle()
  f.state.isPlay = false
  listenForErrors(f)
  // Listening together may ask the player to go on meanwhile, which only fails again.
  for (let i = 0; i < 3; i++) {
    global.app_event.playerError()
    await settle()
  }
  release()
  await settle()
  assert.equal(f.resources.at(-1)[1].url, 'https://test/fresh')
  f.dispose()
})

test('stopping while the song is loading ends the wait for it, nothing starts by itself later', async t => {
  for (const stopBySystem of [false, true]) {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    const f = playback()
    global.app_event.on('pause', () => { f.state.isPlay = false })
    listenForErrors(f)
    await f.player.playMusicInfo(f.songs[0])
    await settle()
    for (let i = 0; i < 2; i++) {
      f.player.play()
      f.state.isPlay = true
      global.app_event.playerLoadstart()
      if (stopBySystem) f.player.handleInterrupted(false)
      else await f.player.pause()
      assert.equal(f.resources.at(-1)[1].shouldPlay(), false)
      global.app_event.pause()
      t.mock.timers.tick(60_000)
      await settle()
      assert.deepEqual([f.resources.length, f.state.playMusicInfo.musicInfo.id], [1, 'A'])
    }
    f.dispose()
    t.mock.timers.reset()
  }
})

test('recovery keeps the platform override ahead of fallbacks', async() => {
  const s = sources()
  s.setting['common.apiSourceByPlatform'] = { tx: 'platform' }
  s.setting['player.fallbackSources'] = ['one']
  s.hooks.request = async id => {
    if (id == 'platform') throw Error('unavailable')
    return { data: { url: 'https://test/' + id } }
  }
  const key = 'tx_123_320k_old'
  const removed = []
  const f = playback({ findCachedAudio: async() => ({ key, quality: '320k' }), removeKey: async id => { removed.push(id) } }, s.coordinator)
  f.resolver((info, signal, purpose, cacheWrite, options) => s.resolve(options))
  await f.player.playMusicInfo(song)
  await settle()
  assert.equal(f.resources[0][1].cacheKey, key)
  listenForErrors(f, {}, key)
  global.app_event.on('error', () => {})
  global.app_event.playerError()
  await settle()
  assert.deepEqual(removed, [key])
  assert.deepEqual(s.requests, [['platform', '320k'], ['one', '320k']])
  assert.equal(f.resources.at(-1)[1].url, 'https://test/one')
  f.dispose()
})

test('a slow source cannot spend more than its budget across candidates', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] })
  for (const tryCandidate of [false, true]) {
    const s = sources()
    const started = Date.now()
    s.hooks.candidates = async() => Array.from({ length: 6 }, (_, i) => ({ ...song, id: 'candidate' + i }))
    const calls = []
    let failOriginal
    let lateReply
    s.hooks.request = async(id, info) => {
      calls.push([id, info.id, Date.now() - started])
      if (id == 'main') return new Promise((resolve, reject) => { lateReply = resolve; failOriginal = reject })
      return new Promise(resolve => setTimeout(() => resolve({ data: { url: 'https://test/backup' } }), 25))
    }
    const operation = s.resolve()
    await settle()
    t.mock.timers.tick(6000)
    if (tryCandidate) {
      failOriginal(Error('unavailable'))
      await settle()
    }
    t.mock.timers.tick(3999)
    await settle()
    const expected = [['main', song.id, 0]]
    if (tryCandidate) expected.push(['main', 'candidate0', 6000])
    assert.deepEqual(calls, expected)
    t.mock.timers.tick(1)
    await settle()
    assert.deepEqual(calls, [...expected, ['one', song.id, 10000]])
    const slowRuntime = await s.runtime.getSourceRuntime('main')
    assert.equal(slowRuntime.pending.size, 0)
    lateReply({ data: { url: 'https://test/stale' } })
    t.mock.timers.tick(25)
    assert.equal((await operation).sourceId, 'one')
    assert.equal(Date.now() - started, 10025)
    assert.deepEqual(s.probes.map(([, url]) => url), ['https://test/backup'])
  }
})

test('a source budget does not cut off media validation already in progress', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] })
  const s = sources()
  s.setting['player.fallbackSources'] = []
  s.hooks.candidates = async() => [song, { ...song, id: 'candidate' }]
  const toggled = []
  let reply
  let ready
  s.hooks.request = async(id, info) => info.id == song.id
    ? new Promise(resolve => { reply = resolve })
    : { data: { url: 'https://test/candidate' } }
  // Exercise the JS handoff with the timeout installed by the Android bridge.
  const java = fs.readFileSync(path.join(__dirname, '../../../android/app/src/main/java/cn/kuwo/player/platform/MediaProbe.java'), 'utf8')
  const timeout = Number(java.match(/postDelayed\(probe\.timeout, (\d+)\)/)?.[1])
  assert.equal(timeout, 10000)
  s.hooks.validate = async(id, url) => url == 'https://test/audio' && new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('media timeout')), timeout)
    ready = () => { clearTimeout(timer); resolve() }
  })
  for (const delay of [9999, 10000]) {
    // Local songs already have their candidate list when validation starts.
    const operation = s.resolve({ musicInfo: { ...song, source: 'local' }, isRefresh: true, onToggleSource: info => toggled.push(info.id) })
    await settle()
    t.mock.timers.tick(9999)
    reply({ data: { url: 'https://test/audio' } })
    await settle()
    t.mock.timers.tick(delay)
    ready()
    if (delay == 9999) assert.equal((await operation).url, 'https://test/audio')
    else await assert.rejects(operation, { kind: 'timeout', scope: 'source' })
  }
  assert.equal(s.requests.length, 2)
  assert.deepEqual(toggled, [])
})

test('missing _qualitys requests 128k', async() => {
  const s = sources()
  const musicInfo = { ...song, meta: { songId: '123' } }
  const result = await s.resolve({ musicInfo, cacheWrite: false })
  assert.deepEqual(s.requests, [['main', '128k']])
  assert.equal(result.cacheKey, 'tx_123_128k_main')
  assert.equal(result.cacheWrite, false)
})

test('stop cancels pending resolution without tombstoning cache', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const s = sources()
  const f = playback({}, s.coordinator)
  const low = await s.resolve({ quality: '128k' })
  let release
  s.hooks.request = () => new Promise(resolve => { release = resolve })
  f.resolver((info, signal, purpose, cacheWrite, options) => s.resolve(options))
  await f.player.playMusicInfo(song)
  await settle()
  await f.player.stop()
  release({ data: { url: 'https://test/late' } })
  await settle()
  assert.deepEqual(await s.resolve({ quality: '128k' }), low)
  assert.deepEqual(s.requests, [['main', '128k'], ['main', '320k']])
  assert.equal(s.probes.length, 1)
  assert.deepEqual(f.resources, [])
  // A rate-limit backoff is also pending work owned by this play lane.
  let attempts = 0
  f.resolver(async() => {
    if (++attempts == 1) throw Error(load('src/utils/message.ts').requestMsg.tooManyRequests)
    return { url: 'https://test/stale' }
  })
  await f.player.playMusicInfo(song)
  await settle()
  await f.player.stop()
  t.mock.timers.tick(6000)
  await settle()
  assert.equal(attempts, 1)
  const starting = f.player.playMusicInfo(song)
  await f.player.stop()
  await starting
  await settle()
  assert.equal(attempts, 1, 'a selection waiting for native stop must stay cancelled')
  let position
  listenForErrors(f, { getPosition: () => new Promise(resolve => { position = resolve }) })
  global.app_event.playerError()
  await f.player.stop()
  position(42)
  await settle()
  assert.equal(f.state.progress.nowPlayTime, 0)
  assert.equal(attempts, 1)
  f.dispose()
})

test('remembered capabilities skip unsupported sources without starting a runtime', async() => {
  const s = sources()
  s.setting['common.apiSource'] = 'platform'
  s.hooks.capabilities = id => id == 'platform' ? { wy: musicUrl } : { tx: musicUrl }
  await s.runtime.loadPrimarySource(s.state.list[1])
  s.setting['common.apiSource'] = 'main'
  for (const id of ['one', 'two', 'three', 'four']) await s.runtime.getSourceRuntime(id)
  assert.ok(![...s.native.values()].includes('platform'))
  s.setting['common.apiSourceByPlatform'] = { tx: 'platform' }
  assert.equal((await s.resolve()).sourceId, 'one')
  assert.ok(!s.starts.includes('platform'))
  const info = s.state.list[1]
  const old = s.runtime.sourceFingerprint(info)
  assert.deepEqual(s.registry.getKnownSourceCapabilities('platform', old), { wy: ['320k', '128k'] })
  info.version = '2'
  assert.equal(s.registry.getKnownSourceCapabilities('platform', s.runtime.sourceFingerprint(info)), null)
  s.hooks.capabilities = () => ({ tx: musicUrl })
  assert.equal((await s.resolve({ isRefresh: true })).sourceId, 'platform')
  assert.equal(s.starts.filter(id => id == 'platform').length, 1)
})

test('at most two idle fallback runtimes', async() => {
  for (const primaryLoaded of [false, true]) {
    const s = sources()
    const use = id => s.runtime.requestSource(id, 'tx', 'musicUrl', song, '128k')
    if (primaryLoaded) await s.runtime.loadPrimarySource(s.state.list[0])
    for (const id of ['one', 'two', 'three', 'four']) await use(id)
    assert.deepEqual([...s.native.values()], primaryLoaded ? ['main', 'three', 'four'] : ['three', 'four'])
  }
  const s = sources()
  let release
  s.hooks.request = async id => id == 'one' ? new Promise(resolve => { release = resolve }) : {}
  const use = id => s.runtime.requestSource(id, 'tx', 'musicUrl', song, '128k')
  const busy = use('one')
  await settle()
  for (const id of ['two', 'three', 'four']) await use(id)
  assert.deepEqual([...s.native.values()], ['one', 'three', 'four'])
  release({})
  await busy
  assert.deepEqual([...s.native.values()], ['one', 'four'])
  assert.equal(s.runtime.MAX_IDLE_FALLBACK_RUNTIMES, 2)

  // At the hard pool limit an idle primary can still make room for active work.
  const full = sources()
  await full.runtime.loadPrimarySource(full.state.list[0])
  const finish = []
  full.hooks.request = async id => id == 'three' ? {} : new Promise(resolve => { finish.push(resolve) })
  const acquire = id => full.runtime.requestSource(id, 'tx', 'musicUrl', song, '128k')
  const pending = Promise.all([acquire('one'), acquire('two')])
  await settle()
  try {
    await acquire('three')
    assert.deepEqual([...full.native.values()], ['one', 'two', 'three'])
  } finally {
    for (const resolve of finish) resolve({})
    await pending
  }
})
