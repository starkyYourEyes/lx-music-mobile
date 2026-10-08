const test = require('node:test')
const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const load = require('../../helpers/load-ts-module.cjs')
const helpers = require('../../../src/core/player/helpers')
const settle = async() => new Promise(resolve => setImmediate(resolve))
const song = (id, source = 'kw') => ({ id, source, name: id, singer: 'artist', meta: {} })
const item = musicInfo => ({ musicInfo, listId: 'list', isTempPlay: false })
const hub = () => {
  const emitter = new EventEmitter()
  return new Proxy(emitter, { get: (target, key) => key in target ? target[key].bind?.(target) ?? target[key] : (...args) => target.emit(key, ...args) })
}
function fixture() {
  const songs = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map(id => song(id))
  const state = { playMusicInfo: item(songs[0]), playInfo: { playerListId: 'list', playerPlayIndex: 0 }, playedList: [], tempPlayList: [], musicInfo: { id: 'A' }, progress: { nowPlayTime: 0 }, isPlay: true }
  const settings = { setting: { 'player.togglePlayMethod': 'listLoop', 'player.preloadNext': true, 'player.autoSkipOnError': true } }
  const party = { room: null }
  const privateFm = { isPrivateFmActive: false }
  const lists = { tempListMeta: {} }
  const dislike = { dislikeInfo: { names: new Set(), musicNames: new Set(), singerNames: new Set() } }
  const failures = load('src/core/player/preloadState.ts').createPreloadFailureState()
  const coordinator = load('src/core/music/playbackSession.ts').createPlaybackCoordinator()
  const resources = []
  const calls = []
  let now = 0
  let online = true
  let resolver = async info => ({ url: `https://test/${info.id}`, quality: 'flac' })
  global.app_event = hub(); global.state_event = hub()
  global.i18n = { t: key => key }
  global.lx = { isPlayedStop: false, gettingUrlId: '', restorePlayInfo: null }
  const reservation = load('src/core/player/nextPreload.ts').createNextPreload({ revision: coordinator.revision, warm: async() => {} })
  coordinator.onInvalidate(reservation.cancel)
  const emitQueue = () => global.state_event.playTempPlayListChanged(state.tempPlayList)
  const history = { clearPlayedList: () => { state.playedList = []; global.state_event.playPlayedListChanged([]) }, removePlayedList: index => state.playedList.splice(index, 1), addPlayedList: info => {
    if (!state.playedList.some(it => helpers.createPlayerMusicIdentity(it.musicInfo) == helpers.createPlayerMusicIdentity(info.musicInfo))) state.playedList.push(info)
    global.state_event.playPlayedListChanged(state.playedList)
  } }
  const filter = load('src/core/player/utils.ts', { './playedList': history, '@/config/constant': { SPLIT_CHAR: { DISLIKE_NAME: '@', DISLIKE_NAME_ALIAS: '_' } }, '@/store/dislikeList': { state: dislike } })
  const player = load('src/core/player/player.ts', {
    '@/store/listeningTime/action': { getCurrentListeningSessionId: () => 'fixture-session' },
    '@/core/music/playbackSession': { playbackCoordinator: coordinator },
    './preloadResource': { nextMusicPreload: reservation }, './preloadState': { preloadFailureState: failures },
    '@/plugins/player': { isInitialized: () => true, isEmpty: () => false, setPause: async() => {}, setPlay: async() => {}, setStop: async() => { state.isPlay = false }, setResource: (info, resource) => resources.push([info, resource]) },
    '@/core/player/playStatus': { setStatusText: value => calls.push(value) },
    '@/store/player/state': state, '@/store/setting/state': settings,
    '@/core/player/playInfo': { getList: () => songs, setPlayListId: id => { state.playInfo.playerListId = id }, setMusicInfo: value => Object.assign(state.musicInfo, value), setPlayMusicInfo: (listId, musicInfo, isTempPlay) => {
      coordinator.cancel('play'); state.playMusicInfo = { listId, musicInfo, isTempPlay }; state.musicInfo.id = musicInfo?.id
      const index = songs.indexOf(musicInfo); if (index >= 0 && !isTempPlay) state.playInfo.playerPlayIndex = index
      global.app_event.musicToggled()
    } },
    '@/core/player/playedList': history,
    '@/core/player/tempPlayList': { clearTempPlayeList: () => { state.tempPlayList = []; emitQueue() }, removeTempPlayList: index => { state.tempPlayList.splice(index, 1); emitQueue() } },
    '@/core/music': { getMusicUrl: async({ musicInfo, signal, purpose }) => { calls.push(`resolve:${musicInfo.id}`); return resolver(musicInfo, signal, purpose) }, getPicPath: async() => '', getLyricInfo: async() => ({ rawlrcInfo: {} }) },
    '@/utils/message': { requestMsg: { cancelRequest: 'cancel request' } }, '@/utils/common': { getRandom: () => 0 },
    './utils': filter, '@/store/dislikeList': { state: dislike },
    'react-native-background-timer': { setTimeout: () => 1, clearTimeout: () => {} },
    '@/utils/tools': { debounceBackgroundTimer: fn => fn }, '@/config/constant': { LIST_IDS: { TEMP: 'temp' } },
    '@/core/list': {}, '@/core/dislikeList': {}, '@/store/party/state': party,
    '@/utils/musicSdk': { findMusic: async() => [] }, '@/utils': {},
    '@/store/privateFm/action': { ensurePrivateFmNextSongs: async() => {}, exitPrivateFmMode: () => {}, PRIVATE_FM_TEMP_LIST_ID: 'fm' },
    '@/store/privateFm/state': privateFm, '@/store/list/state': lists, './helpers': helpers,
  })
  const realScheduler = load('src/core/player/preloadScheduler.ts')
  const init = load('src/core/init/player/preloadNextMusic.ts', {
    '@/core/player/player': player, '@/core/music/playbackSession': { playbackCoordinator: coordinator },
    '@/core/player/preloadState': { preloadFailureState: failures }, '@/core/player/helpers': helpers,
    '@/core/player/preloadResource': { nextMusicPreload: reservation, isPreloadNetworkAvailable: async() => online },
    '@/core/player/preloadScheduler': { createPreloadScheduler: deps => realScheduler.createPreloadScheduler({ ...deps, now: () => now }) },
    '@/core/player/playStatus': { setStatusText: value => calls.push(value) }, '@/store/player/state': state, '@/store/setting/state': settings,
  }).default
  const dispose = init()
  return { player, state, settings: settings.setting, songs, party, failures, resources, reservation, calls, coordinator, privateFm, lists, dispose,
    resolver: value => { resolver = value }, network: value => { online = value },
    async stable() { state.isPlay = true; global.app_event.playerPlaying(); now += 5000; global.state_event.playProgressChanged({}); await settle(); await settle() },
    async tick() { now += 1000; global.state_event.playProgressChanged({}); await settle(); await settle() },
  }
}

