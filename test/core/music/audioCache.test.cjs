const test = require('node:test')
const assert = require('node:assert/strict')
const { fixture, settle } = require('../../helpers/preload-playback.cjs')
const load = require('../../helpers/load-ts-module.cjs')

const loadKeys = () => load('src/core/music/audioCacheKey.ts')
const loadPolicy = (lists = {}) => load('src/core/music/audioCachePolicy.ts', {
  '@/utils/listManage': lists,
  '@/config/constant': load('src/config/constant.ts'),
  '@/store/setting/state': { setting: { 'player.cacheSize': '1024' } },
})

test('key and prefixes are stable', () => {
  const { getAudioCacheSongId, buildAudioCacheKey, audioCacheKeyPrefix, buildPlaceholderUrl, isPlaceholderUrl } = loadKeys()
  const { toNewMusicInfo, toOldMusicInfo } = load('src/utils/index.ts', { './common': {}, '@/utils/simplify-chinese-main': {} })
  for (const [source, songmid, extra] of [
    ['kw', 62355680, {}],
    ['kg', 12345, { hash: '8A9B' }],
    ['tx', '003abc', { songId: 123456, strMediaMid: 'different' }],
    ['wy', 186016, {}],
    ['mg', '001234', { copyrightId: '600012345' }],
  ]) {
    const song = toNewMusicInfo({ source, songmid, _types: {}, ...extra })
    assert.equal(toOldMusicInfo(song).songmid, songmid)
    const songId = getAudioCacheSongId(song)
    assert.equal(songId, String(songmid))
    assert.equal(audioCacheKeyPrefix(source, songId), source + '_' + songmid + '_')
    assert.equal(audioCacheKeyPrefix(source, songId, '320k'), source + '_' + songmid + '_320k_')
    assert.equal(buildAudioCacheKey({ platform: source, songId, quality: '320k', sourceId: 'user_api_a_b' }), source + '_' + songmid + '_320k_user_api_a_b')
  }
  const url = buildPlaceholderUrl('wy_1_320k_source/a?b#c')
  assert.equal(url, 'https://lx-audio-cache.invalid/wy_1_320k_source%2Fa%3Fb%23c')
  assert.equal(isPlaceholderUrl(url), true)
  assert.equal(isPlaceholderUrl('https://lx-audio-cache.invalid.example/audio'), false)
})

test('membership lookup failure means read-only', async() => {
  const { shouldWriteAudioCache } = loadPolicy()
  const song = { id: 'kg-song-with-hash', meta: { songId: 123 } }
  const ids = []
  const getMusicExistListIds = async id => {
    ids.push(id)
    throw Error('storage unavailable')
  }
  assert.equal(await shouldWriteAudioCache(song, { onlyMyLists: true, getMusicExistListIds }), false)
  assert.equal(await shouldWriteAudioCache(song, { onlyMyLists: false, getMusicExistListIds }), true)
  assert.deepEqual(ids, [song.id])
})

test('only my lists ignores default temp download webdav', async() => {
  const { isInMyLists, getMusicExistListIds } = loadPolicy({
    userLists: [{ id: 'club' }],
    allMusicList: new Map([['default', [{ id: 'abc' }]], ['love', []]]),
    getListMusics: async id => id == 'club' ? [{ id: 'abc' }] : [],
  })
  for (const id of ['default', 'temp', 'download', 'webdav']) assert.equal(isInMyLists([id]), false)
  assert.equal(isInMyLists(['default', 'love']), true)
  assert.equal(isInMyLists(await getMusicExistListIds('abc')), true)
  assert.equal(isInMyLists(await getMusicExistListIds('missing')), false)
})

