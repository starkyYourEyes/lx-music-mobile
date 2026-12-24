const test = require('node:test')
const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const load = require('../../helpers/load-ts-module.cjs')

const constants = load('src/config/constant.ts')
const defaults = load('src/config/defaultSetting.ts', { './constant': constants }).default
const { storageDataPrefix: prefix } = constants
const loadSettings = (audioCache = {}) => load('src/core/music/audioCacheSetting.ts', {
  '@/plugins/player/audioCache': { audioCache },
})

function storageFixture(entries = []) {
  const disk = new Map(entries)
  return {
    disk,
    getData: async key => disk.get(key) ?? null,
    saveData: async(key, value) => disk.set(key, structuredClone(value)),
    getAllKeys: async() => [...disk.keys()],
    removeDataMultiple: async keys => keys.forEach(key => disk.delete(key)),
  }
}

function loadConfig(storage) {
  return load('src/config/setting.ts', {
    '@/config/constant': constants, '@/config/defaultSetting': defaults, '@/plugins/storage': storage,
    './migrateSetting': {}, './migrate': {}, '@/utils/tools': {}, '@/store/setting/state': { setting: defaults },
    '@/utils': load('src/utils/index.ts', { './common': {}, '@/utils/simplify-chinese-main': {} }),
    '@/core/music/sourceSettings': load('src/core/music/sourceSettings.ts'),
    '@/core/music/audioCacheSetting': loadSettings(),
    '@/theme/palette': { migrateThemeSetting: () => ({}) },
  })
}

test('migrates legacy cache sizes', () => {
  const { migrateAudioCacheSetting, AUDIO_CACHE_SIZE_TIERS_MB } = loadSettings()
  assert.deepEqual(AUDIO_CACHE_SIZE_TIERS_MB, [1024, 2048, 5120, 10240, 20480, 51200])
  for (const old of [undefined, '', '  ', '0', 'abc']) {
    assert.deepEqual(migrateAudioCacheSetting(old), { enable: false, maxSizeMb: 2048 })
  }
  for (const [old, tier] of [['1', 1024], ['1024', 1024], ['1500', 2048], ['2049', 5120],
    ['5121', 10240], ['10241', 20480], ['20481', 51200], ['99999', 51200]]) {
    assert.deepEqual(migrateAudioCacheSetting(old), { enable: true, maxSizeMb: tier })
  }
})

test('2.7 migration runs once and keeps other keys', async() => {
  const storage = storageFixture([[prefix.setting, {
    version: '2.6', 'player.cacheSize': '1500', 'player.playbackRate': 1.5,
    'common.apiSourceByPlatform': { wy: 'gdstudio' },
  }]])
  const { initSetting } = loadConfig(storage)
  const { setting } = await initSetting()
  assert.equal(setting.version, defaults.version)
  assert.equal(setting['player.audioCache.enable'], true)
  assert.equal(setting['player.audioCache.maxSizeMb'], 2048)
  assert.equal(setting['player.cacheSize'], '1500')
  assert.equal(setting['player.playbackRate'], 1.5)
  assert.deepEqual(setting['common.apiSourceByPlatform'], { wy: 'gdstudio' })
  const changed = { ...setting, 'player.audioCache.enable': false, 'player.audioCache.maxSizeMb': 5120 }
  await storage.saveData(prefix.setting, changed)
  assert.deepEqual((await initSetting()).setting, changed)
})

test('fresh installs enable the 2 GB tier with list filtering and archiving off', async() => {
  const { setting } = await loadConfig(storageFixture()).initSetting()
  assert.equal(setting['player.audioCache.enable'], true)
  assert.equal(setting['player.audioCache.maxSizeMb'], 2048)
  assert.equal(setting['player.audioCache.onlyMyLists'], false)
  assert.equal(setting['player.audioCache.autoArchive'], false)
  assert.equal(setting['player.audioCache.archiveDir'], '')
})

function loadPlayerInit(setting, storage, audioCache, migratePlayerCache = async() => {}) {
  global.state_event = new EventEmitter()
  global.app_event = new EventEmitter()
  return load('src/core/init/player/player.ts', {
    '@/core/player/playedList': {}, '@/core/player/player': {}, '@/core/player/playStatus': {},
    '@/plugins/player': {}, '@/plugins/player/playList': {}, '@/store/player/state': {},
    '@/store/setting/state': { setting }, '@/plugins/storage': storage, '@/config/constant': constants,
    '@/plugins/player/utils': { migratePlayerCache }, '@/plugins/player/audioCache': { audioCache },
    '@/core/music/audioCacheSetting': loadSettings(audioCache),
    '@/utils/log': { log: { warn() {} } },
  }).default
}