test('sequential prefetch and advance share one request and never play during preparation', async() => {
  const f = fixture(); await f.stable()
  assert.deepEqual(f.calls.filter(it => it.startsWith('resolve:')), ['resolve:B'])
  assert.equal(f.resources.length, 0)
  await f.player.playNext(true); await settle()
  assert.equal(f.resources[0][0].id, 'B')
  assert.equal(f.resources[0][1].sessionId, 'fixture-session')
  assert.deepEqual(f.calls.filter(it => it.startsWith('resolve:')), ['resolve:B'])
  f.dispose()
})

test('next NetEase song uses its original identity and preload purpose, ignoring stale matched platform', async() => {
  const f = fixture(); f.songs[1].source = 'wy'; f.songs[1].meta.toggleMusicInfo = song('old', 'tx')
  const observed = []
  f.resolver(async(info, signal, purpose) => { observed.push([info.source, info.id, purpose]); return 'https://test/B' })
  await f.stable()
  assert.deepEqual(observed, [['wy', 'B', 'preload']])
  await f.player.playNext(true); await settle()
  assert.equal(f.resources[0][0].id, 'B')
  assert.equal(observed.length, 1)
  f.dispose()
})

test('GD rate limits and source configuration failures do not mark five songs unavailable', async() => {
  for (const kind of ['rateLimit', 'configuration', 'network', 'timeout', 'cancelled']) {
    const f = fixture(); f.resolver(async() => { throw Object.assign(Error(kind), { kind, scope: kind == 'cancelled' ? 'session' : 'source' }) })
    await f.stable(); for (let i = 0; i < 8; i++) await f.tick()
    assert.equal(f.failures.failed.size, 0)
    assert.equal(f.failures.stopped, false)
    f.dispose()
  }
})