test('complete lookup uses any source and ranks qualities within the song prefix', async() => {
  const prefixes = []
  const native = {
    async findComplete(prefix) {
      prefixes.push(prefix)
      return 'wy_186016_320k_other_source'
    },
    async listComplete(prefix) {
      prefixes.push(prefix)
      return ['wy_186016_128k_a', 'wy_186016_flac_a', 'wy_186016_flac24bit_user_api_xyz', 'wy_186016_320k_a']
    },
  }
  const { findCachedAudio } = load('src/plugins/player/audioCache.ts', {
    'react-native': { NativeModules: { AudioCache: native } },
    '@/core/music/audioCacheKey': loadKeys(), '@/utils/musicSdk/gdstudio': load('src/utils/musicSdk/gdstudio.ts'),
  })
  const song = { id: 'wy_186016', source: 'wy', meta: { songId: 186016 } }
  assert.deepEqual(await findCachedAudio(song, '320k', 'target'), { key: 'wy_186016_320k_other_source', quality: '320k' })
  assert.deepEqual(await findCachedAudio(song, '320k', 'best'), { key: 'wy_186016_flac24bit_user_api_xyz', quality: 'flac24bit' })
  assert.deepEqual(prefixes, ['wy_186016_320k_', 'wy_186016_'])
})

test('preload passes the same key and write flag', async() => {
  const calls = []
  const { nextMusicPreload } = load('src/core/player/preloadResource.ts', {
    'react-native': { NativeModules: { MediaProbe: { warm: async(...args) => calls.push(args) } } },
    './nextPreload': load('src/core/player/nextPreload.ts'), '@/core/music/playbackSession': load('src/core/music/playbackSession.ts'),
  })
  for (const cacheWrite of [false, true]) {
    const resource = { url: 'https://music.test/a', headers: { Referer: 'app' }, cacheKey: 'wy_186016_320k_user_api_a', cacheWrite }
    const info = { id: 'wy_186016', source: 'wy' }
    const signal = new AbortController().signal
    await nextMusicPreload.start(info, async() => resource, signal)
    assert.deepEqual(calls.at(-1).slice(1), [resource.url, resource.headers, resource.cacheKey, cacheWrite])
    assert.deepEqual(await nextMusicPreload.take(info, signal), resource)
  }
})

test('target complete skips source resolution', async() => {
  const key = 'kw_A_flac_other_source'
  const f = fixture({ findCachedAudio: async() => ({ key, quality: 'flac' }) })
  await f.player.playMusicInfo(f.songs[0])
  await settle()
  assert.equal(f.calls.filter(call => call.startsWith('resolve:')).length, 0)
  assert.equal(f.resources[0][1].url, 'https://lx-audio-cache.invalid/' + key)
  assert.equal(f.resources[0][1].cacheWrite, false)
  assert.equal(f.state.musicInfo.quality, 'flac')
  assert.equal(f.state.musicInfo.qualityVerified, true)
  f.dispose()
})

test('resolution failure plays best complete quality', async() => {
  const key = 'kw_A_192k_old_source'
  const modes = []
  const f = fixture({ findCachedAudio: async(info, quality, mode) => {
    modes.push(mode)
    return mode == 'best' ? { key, quality: '192k' } : null
  } })
  f.resolver(async() => { throw Error('offline') })
  await f.player.playMusicInfo(f.songs[0])
  await settle()
  assert.deepEqual(modes, ['target', 'best'])
  assert.equal(f.calls.filter(call => call == 'resolve:A').length, 1)
  assert.equal(f.resources[0][1].cacheKey, key)
  assert.equal(f.state.musicInfo.quality, '192k')
  assert.equal(f.state.musicInfo.qualityVerified, true)
  assert.ok(f.calls.includes('player__using_cached_audio'))
  f.dispose()
})