test('startup applies the migrated tier even if the player initialised with the legacy size', async() => {
  const storage = storageFixture([[prefix.setting, { version: '2.6', 'player.cacheSize': '1500' }]])
  const { setting } = await loadConfig(storage).initSetting()
  for (const alreadyInitialised of [true, false]) {
    const calls = []
    let capacity
    let moved = false
    const migratePlayerCache = async() => {
      if (!moved) calls.push('move')
      moved = true
    }
    global.lx = { playerStatus: {} }
    const { initial } = load('src/plugins/player/index.ts', {
      'react-native-track-player': { async setupPlayer({ maxCacheSize }) {
        assert.equal(maxCacheSize, 1500 * 1024)
        assert.equal(moved, true, 'move the old directory before native setup opens the cache')
        // setupPlayer passes KiB to native, where configureInitial honours an existing configuration.
        capacity ??= maxCacheSize * 1024
      } },
      './utils': { migratePlayerCache, updateOptions: async() => {}, setVolume: async() => {}, setPlaybackRate: async() => {} },
    })
    const setup = () => initial({ cacheSize: Number(setting['player.cacheSize']), volume: 1, playRate: 1 })
    if (alreadyInitialised) await setup()
    const audioCache = {
      async configure(enabled, bytes) {
        assert.equal(enabled, true)
        capacity = bytes
        calls.push('configure')
      },
      async purgeLegacyKeys() { calls.push('purge') },
    }
    await loadPlayerInit(setting, storage, audioCache, migratePlayerCache)()
    if (!alreadyInitialised) await setup()
    assert.equal(capacity, 2048 * 1024 * 1024)
    assert.deepEqual(calls, alreadyInitialised ? ['move', 'configure', 'purge'] : ['move', 'configure'])
  }
  assert.equal(storage.disk.get('@audio_cache_legacy_purged'), true)
})

test('an unsuccessful legacy purge is retried at next startup', async() => {
  const storage = storageFixture()
  let attempts = 0
  const audioCache = {
    async configure() {},
    async purgeLegacyKeys() { if (++attempts == 1) throw Error('cache unavailable') },
  }
  await loadPlayerInit(defaults, storage, audioCache)()
  assert.equal(storage.disk.has(prefix.audioCacheLegacyPurged), false)
  await loadPlayerInit(defaults, storage, audioCache)()
  assert.equal(storage.disk.get(prefix.audioCacheLegacyPurged), true)
  assert.equal(attempts, 2)
})

test('setting changes reconfigure the native cache and update the next track policy', async() => {
  const setting = { ...defaults, 'player.cacheSize': '0' }
  const calls = []
  const audioCache = { configure: async(...args) => calls.push(args), purgeLegacyKeys: async() => 0 }
  const { audioCachePolicy } = load('src/core/music/audioCachePolicy.ts', {
    '@/config/constant': constants, '@/store/setting/state': { setting }, '@/utils/listManage': {},
  })
  await loadPlayerInit(setting, storageFixture(), audioCache)()
  assert.equal(audioCachePolicy.getAudioCacheEnabled(), true)
  assert.equal(audioCachePolicy.onlyMyLists, false)
  const change = async patch => {
    Object.assign(setting, patch)
    global.state_event.emit('configUpdated', Object.keys(patch), patch)
    await new Promise(resolve => setImmediate(resolve))
  }
  await change({ 'player.audioCache.maxSizeMb': 1024 })
  await change({ 'player.audioCache.enable': false })
  await change({ 'player.audioCache.onlyMyLists': true })
  await change({ 'player.volume': 0.75 })
  assert.equal(audioCachePolicy.onlyMyLists, true)
  assert.equal(audioCachePolicy.getAudioCacheEnabled(), false)
  assert.deepEqual(calls, [[true, 2 ** 31], [true, 2 ** 30], [false, 2 ** 30], [false, 2 ** 30]])
})

function loadQueue(clear, skip = async() => {}) {
  const queue = []
  return load('src/plugins/player/playList.ts', {
    'react-native-track-player': {
      getCurrentTrack: async() => null, add: async tracks => queue.push(...tracks), getQueue: async() => [...queue],
      pause: async() => {}, skip, play: async() => {}, remove: async indices => queue.splice(0, indices.length),
    },
    'react-native-background-timer': {}, '@/config': { defaultUrl: 'asset:///silent.mp3' }, '@/core/favorite': {},
    '@/store/setting/state': { setting: {} }, '@/core/music/audioCacheKey': load('src/core/music/audioCacheKey.ts'),
    './audioCache': { audioCache: { clear } },
  })
}