test('platform configuration change discards a reserved URL before foreground playback', async() => {
  const f = fixture(); await f.stable()
  global.state_event.configUpdated(['common.apiSourceByPlatform'])
  await f.player.playNext(true); await settle()
  assert.deepEqual(f.calls.filter(it => it.startsWith('resolve:')), ['resolve:B', 'resolve:B'])
  f.dispose()
})

test('random reservation survives history updates and temporary queue consumption', async() => {
  for (const temporary of [false, true]) {
    const f = fixture(); f.settings['player.togglePlayMethod'] = 'random'; f.state.playedList.push(item(f.songs[0]))
    if (temporary) f.state.tempPlayList.push({ ...item(song('later')), isTempPlay: true })
    await f.stable()
    const target = temporary ? 'later' : f.player.peekRandomNextMusicInfo().musicInfo.id
    await f.player.playNext(true); await settle()
    assert.equal(f.resources[0][0].id, target)
    assert.deepEqual(f.calls.filter(it => it.startsWith('resolve:')), [`resolve:${target}`])
    assert.equal(f.state.tempPlayList.length, 0)
    f.dispose()
  }
})

test('single loop, manual next, ordered end and list wrap select the correct track', async() => {
  const f = fixture(); f.settings['player.togglePlayMethod'] = 'singleLoop'
  assert.equal((await f.player.getNextPlayMusicInfo()).musicInfo.id, 'A')
  assert.equal((await f.player.getNextPlayMusicInfo(new Set(), false)).musicInfo.id, 'B')
  f.state.playMusicInfo = item(f.songs.at(-1)); f.state.playInfo.playerPlayIndex = f.songs.length - 1
  f.settings['player.togglePlayMethod'] = 'list'
  assert.equal(await f.player.getNextPlayMusicInfo(), null)
  f.settings['player.togglePlayMethod'] = 'listLoop'
  assert.equal((await f.player.getNextPlayMusicInfo()).musicInfo.id, 'A')
  f.settings['player.togglePlayMethod'] = 'none'
  assert.equal(await f.player.getNextPlayMusicInfo(), null)
  f.dispose()
})

test('random history is preserved by preview and cleared only when starting a new cycle', async() => {
  const f = fixture(); f.settings['player.togglePlayMethod'] = 'random'
  f.state.playMusicInfo = item(f.songs.at(-1)); f.state.playInfo.playerPlayIndex = f.songs.length - 1
  f.state.playedList = f.songs.map(item)
  const original = [...f.state.playedList]
  await f.stable()
  assert.deepEqual(f.state.playedList, original)
  await f.player.playNext(true); await settle()
  assert.deepEqual(f.state.playedList.map(it => it.musicInfo.id), ['A'])
  assert.deepEqual(f.calls.filter(it => it.startsWith('resolve:')), ['resolve:A'])
  f.dispose()
})

test('failed songs are skipped only within the run, five failures stop advancement, manual next retries', async() => {
  const f = fixture(); f.resolver(async() => { throw Error('unavailable') })
  await f.stable(); for (let i = 0; i < 7; i++) await f.tick()
  assert.equal(f.failures.failed.size, 5)
  assert.equal(f.songs.length, 7)
  assert.equal(f.resources.length, 0)
  await f.player.playNext(true)
  assert.equal(f.resources.length, 0)
  assert.ok(f.calls.includes('player__preload_stopped'))
  // Flush the existing stop event before explicit manual playback.
  await settle()
  f.resolver(async info => ({ url: `https://test/${info.id}` }))
  await f.player.playNext(false); await settle()
  assert.equal(f.resources[0][0].id, 'B')
  f.dispose()
})

