const { EventEmitter } = require('node:events')
const load = require('./load-ts-module.cjs')
const helpers = require('../../src/core/player/helpers')
const settle = async() => new Promise(resolve => setImmediate(resolve))
const song = (id, source = 'kw') => ({ id, source, name: id, singer: 'artist', meta: { songId: id } })
const item = musicInfo => ({ musicInfo, listId: 'list', isTempPlay: false })
/** isAsync 时和 src/event/Event.ts 一样，事件晚一步才逐个送达 */
const hub = isAsync => {
  const emitter = new EventEmitter()
  return new Proxy(emitter, { get: (target, key) => key in target ? target[key].bind?.(target) ?? target[key] : (...args) => isAsync ? setImmediate(() => target.emit(key, ...args)) : target.emit(key, ...args) })
}
function fixture(cache = {}, coordinator = load('src/core/music/playbackSession.ts').createPlaybackCoordinator(), { isEventAsync = false } = {}) {
  const songs = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map(id => song(id))
  const state = { playRate: 1, playMusicInfo: item(songs[0]), playInfo: { playerListId: 'list', playerPlayIndex: 0 }, playedList: [], tempPlayList: [], musicInfo: { id: 'A' }, progress: { nowPlayTime: 0, maxPlayTime: 0 }, isPlay: true }
  const settings = { setting: { 'player.togglePlayMethod': 'listLoop', 'player.preloadNext': true, 'player.autoSkipOnError': true } }
  const partyPlayer = load('src/shared/party/player.ts', { './room': load('src/shared/party/room.ts') }).createPartyPlayer()
  const privateFm = { isPrivateFmActive: false }
  const lists = { tempListMeta: {} }
  const dislike = { dislikeInfo: { names: new Set(), musicNames: new Set(), singerNames: new Set() } }
  const failures = load('src/core/player/preloadState.ts').createPreloadFailureState()
  const resources = []
  const calls = []
  /** What the song player was told, and what it answers. */
  const native = { calls: [], position: 0, duration: 200, sessionId: '', isEmpty: false }
  /** 每换一首歌就是一次新的收听 */
  let session = 0
  const getCurrentListeningSessionId = () => `session-${session}`
  const lyrics = []
  let now = 0
  let online = true
  /** 换歌后过这么久才去加载，0 是马上 */
  let loadDelay = 0
  let resolver = async info => ({ url: `https://test/${info.id}`, quality: 'flac' })
  global.app_event = hub(isEventAsync)
  global.state_event = hub(isEventAsync)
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
  const setProgress = (time, maxTime = state.progress.maxPlayTime) => {
    state.progress = { ...state.progress, nowPlayTime: time, maxPlayTime: maxTime }
    global.state_event.playProgressChanged(state.progress)
  }
  const player = load('src/core/player/player.ts', {
    '@/core/player/progress': { setProgress },
    '@/core/music/audioCachePolicy': { ...policy, audioCachePolicy: {
      getAudioCacheEnabled: () => cache.enabled ?? !!cache.findCachedAudio,
      get onlyMyLists() { return !!cache.onlyMyLists },
      getMusicExistListIds: async() => [],
    } },
    '@/plugins/player/audioCache': { findCachedAudio: cache.findCachedAudio, audioCache: { removeKey: cache.removeKey } },
    '@/core/music/audioCacheKey': load('src/core/music/audioCacheKey.ts'),
    '@/store/listeningTime/action': { getCurrentListeningSessionId },
    '@/core/music/playbackSession': { playbackCoordinator: coordinator },
    './preloadResource': { nextMusicPreload: reservation }, './preloadState': { preloadFailureState: failures },
    '@/plugins/player': { isInitialized: () => true, isEmpty: () => native.isEmpty, setPause: async() => { native.calls.push('pause') }, setPlay: async() => { native.calls.push('play') }, setStop: async isFocusKept => { native.calls.push(isFocusKept ? 'stop, focus kept' : 'stop'); await native.stop?.(); native.isEmpty = true; state.isPlay = false }, setResource: (...args) => { native.load?.(); native.isEmpty = false; native.sessionId = args[1].sessionId; resources.push(args) } },
    '@/core/player/playStatus': { setStatusText: value => calls.push(value) },
    '@/store/player/state': state, '@/store/setting/state': settings,
    '@/core/player/playInfo': { getList: () => songs, setPlayListId: id => { state.playInfo.playerListId = id }, setMusicInfo: value => Object.assign(state.musicInfo, value), setPlayMusicInfo: (listId, musicInfo, isTempPlay) => {
      coordinator.cancel('play')
      session++
      state.playMusicInfo = { listId, musicInfo, isTempPlay }
      setProgress(0, 0)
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
      async getLyricInfo({ musicInfo }) {
        lyrics.push(musicInfo.id)
        return { rawlrcInfo: {} }
      },
    },
    '@/utils/message': load('src/utils/message.ts'),
    '@/utils/common': { getRandom: () => 0 },
    './utils': filter, '@/store/dislikeList': { state: dislike },
    'react-native-background-timer': { setTimeout: () => 1, clearTimeout: () => {} },
    '@/utils/tools': { debounceBackgroundTimer: fn => (...args) => { if (loadDelay) setTimeout(() => { fn(...args) }, loadDelay); else fn(...args) } }, '@/config/constant': { LIST_IDS: { TEMP: 'temp' } },
    '@/core/list': {}, '@/core/dislikeList': {}, './party': { partyPlayer },
    '@/utils/musicSdk': { findMusic: async() => [] }, '@/utils': {},
    '@/store/privateFm/action': { ensurePrivateFmNextSongs: async music => { calls.push(`radio:${music.id}`) }, exitPrivateFmMode: () => { privateFm.isPrivateFmActive = false }, PRIVATE_FM_TEMP_LIST_ID: 'fm' },
    '@/store/privateFm/state': privateFm, '@/store/list/state': lists, './helpers': helpers,
  })
  const realScheduler = load('src/core/player/preloadScheduler.ts')
  const init = load('src/core/init/player/preloadNextMusic.ts', {
    '@/core/player/player': player, '@/core/player/party': { partyPlayer }, '@/core/music/playbackSession': { playbackCoordinator: coordinator },
    '@/core/player/preloadState': { preloadFailureState: failures }, '@/core/player/helpers': helpers,
    '@/core/player/preloadResource': { nextMusicPreload: reservation, isPreloadNetworkAvailable: async() => online },
    '@/core/player/preloadScheduler': { createPreloadScheduler: deps => realScheduler.createPreloadScheduler({ ...deps, now: () => now }) },
    '@/core/player/playStatus': { setStatusText: value => calls.push(value) }, '@/store/player/state': state, '@/store/setting/state': settings,
  }).default
  const dispose = init()
  const toMusic = info => 'progress' in info ? info.metadata.musicInfo : info
  /** Listening together through the real src/core/init/player/party.ts. The test plays the sync server (onSend answers) and the song player. */
  const joinParty = (room, { selfClientId = 'me', onSend } = {}) => {
    const party = { room: null, selfClientId, isConnected: true }
    const sent = []
    const reports = []
    const notices = []
    const update = (changes = {}, reason) => {
      Object.assign(party, changes)
      // src/core/party.ts 先发事件，但是事件晚一步才送达
      if (isEventAsync) global.state_event.partyUpdated({ ...party })
      partyPlayer.update({ ...party, reason })
      if (!isEventAsync) global.state_event.partyUpdated({ ...party })
    }
    load('src/core/init/player/party.ts', {
      '@/core/party': { partyConnection: { syncPlayback: async input => { sent.push(input); await onSend?.(input) }, ping: async input => { reports.push(input) } } },
      '@/core/player/helpers': { getTargetMusicInfo: toMusic }, '@/core/player/party': { partyPlayer }, '@/core/player/player': player,
      '@/core/player/playbackRate': { applyPlaybackRate: async rate => { state.playRate = rate } },
      '@/core/player/timeoutExit': { cancelTimeoutExit: () => { calls.push('cancelTimeoutExit'); global.lx.isPlayedStop = false } },
      '@/core/player/progress': { setNowPlayTime: time => { setProgress(time) }, setMaxplayTime: time => { setProgress(state.progress.nowPlayTime, time) } },
      '@/plugins/player': { getPosition: async() => native.position, getDuration: async() => native.duration },
      '@/plugins/player/playList': { getLoadedPlaybackSessionId: () => native.sessionId },
      '@/store/listeningTime/action': { getCurrentListeningSessionId },
      '@/store/party/state': party, '@/store/player/state': state, '@/store/setting/state': settings,
      '@/utils/tools': { toast: text => { notices.push(text) } }, 'react-native-background-timer': { setTimeout, clearTimeout },
    }).default()
    global.app_event.on('pause', () => { state.isPlay = false })
    global.app_event.on('setProgress', time => {
      native.position = time
      native.calls.push(`seek:${Math.round(time)}`)
      setProgress(time)
    })
    void partyPlayer.enter(async() => { update({ room }) })
    return { sent, reports, notices, update,
      /** The song player reports this position. */
      progress: setProgress,
      /** Android silences the song player: for a moment (a phone call), or for good (unplugged headphones, another music app). */
      interrupt(isTemporary = true) {
        global.app_event.pause()
        player.handleInterrupted(isTemporary)
      },
      /** The song player starts to sound at this position. */
      async sound(position) {
        native.position = position
        state.isPlay = true
        global.app_event.play()
        await settle()
        await settle()
      },
    }
  }
  return { player, state, settings: settings.setting, songs, partyPlayer, native, joinParty, failures, resources, reservation, calls, lyrics, getCurrentListeningSessionId, coordinator, privateFm, lists, dispose,
    resolver: value => { resolver = value }, network: value => { online = value }, delayLoad: ms => { loadDelay = ms },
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

/** Media errors through the real src/core/init/player/playerEvent.ts. */
function listenForErrors(f, native = {}, placeholder = null, isActive = true) {
  load('src/core/init/player/playerEvent.ts', {
    '@/core/music/audioArchive': {},
    '@/core/music/playbackSession': { playbackCoordinator: f.coordinator },
    '@/core/player/helpers': helpers, '@/core/player/player': f.player, '@/core/player/party': { partyPlayer: f.partyPlayer }, '@/store/player/state': f.state, '@/store/setting/state': { setting: f.settings },
    '@/store/listeningTime/action': { getCurrentListeningSessionId: f.getCurrentListeningSessionId },
    '@/plugins/player/playList': { getLoadedPlaceholderKey: () => placeholder, getLoadedPlaybackSessionId: f.getCurrentListeningSessionId },
    '@/core/player/playInfo': { setMusicInfo: value => Object.assign(f.state.musicInfo, value) },
    '@/core/player/playStatus': { setStatusText: value => f.calls.push(value) },
    '@/plugins/player': { getPosition: async() => 30, isEmpty: () => false, ...native },
    '@/utils/tools': { isActive: () => isActive }, 'react-native-background-timer': { setTimeout, clearTimeout },
    '@/core/player/progress': { setNowPlayTime: value => { f.state.progress.nowPlayTime = value } }, '@/store/recentPlay/action': {},
  }).default()
}

module.exports = { fixture, listenForErrors, settle, song, item, helpers }
