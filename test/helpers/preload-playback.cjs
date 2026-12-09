const { EventEmitter } = require('node:events')
const load = require('./load-ts-module.cjs')
const helpers = require('../../src/core/player/helpers')
const settle = async() => new Promise(resolve => setImmediate(resolve))
const song = (id, source = 'kw') => ({ id, source, name: id, singer: 'artist', meta: { songId: id } })
const item = musicInfo => ({ musicInfo, listId: 'list', isTempPlay: false })
const hub = () => {
  const emitter = new EventEmitter()
  return new Proxy(emitter, { get: (target, key) => key in target ? target[key].bind?.(target) ?? target[key] : (...args) => target.emit(key, ...args) })
}
function fixture(cache = {}, coordinator = load('src/core/music/playbackSession.ts').createPlaybackCoordinator()) {
  const songs = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map(id => song(id))
  const state = { playMusicInfo: item(songs[0]), playInfo: { playerListId: 'list', playerPlayIndex: 0 }, playedList: [], tempPlayList: [], musicInfo: { id: 'A' }, progress: { nowPlayTime: 0 }, isPlay: true }
  const settings = { setting: { 'player.togglePlayMethod': 'listLoop', 'player.preloadNext': true, 'player.autoSkipOnError': true } }
  const party = { room: null }
  const privateFm = { isPrivateFmActive: false }
  const lists = { tempListMeta: {} }
  const dislike = { dislikeInfo: { names: new Set(), musicNames: new Set(), singerNames: new Set() } }
  const failures = load('src/core/player/preloadState.ts').createPreloadFailureState()
  const resources = []
  const calls = []
  let now = 0
  let online = true
  let resolver = async info => ({ url: `https://test/${info.id}`, quality: 'flac' })
  global.app_event = hub()
  global.state_event = hub()
  global.i18n = { t: key => key }
  global.lx = { isPlayedStop: false, gettingUrlId: '', restorePlayInfo: null }
  const reservation = load('src/core/player/nextPreload.ts').createNextPreload({ revision: coordinator.revision, warm: async() => {} })
  coordinator.onInvalidate(reservation.cancel)
  const emitQueue = () => global.state_event.playTempPlayListChanged(state.tempPlayList)
  const history = {
    clearPlayedList() {
      state.playedList = []
      global.state_event.playPlayedListChanged([])
    },
    removePlayedList: index => state.playedList.splice(index, 1),
    addPlayedList(info) {
      if (!state.playedList.some(it => helpers.createPlayerMusicIdentity(it.musicInfo) == helpers.createPlayerMusicIdentity(info.musicInfo))) state.playedList.push(info)
      global.state_event.playPlayedListChanged(state.playedList)
    },
  }
  const filter = load('src/core/player/utils.ts', { './playedList': history, '@/config/constant': { SPLIT_CHAR: { DISLIKE_NAME: '@', DISLIKE_NAME_ALIAS: '_' } }, '@/store/dislikeList': { state: dislike } })
  const policy = load('src/core/music/audioCachePolicy.ts', {
    '@/utils/listManage': {}, '@/config/constant': load('src/config/constant.ts'), '@/store/setting/state': settings,
  })
  const player = load('src/core/player/player.ts', {
    '@/core/music/audioCachePolicy': { ...policy, audioCachePolicy: {
      getAudioCacheEnabled: () => cache.enabled ?? !!cache.findCachedAudio,
      get onlyMyLists() { return !!cache.onlyMyLists },
      getMusicExistListIds: async() => [],
    } },
    '@/plugins/player/audioCache': { findCachedAudio: cache.findCachedAudio, audioCache: { removeKey: cache.removeKey } },
    '@/core/music/audioCacheKey': load('src/core/music/audioCacheKey.ts'),
    '@/store/listeningTime/action': { getCurrentListeningSessionId: () => 'fixture-session' },
    '@/core/music/playbackSession': { playbackCoordinator: coordinator },
    './preloadResource': { nextMusicPreload: reservation }, './preloadState': { preloadFailureState: failures },
    '@/plugins/player': { isInitialized: () => true, isEmpty: () => false, setPause: async() => {}, setPlay: async() => {}, setStop: async() => { state.isPlay = false }, setResource: (info, resource) => resources.push([info, resource]) },
    '@/core/player/playStatus': { setStatusText: value => calls.push(value) },
    '@/store/player/state': state, '@/store/setting/state': settings,
    '@/core/player/playInfo': { getList: () => songs, setPlayListId: id => { state.playInfo.playerListId = id }, setMusicInfo: value => Object.assign(state.musicInfo, value), setPlayMusicInfo: (listId, musicInfo, isTempPlay) => {
      coordinator.cancel('play')
      state.playMusicInfo = { listId, musicInfo, isTempPlay }
      state.musicInfo.id = musicInfo?.id
      const index = songs.indexOf(musicInfo)
      if (index >= 0 && !isTempPlay) state.playInfo.playerPlayIndex = index
      global.app_event.musicToggled()
    } },
    '@/core/player/playedList': history,
    '@/core/player/tempPlayList': {
      clearTempPlayeList() {
        state.tempPlayList = []
        emitQueue()
      },
      removeTempPlayList(index) {
        state.tempPlayList.splice(index, 1)
        emitQueue()
      },
    },
    '@/core/music': {
      async getMusicUrl(options) {
        const { musicInfo, signal, purpose, cacheWrite } = options
        calls.push(`resolve:${musicInfo.id}`)
        return resolver(musicInfo, signal, purpose, cacheWrite, options)
      },
      getPicPath: async() => '',
      getLyricInfo: async() => ({ rawlrcInfo: {} }),
    },
    '@/utils/message': load('src/utils/message.ts'),
    '@/utils/common': { getRandom: () => 0 },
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
    async stable() {
      state.isPlay = true
      global.app_event.playerPlaying()
      now += 5000
      global.state_event.playProgressChanged({})
      await settle()
      await settle()
    },
    async tick() {
      now += 1000
      global.state_event.playProgressChanged({})
      await settle()
      await settle()
    },
  }
}

module.exports = { fixture, settle, song, item, helpers }