test('auto skip disabled retries the failed preload when selected without advancing early', async() => {
  const f = fixture(); f.settings['player.autoSkipOnError'] = false
  let count = 0; f.resolver(async() => { if (++count == 1) throw Error('transient'); return 'https://test/B' })
  await f.stable(); await f.tick()
  assert.equal(count, 1); assert.equal(f.failures.failed.size, 0); assert.equal(f.resources.length, 0)
  await f.player.playNext(true); await settle()
  assert.equal(count, 2); assert.equal(f.resources[0][0].id, 'B')
  f.dispose()
})

test('the five-failure notice survives stop handlers and no delayed stop cancels a manual retry', async() => {
  const f = fixture()
  for (const info of f.songs.slice(1, 6)) f.failures.add(info)
  const clearStatus = () => f.calls.push('cleared by stop')
  global.app_event.on('stop', clearStatus)
  await f.player.playNext(true)
  assert.equal(f.calls.at(-1), 'player__preload_stopped')
  await f.player.playNext(false); await settle()
  assert.equal(f.resources[0][0].id, 'B')
  assert.equal(f.resources[0][1].signal.aborted, false)
  global.app_event.off('stop', clearStatus)
  f.dispose()
})

test('manual switching cancels delayed preload; stale resolution neither plays nor poisons the next request', async() => {
  const f = fixture(); let release; let oldSignal
  f.resolver(async(info, signal) => info.id == 'B' ? new Promise(resolve => { release = resolve; oldSignal = signal }) : { url: `https://test/${info.id}` })
  await f.stable()
  await f.player.playMusicInfo(f.songs[2]); await settle()
  assert.equal(oldSignal.aborted, true)
  release({ url: 'https://test/stale' }); await settle()
  assert.deepEqual(f.resources.map(([info]) => info.id), ['C'])
  f.dispose()
})

test('queue, source and quality changes invalidate reservations and stop unregisters all listeners', async() => {
  const f = fixture(); await f.stable()
  f.songs.splice(1, 1); global.app_event.myListMusicUpdate(['list']); await f.tick()
  assert.deepEqual(f.calls.filter(it => it.startsWith('resolve:')), ['resolve:B', 'resolve:C'])
  f.settings['player.playQuality'] = 'flac'; global.state_event.configUpdated(['player.playQuality'], {}); await f.tick()
  assert.equal(f.calls.filter(it => it == 'resolve:C').length, 2)
  f.coordinator.invalidate(); await f.tick()
  assert.equal(f.calls.filter(it => it == 'resolve:C').length, 3)
  f.dispose()
  assert.equal(global.app_event.eventNames().length, 0)
  assert.equal(global.state_event.eventNames().length, 0)
})

test('party and private FM previews obey their own queue, failed entries are not consumed during preview', async() => {
  const f = fixture()
  f.party.room = { roomId: 'room', playback: { currentIndex: 0, queue: f.songs.slice(0, 3).map(musicInfo => ({ id: musicInfo.id, musicInfo })) } }
  assert.equal((await f.player.getNextPlayMusicInfo(new Set(['kw:B']))).musicInfo.id, 'C')
  assert.equal(await f.player.getNextPlayMusicInfo(new Set(['kw:B', 'kw:C'])), null)
  assert.equal(f.party.room.playback.queue.length, 3)
  f.party.room = null; f.privateFm.isPrivateFmActive = true; f.state.playInfo.playerListId = 'temp'; f.lists.tempListMeta.id = 'fm'
  assert.equal((await f.player.getNextPlayMusicInfo(new Set(['kw:B']))).musicInfo.id, 'C')
  f.dispose()
})