test('placeholder playback error falls back to normal resolution', async() => {
  for (const [online, canRemove] of [[true, true], [true, false], [false, true]]) {
    const key = 'kw_A_flac_other_source'
    const removed = []
    const modes = []
    const f = fixture({
      findCachedAudio: async(info, quality, mode) => {
        modes.push(mode)
        return { key, quality: 'flac' }
      },
      removeKey: async key => {
        removed.push(key)
        if (!canRemove) throw Error('storage unavailable')
      },
    })
    const initEvents = load('src/core/init/player/playerEvent.ts', {
      '@/core/music/audioArchive': {},
      '@/core/music/playbackSession': { playbackCoordinator: f.coordinator },
      '@/core/player/helpers': require('../../../src/core/player/helpers'), '@/core/player/player': f.player, '@/core/player/party': { partyPlayer: f.partyPlayer }, '@/store/player/state': f.state, '@/store/setting/state': { setting: f.settings },
      '@/store/listeningTime/action': { getCurrentListeningSessionId: f.getCurrentListeningSessionId },
      '@/plugins/player/playList': {
        getLoadedPlaybackSessionId: () => f.resources.at(-1)?.[1].sessionId,
        getLoadedPlaceholderKey: () => {
          const resource = f.resources.at(-1)?.[1]
          return resource?.url.startsWith('https://lx-audio-cache.invalid/') ? resource.cacheKey : null
        },
      }, '@/core/player/playInfo': { setMusicInfo: value => Object.assign(f.state.musicInfo, value) },
      '@/core/player/playStatus': { setStatusText: value => f.calls.push(value) }, '@/plugins/player': { getPosition: async() => 0, isEmpty: () => true },
      '@/utils/tools': { isActive: () => true }, 'react-native-background-timer': { setTimeout: () => 1, clearTimeout() {} },
      '@/core/player/progress': {}, '@/store/recentPlay/action': {},
    }).default
    initEvents()
    global.app_event.on('error', () => { f.state.isPlay = false })
    f.settings['player.autoSkipOnError'] = false
    const writeFlags = []
    f.resolver(async(info, signal, purpose, cacheWrite) => {
      writeFlags.push(cacheWrite)
      if (!online) throw Error('offline')
      return { url: 'https://test/replacement', quality: '320k' }
    })
    await f.player.playMusicInfo(f.songs[0])
    await settle()
    f.coordinator.invalidate() // Source settings can change while the native track stays loaded.
    global.app_event.playerError()
    global.app_event.playerError()
    await settle()
    global.app_event.playerError()
    await settle()
    assert.deepEqual(removed, [key])
    assert.deepEqual(writeFlags, [canRemove ? true : undefined])
    assert.deepEqual(modes, ['target'])
    assert.equal(f.calls.filter(call => call == 'resolve:A').length, 1)
    assert.equal(f.resources.length, online ? 2 : 1)
    if (online) assert.equal(f.resources[1][1].url, 'https://test/replacement')
    f.dispose()
  }
})

test('promoting a preload applies the write policy for the next song', async() => {
  const cache = { findCachedAudio: async() => null, onlyMyLists: false }
  const f = fixture(cache)
  f.resolver(async() => ({ url: 'https://test/B', cacheKey: 'kw_B_320k_script', cacheWrite: true }))
  await f.stable()
  cache.onlyMyLists = true
  await f.player.playNext(true)
  await settle()
  assert.deepEqual(f.calls.filter(call => call.startsWith('resolve:')), ['resolve:B'])
  assert.equal(f.resources[0][1].cacheKey, 'kw_B_320k_script')
  assert.equal(f.resources[0][1].cacheWrite, false)
  f.dispose()
})

test('promoting a preload honors cache enable changes in either direction', async() => {
  for (const enabled of [true, false]) {
    const cache = { enabled, findCachedAudio: async() => ({ key: 'kw_B_320k_script', quality: '320k' }) }
    const f = fixture(cache)
    await f.stable()
    cache.enabled = !enabled
    await f.player.playNext(true)
    await settle()
    assert.equal(f.resources[0][1].url, enabled ? 'https://test/B' : 'https://lx-audio-cache.invalid/kw_B_320k_script')
    assert.equal(f.resources[0][1].cacheKey, enabled ? undefined : 'kw_B_320k_script')
    f.dispose()
  }
})

test('cancelled cache lookup releases the foreground request for a manual retry', async() => {
  let release
  const f = fixture({ findCachedAudio: async() => new Promise(resolve => { release = resolve }) })
  await f.player.playMusicInfo(f.songs[0])
  await settle()
  f.coordinator.invalidate()
  release(null)
  await settle()
  assert.equal(global.lx.gettingUrlId, '')
  assert.deepEqual(f.resources, [])
  f.dispose()
})

test('source cancellation never selects the offline fallback', async() => {
  const modes = []
  const f = fixture({ findCachedAudio: async(info, quality, mode) => {
    modes.push(mode)
    return mode == 'best' ? { key: 'kw_A_320k_old', quality: '320k' } : null
  } })
  f.resolver(async() => { throw Error('cancel request') })
  await assert.rejects(f.player.resolveMusicResource(f.songs[0]), /cancel request/)
  assert.deepEqual(modes, ['target'])
  f.dispose()
})