test('clear passes the playing key as exception', async() => {
  const except = []
  const key = 'wy_123_320k_user_api_a'
  const player = loadQueue(async keys => except.push(keys))
  global.lx = {}
  const song = { id: 'wy_123', name: 'song', source: 'wy', meta: {} }
  for (const url of ['https://cdn.test/music', 'https://lx-audio-cache.invalid/' + key]) {
    player.playMusic(song, { url, cacheKey: key }, 0)
    await new Promise(resolve => setImmediate(resolve))
    await player.clearAudioCache()
  }
  player.resetLoadedMusicIdentity()
  await player.clearAudioCache()
  assert.deepEqual(except, [[key], [key], []])
})

test('clearing while a native skip is pending protects the incoming cached song', async() => {
  const except = []
  const key = 'wy_123_320k_user_api_a'
  let finishSkip
  const player = loadQueue(async keys => except.push(keys), () => new Promise(resolve => { finishSkip = resolve }))
  global.lx = {}
  player.playMusic({ id: 'wy_123', source: 'wy', meta: {} }, { url: 'https://lx-audio-cache.invalid/' + key, cacheKey: key }, 0)
  await new Promise(resolve => setImmediate(resolve))
  const clearing = player.clearAudioCache()
  finishSkip()
  await clearing
  assert.deepEqual(except, [[key]])
})

test('storage counts and clears song addresses and raw lyrics separately', async() => {
  const keys = [prefix.musicOtherSource + 'track', prefix.musicUrl + 'track_320k',
    prefix.lyric + 'track', prefix.lyric + 'track_edited', prefix.setting]
  const storage = storageFixture(keys.map(key => [key, 'saved']))
  const data = load('src/utils/data.ts', {
    '@/plugins/storage': storage, '@/config/constant': constants, './common': { throttle: fn => fn },
    '@/core/userApiSync/helpers': {}, '@/core/userApiSync/repository': { createUserApiRepository: () => ({}) },
    './atomicSnapshot': { createAtomicSnapshot: () => ({}) },
  })
  assert.deepEqual(await data.getMetaCache(), { otherSourceKeys: [keys[0]], musicUrlKeys: [keys[1]], lyricKeys: [keys[2]] })
  await data.clearMusicUrl()
  assert.deepEqual([...storage.disk.keys()], [keys[0], keys[2], keys[3], keys[4]])
  await data.clearLyric()
  assert.deepEqual([...storage.disk.keys()], [keys[0], keys[3], keys[4]])
})

test('audio cache preferences stay on the device across backup and restore', () => {
  const { portableSettings, mapSettings } = require('../../../src/core/backup/fullHelpers')
  const local = { 'player.audioCache.enable': true, 'player.audioCache.maxSizeMb': 2048,
    'player.audioCache.onlyMyLists': false, 'player.audioCache.autoArchive': false, 'player.audioCache.archiveDir': '' }
  const remote = { 'player.audioCache.enable': false, 'player.audioCache.maxSizeMb': 51200,
    'player.audioCache.onlyMyLists': true, 'player.audioCache.autoArchive': true, 'player.audioCache.archiveDir': '/remote' }
  assert.deepEqual(portableSettings(local), {})
  assert.deepEqual(mapSettings(remote, local), { ...local, 'webdav.password': '' })
})

test('changing the cache policy discards a preload prepared under the old policy', async() => {
  const f = require('../../helpers/preload-playback.cjs').fixture()
  try {
    for (const key of ['player.audioCache.enable', 'player.audioCache.onlyMyLists']) {
      const signal = new AbortController().signal
      await f.reservation.start(f.songs[1], async() => ({ url: 'https://test/B', cacheWrite: true }), signal)
      global.state_event.configUpdated([key])
      assert.equal(f.reservation.take(f.songs[1], signal), null)
    }
  } finally { f.dispose() }
})

test('overlapping player initialisations share the legacy purge', async() => {
  const storage = storageFixture()
  let purges = 0
  const init = loadPlayerInit(defaults, storage, {
    configure: async() => {},
    async purgeLegacyKeys() { purges++ },
  })
  await Promise.all([init(), init()])
  assert.equal(purges, 1)
  assert.equal(storage.disk.get(prefix.audioCacheLegacyPurged), true)
})

test('cache setup failures leave app startup usable and the purge pending', async() => {
  for (const failing of ['move', 'configure']) {
    const storage = storageFixture()
    let purged = false
    const audioCache = {
      async configure() { if (failing == 'configure') throw Error('cache unavailable') },
      async purgeLegacyKeys() { purged = true },
    }
    const init = loadPlayerInit(defaults, storage, audioCache, async() => {
      if (failing == 'move') throw Error('move failed')
    })
    await init()
    assert.equal(purged, false)
    assert.equal(storage.disk.has(prefix.audioCacheLegacyPurged), false)
  }
})
