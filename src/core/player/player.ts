import { getCurrentListeningSessionId } from '@/store/listeningTime/action'
import { playbackCoordinator } from '@/core/music/playbackSession'
import { audioCacheKeyPrefix, buildPlaceholderUrl, getAudioCacheSongId, isPlaceholderUrl } from '@/core/music/audioCacheKey'
import { audioCachePolicy, shouldWriteAudioCache } from '@/core/music/audioCachePolicy'
import { audioCache, findCachedAudio } from '@/plugins/player/audioCache'
import { nextMusicPreload } from './preloadResource'
import { preloadFailureState } from './preloadState'
import { isInitialized, initial as playerInitial, isEmpty, setPause, setPlay, setResource, setStop } from '@/plugins/player'
import {
  setStatusText,
} from '@/core/player/playStatus'
import playerState from '@/store/player/state'
import settingState from '@/store/setting/state'
import {
  getList,
  setPlayMusicInfo,
  setMusicInfo,
  setPlayListId,
} from '@/core/player/playInfo'
import {
  clearPlayedList,
  addPlayedList,
  removePlayedList,
} from '@/core/player/playedList'
import {
  clearTempPlayeList,
  removeTempPlayList,
} from '@/core/player/tempPlayList'
import { getMusicUrl, getPicPath, getLyricInfo } from '@/core/music'
import { requestMsg } from '@/utils/message'
import { getRandom } from '@/utils/common'
import { filterList, filterMusicList } from './utils'
import { state as dislikeState } from '@/store/dislikeList'
import BackgroundTimer from 'react-native-background-timer'
import { checkIgnoringBatteryOptimization, checkNotificationPermission, debounceBackgroundTimer } from '@/utils/tools'
import { LIST_IDS } from '@/config/constant'
import { addListMusics, removeListMusics } from '@/core/list'
import { addDislikeInfo } from '@/core/dislikeList'
import partyState from '@/store/party/state'
import type { PlayerResource, PlayerResourceInput } from '@/plugins/player/utils'
import { ensurePrivateFmNextSongs, exitPrivateFmMode, PRIVATE_FM_TEMP_LIST_ID } from '@/store/privateFm/action'
import privateFmState from '@/store/privateFm/state'
import listState from '@/store/list/state'
import {
  createGettingUrlId,
  createPlayerMusicIdentity,
  getTargetMusicInfo,
  shouldClearGettingUrlId,
} from './helpers'

interface SetMusicUrlOptions {
  isRefresh?: boolean
  startTime?: number
}

interface PlayMusicOptions extends SetMusicUrlOptions {
  listId?: string | null
  isTempPlay?: boolean
  clearTempList?: boolean
}

const normalizeSetMusicUrlOptions = (options?: boolean | SetMusicUrlOptions): Required<SetMusicUrlOptions> => {
  if (typeof options === 'boolean') {
    return {
      isRefresh: options,
      startTime: playerState.progress.nowPlayTime,
    }
  }
  return {
    isRefresh: options?.isRefresh ?? false,
    startTime: options?.startTime ?? playerState.progress.nowPlayTime,
  }
}

const normalizePlayMusicOptions = (options?: PlayMusicOptions): Required<PlayMusicOptions> => {
  return {
    isRefresh: options?.isRefresh ?? false,
    startTime: options?.startTime ?? 0,
    listId: options?.listId ?? null,
    isTempPlay: options?.isTempPlay ?? true,
    clearTempList: options?.clearTempList ?? true,
  }
}

const createMusicIdentity = (musicInfo: LX.Player.PlayMusic | LX.Music.MusicInfo | null) => {
  return createPlayerMusicIdentity(musicInfo)
}

const isSameMusicIdentity = (
  left: LX.Player.PlayMusic | LX.Music.MusicInfo | LX.Download.ListItem | null | undefined,
  right: LX.Player.PlayMusic | LX.Music.MusicInfo | LX.Download.ListItem | null | undefined,
) => createPlayerMusicIdentity(left ?? null) === createPlayerMusicIdentity(right ?? null)

const getPartyQueueCurrentIndex = () => {
  const room = partyState.room
  if (!room?.playback.queue.length) return -1
  const currentIdentity = createMusicIdentity(playerState.playMusicInfo.musicInfo)
  if (!currentIdentity) return room.playback.currentIndex
  if (createMusicIdentity(room.playback.queue[room.playback.currentIndex]?.musicInfo) == currentIdentity) return room.playback.currentIndex
  const currentIndex = room.playback.queue.findIndex(item => createMusicIdentity(item.musicInfo) === currentIdentity)
  return currentIndex > -1 ? currentIndex : room.playback.currentIndex
}

const getPartyQueuePlayMusicInfo = (offset: number): LX.Player.PlayMusicInfo | null => {
  const room = partyState.room
  if (!room?.playback.queue.length) return null

  const currentIndex = getPartyQueueCurrentIndex()
  let nextIndex = currentIndex
  if (currentIndex < 0) {
    if (offset < 0) return null
    nextIndex = 0
  } else {
    nextIndex += offset
  }
  if (nextIndex < 0 || nextIndex >= room.playback.queue.length) return null

  return {
    listId: null,
    musicInfo: room.playback.queue[nextIndex].musicInfo,
    isTempPlay: true,
  } as unknown as LX.Player.PlayMusicInfo
}

// import { checkMusicFileAvailable } from '@renderer/utils/music'

const createDelayNextTimeout = (delay: number) => {
  let timeout: number | null
  const clearDelayNextTimeout = () => {
    // console.log(this.timeout)
    if (timeout) {
      BackgroundTimer.clearTimeout(timeout)
      timeout = null
    }
  }

  const addDelayNextTimeout = () => {
    clearDelayNextTimeout()
    timeout = BackgroundTimer.setTimeout(() => {
      timeout = null
      if (global.lx.isPlayedStop) return
      console.log('delay next timeout timeout', delay)
      if (settingState.setting['player.autoSkipOnError']) void playNext(true, true)
    }, delay)
  }

  return {
    clearDelayNextTimeout,
    addDelayNextTimeout,
  }
}
const { addDelayNextTimeout, clearDelayNextTimeout } = createDelayNextTimeout(5000)
const { addDelayNextTimeout: addLoadTimeout, clearDelayNextTimeout: clearLoadTimeout } = createDelayNextTimeout(100000)

/**
 * 检查音乐信息是否已更改
 */
const diffCurrentMusicInfo = (curMusicInfo: LX.Music.MusicInfo | LX.Download.ListItem): boolean => {
  // return curMusicInfo !== playerState.playMusicInfo.musicInfo || playerState.isPlay
  return createGettingUrlId(curMusicInfo) != global.lx.gettingUrlId || !isSameMusicIdentity(curMusicInfo, playerState.playMusicInfo.musicInfo) || playerState.isPlay
}

const waitForRetry = async(signal: AbortSignal) => {
  const time = getRandom(2, 6)
  setStatusText(global.i18n.t('player__getting_url_delay_retry', { time }))
  await new Promise<void>(resolve => {
    const finish = () => {
      clearTimeout(timer)
      signal.removeEventListener('abort', finish)
      resolve()
    }
    const timer = setTimeout(finish, time * 1000)
    signal.addEventListener('abort', finish)
    if (signal.aborted) finish()
  })
}

const isResolutionCancelled = (error: unknown) => {
  if (!error || typeof error != 'object') return false
  if ('kind' in error && error.kind == 'cancelled') return true
  return 'message' in error && (error.message == requestMsg.cancelRequest || error.message == 'cancel request')
}

export const resolveMusicResource = async(musicInfo: LX.Player.PlayMusic, isRefresh = false, signal?: AbortSignal, purpose: 'play' | 'recovery' | 'preload' = 'play', {
  failedCacheKey,
  policy = audioCachePolicy,
}: { failedCacheKey?: string, policy?: typeof audioCachePolicy } = {}): Promise<PlayerResourceInput> => {
  const assertCurrent = () => {
    if (signal?.aborted) throw new Error(requestMsg.cancelRequest)
  }
  const resolve = async(cacheWrite?: boolean) => {
    assertCurrent()
    return getMusicUrl({
      musicInfo,
      isRefresh,
      signal,
      purpose,
      cacheWrite,
      onToggleSource() {
        if (purpose != 'preload' && !diffCurrentMusicInfo(musicInfo)) setStatusText(global.i18n.t('toggle_source_try'))
      },
    })
  }
  assertCurrent()
  if (failedCacheKey) {
    try {
      await audioCache.removeKey(failedCacheKey)
    } catch {
      // The failed entry may still contain bad bytes. Stream this retry directly.
      return resolve()
    }
  }
  const song = getTargetMusicInfo(musicInfo)
  if (song.source == 'local' || song.source == 'webdav' || !policy.getAudioCacheEnabled()) return resolve()

  const targetQuality = 'progress' in musicInfo ? musicInfo.metadata.quality : settingState.setting['player.playQuality']
  const fromCache = async(mode: 'target' | 'best'): Promise<PlayerResource | null> => {
    const hit = await findCachedAudio(song, targetQuality, mode).catch(() => null)
    assertCurrent()
    if (!hit) return null
    const prefix = audioCacheKeyPrefix(song.source, getAudioCacheSongId(song), hit.quality)
    return { url: buildPlaceholderUrl(hit.key), quality: hit.quality, sourceId: hit.key.slice(prefix.length), cacheKey: hit.key, cacheWrite: false }
  }
  if (!failedCacheKey) {
    const hit = await fromCache('target')
    if (hit) return hit
  }
  const cacheWrite = await shouldWriteAudioCache(song, policy)
  try {
    return await resolve(cacheWrite)
  } catch (error) {
    assertCurrent()
    if (!failedCacheKey && !isResolutionCancelled(error)) {
      const hit = await fromCache('best')
      if (hit) return hit
    }
    throw error
  }
}

interface MediaRetryOptions {
  purpose?: 'recovery'
  failedCacheKey?: string
}

const getMusicPlayUrl = async(musicInfo: LX.Player.PlayMusic, isRefresh: boolean, signal: AbortSignal, options: MediaRetryOptions = {}, isRetryed = false): Promise<PlayerResourceInput | null> => {
  // this.musicInfo.url = await getMusicPlayUrl(targetSong, type)
  setStatusText(global.i18n.t('player__getting_url'))
  addLoadTimeout()

  // const type = getPlayType(settingState.setting['player.isPlayHighQuality'], musicInfo)
  const resourcePromise = resolveMusicResource(musicInfo, isRefresh, signal, options.purpose, options)

  return resourcePromise.then(url => {
    if (signal.aborted || global.lx.isPlayedStop || diffCurrentMusicInfo(musicInfo)) return null

    return url
  }).catch(async err => {
    // console.log('err', err.message)
    if (signal.aborted || global.lx.isPlayedStop ||
      diffCurrentMusicInfo(musicInfo) ||
      isResolutionCancelled(err)) return null

    if (options.failedCacheKey) throw err
    if (err.message == requestMsg.tooManyRequests) {
      await waitForRetry(signal)
      if (signal.aborted) return null
      return getMusicPlayUrl(musicInfo, isRefresh, signal, options, true)
    }

    if (err.scope == 'source') throw err

    if (!isRetryed) return getMusicPlayUrl(musicInfo, isRefresh, signal, options, true)

    throw err
  })
}

const adoptPreloadedResource = async(musicInfo: LX.Player.PlayMusic, resource: PlayerResourceInput, signal: AbortSignal): Promise<PlayerResourceInput> => {
  const song = getTargetMusicInfo(musicInfo)
  if (song.source == 'local' || song.source == 'webdav') return resource
  const hasKey = typeof resource != 'string' && !!resource.cacheKey
  if (hasKey != audioCachePolicy.getAudioCacheEnabled()) return resolveMusicResource(musicInfo, false, signal)
  if (!hasKey || isPlaceholderUrl(resource.url)) return resource
  return { ...resource, cacheWrite: await shouldWriteAudioCache(song, audioCachePolicy) }
}

let activeUrlRequest: AbortSignal | undefined
export const setMusicUrl = async(musicInfo: LX.Music.MusicInfo | LX.Download.ListItem, options?: boolean | (SetMusicUrlOptions & MediaRetryOptions)) => {
  // addLoadTimeout()
  if (!diffCurrentMusicInfo(musicInfo)) return
  const normalizedOptions = normalizeSetMusicUrlOptions(options)
  global.lx.gettingUrlId = createGettingUrlId(musicInfo)
  const signal = playbackCoordinator.begin('play')
  activeUrlRequest = signal
  if (normalizedOptions.isRefresh) nextMusicPreload.cancel()
  const preloaded = !normalizedOptions.isRefresh && nextMusicPreload.take(musicInfo, signal)
  const resourcePromise = preloaded
    ? preloaded.then(async resource => adoptPreloadedResource(musicInfo, resource, signal))
      .catch(async() => signal.aborted ? null : getMusicPlayUrl(musicInfo, false, signal))
    : getMusicPlayUrl(musicInfo, normalizedOptions.isRefresh, signal, typeof options == 'object' ? options : undefined)
  return resourcePromise.then((url) => {
    if (!url || signal.aborted) return
    const resource = { ...(typeof url == 'string' ? { url } : url), signal, sessionId: getCurrentListeningSessionId() }
    const placeholder = !!resource.cacheKey && isPlaceholderUrl(resource.url)
    if (placeholder) setStatusText(global.i18n.t('player__using_cached_audio'))
    setMusicInfo({ sourceId: resource.sourceId ?? null, fromCache: placeholder, quality: resource.quality ?? null, qualityVerified: placeholder })
    setResource(musicInfo, resource, {
      startTime: normalizedOptions.startTime,
    })
  }).catch((err: any) => {
    if (signal.aborted) return
    console.log(err)
    setStatusText(err.kind == 'unplayable' ? global.i18n.t('player__no_source') : err.message as string)
    global.app_event.error()
    if (settingState.setting['player.autoSkipOnError']) addDelayNextTimeout()
  }).finally(() => {
    if (activeUrlRequest == signal && shouldClearGettingUrlId(musicInfo, playerState.playMusicInfo.musicInfo)) {
      global.lx.gettingUrlId = ''
      clearLoadTimeout()
    }
  })
}

// 恢复上次播放的状态
const handleRestorePlay = async(restorePlayInfo: LX.Player.SavedPlayInfo) => {
  const musicInfo = playerState.playMusicInfo.musicInfo
  if (!musicInfo) return

  setTimeout(() => {
    global.app_event.setProgress(settingState.setting['player.isSavePlayTime'] ? restorePlayInfo.time : 0, restorePlayInfo.maxTime)
  })

  const playMusicInfo = playerState.playMusicInfo

  void getPicPath({ musicInfo, listId: playMusicInfo.listId }).then((url: string) => {
    if (
      !isSameMusicIdentity(musicInfo, playMusicInfo.musicInfo) ||
      playerState.musicInfo.pic == url ||
      playerState.loadErrorPicUrl == url
    ) return
    setMusicInfo({ pic: url })
    global.app_event.picUpdated()
  })

  void getLyricInfo({ musicInfo }).then((lyricInfo) => {
    if (!isSameMusicIdentity(musicInfo, playMusicInfo.musicInfo)) return
    setMusicInfo({
      lrc: lyricInfo.lyric,
      tlrc: lyricInfo.tlyric,
      lxlrc: lyricInfo.lxlyric,
      rlrc: lyricInfo.rlyric,
      rawlrc: lyricInfo.rawlrcInfo.lyric,
    })
    global.app_event.lyricUpdated()
  }).catch((err) => {
    console.log(err)
    if (!isSameMusicIdentity(musicInfo, playMusicInfo.musicInfo)) return
    setStatusText(global.i18n.t('lyric__load_error'))
  })

  if (settingState.setting['player.togglePlayMethod'] == 'random' && !playMusicInfo.isTempPlay) addPlayedList(playMusicInfo as LX.Player.PlayMusicInfo)
}


const loadMusicMeta = (musicInfo: LX.Player.PlayMusic, listId: string | null) => {
  void getPicPath({ musicInfo, listId }).then((url: string) => {
    if (
      !isSameMusicIdentity(musicInfo, playerState.playMusicInfo.musicInfo) ||
      playerState.musicInfo.pic == url ||
      playerState.loadErrorPicUrl == url) return
    setMusicInfo({ pic: url })
    global.app_event.picUpdated()
  })

  void getLyricInfo({ musicInfo }).then((lyricInfo) => {
    if (!isSameMusicIdentity(musicInfo, playerState.playMusicInfo.musicInfo)) return
    setMusicInfo({
      lrc: lyricInfo.lyric,
      tlrc: lyricInfo.tlyric,
      lxlrc: lyricInfo.lxlyric,
      rlrc: lyricInfo.rlyric,
      rawlrc: lyricInfo.rawlrcInfo.lyric,
    })
    global.app_event.lyricUpdated()
  }).catch((err) => {
    console.log(err)
    if (!isSameMusicIdentity(musicInfo, playerState.playMusicInfo.musicInfo)) return
    setStatusText(global.i18n.t('lyric__load_error'))
  })
}

const debouncePlay = debounceBackgroundTimer((signal: AbortSignal, musicInfo: LX.Player.PlayMusic, listId: string | null, options?: boolean | SetMusicUrlOptions) => {
  if (signal.aborted) return
  void setMusicUrl(musicInfo, options)
  loadMusicMeta(musicInfo, listId)
}, 200)

// 处理音乐播放
const handlePlay = async(options?: boolean | SetMusicUrlOptions) => {
  const signal = playbackCoordinator.begin('play')
  if (!isInitialized()) {
    await checkNotificationPermission()
    void checkIgnoringBatteryOptimization()
    await playerInitial({
      volume: settingState.setting['player.volume'],
      playRate: settingState.setting['player.playbackRate'],
      cacheSize: settingState.setting['player.cacheSize'] ? parseInt(settingState.setting['player.cacheSize']) : 0,
      isHandleAudioFocus: settingState.setting['player.isHandleAudioFocus'],
      isEnableAudioOffload: settingState.setting['player.isEnableAudioOffload'],
    })
  }

  if (signal.aborted) return
  global.lx.isPlayedStop &&= false
  resetRandomNextMusicInfo()

  if (global.lx.restorePlayInfo) {
    void handleRestorePlay(global.lx.restorePlayInfo)
    global.lx.restorePlayInfo = null
    return
  }

  const playMusicInfo = playerState.playMusicInfo
  const musicInfo = playMusicInfo.musicInfo

  if (!musicInfo) return
  if (playMusicInfo.listId != LIST_IDS.TEMP || listState.tempListMeta.id != PRIVATE_FM_TEMP_LIST_ID) exitPrivateFmMode()

  await setStop()
  if (signal.aborted) return
  global.app_event.pause()

  clearDelayNextTimeout()
  clearLoadTimeout()


  if (settingState.setting['player.togglePlayMethod'] == 'random' && !playMusicInfo.isTempPlay) addPlayedList(playMusicInfo as LX.Player.PlayMusicInfo)

  debouncePlay(signal, musicInfo, playMusicInfo.listId, options)
}

/**
 * 播放列表内歌曲
 * @param listId 列表id
 * @param id 歌曲id
 */
export const playListById = async(listId: string, id: string) => {
  preloadFailureState.reset()
  const prevListId = playerState.playInfo.playerListId
  setPlayListId(listId)
  const musicInfo = getList(listId).find(m => m.id == id)
  if (!musicInfo) return
  setPlayMusicInfo(listId, musicInfo)
  if (settingState.setting['player.isAutoCleanPlayedList'] || prevListId != listId) clearPlayedList()
  clearTempPlayeList()
  await handlePlay()
}

/**
 * 播放列表内歌曲
 * @param listId 列表id
 * @param index 播放的歌曲位置
 */
export const playList = async(listId: string, index: number) => {
  preloadFailureState.reset()
  const prevListId = playerState.playInfo.playerListId
  setPlayListId(listId)
  setPlayMusicInfo(listId, getList(listId)[index])
  if (settingState.setting['player.isAutoCleanPlayedList'] || prevListId != listId) clearPlayedList()
  clearTempPlayeList()
  await handlePlay()
}

export const playMusicInfo = async(musicInfo: LX.Player.PlayMusic, options?: PlayMusicOptions) => {
  preloadFailureState.reset()
  const normalizedOptions = normalizePlayMusicOptions(options)
  if (normalizedOptions.listId != null || !normalizedOptions.isTempPlay) {
    setPlayListId(normalizedOptions.listId)
  }
  setPlayMusicInfo(normalizedOptions.listId, musicInfo, normalizedOptions.isTempPlay)
  if (normalizedOptions.clearTempList) clearTempPlayeList()
  await handlePlay({
    isRefresh: normalizedOptions.isRefresh,
    startTime: normalizedOptions.startTime,
  })
}

const handleToggleStop = async() => {
  await stop()
  setTimeout(() => {
    setPlayMusicInfo(null, null)
  })
}


const randomNextMusicInfo = {
  info: null as LX.Player.PlayMusicInfo | null,
  resetHistory: false,
  // index: -1,
}
export const peekRandomNextMusicInfo = () => randomNextMusicInfo.info
export const resetRandomNextMusicInfo = () => {
  if (randomNextMusicInfo.info) {
    randomNextMusicInfo.info = null
    randomNextMusicInfo.resetHistory = false
    global.state_event.playQueueUpdated()
    // randomNextMusicInfo.index = -1
  }
}

const getPrivateFmNextPlayMusicInfo = async(): Promise<LX.Player.PlayMusicInfo | null | undefined> => {
  if (!privateFmState.isPrivateFmActive ||
    playerState.playInfo.playerListId != LIST_IDS.TEMP ||
    listState.tempListMeta.id != PRIVATE_FM_TEMP_LIST_ID) return undefined

  const currentMusicInfo = playerState.playMusicInfo.musicInfo
  if (!currentMusicInfo) return null
  await ensurePrivateFmNextSongs(getTargetMusicInfo(currentMusicInfo))
  const currentList = getList(LIST_IDS.TEMP)
  const currentIdentity = createPlayerMusicIdentity(currentMusicInfo)
  const currentIndex = currentList.findIndex(item => createPlayerMusicIdentity(item) == currentIdentity)
  const nextMusicInfo = currentList[currentIndex + 1]
  return nextMusicInfo
    ? { musicInfo: nextMusicInfo, listId: LIST_IDS.TEMP, isTempPlay: false }
    : null
}

export const getNextPlayMusicInfo = async(
  excluded: ReadonlySet<string> = new Set(),
  automatic = true,
): Promise<LX.Player.PlayMusicInfo | null> => {
  const allowed = (info: LX.Player.PlayMusic) => !excluded.has(createPlayerMusicIdentity(info))
  const room = partyState.room
  if (room?.playback.queue.length) {
    const item = room.playback.queue.slice(getPartyQueueCurrentIndex() + 1).find(item => allowed(item.musicInfo))
    return item ? { musicInfo: item.musicInfo, listId: null, isTempPlay: true } : null
  }
  const temporary = playerState.tempPlayList.find(item => allowed(item.musicInfo))
  if (temporary) return temporary
  const current = playerState.playMusicInfo.musicInfo
  if (!current) return null
  const fmNext = await getPrivateFmNextPlayMusicInfo()
  if (current !== playerState.playMusicInfo.musicInfo) return null
  if (fmNext !== undefined) {
    const list = getList(LIST_IDS.TEMP)
    const index = list.findIndex(item => isSameMusicIdentity(item, current))
    const musicInfo = list.slice(index + 1).find(allowed)
    return musicInfo ? { musicInfo, listId: LIST_IDS.TEMP, isTempPlay: false } : null
  }
  const { playInfo, playMusicInfo, playedList } = playerState
  const listId = playInfo.playerListId
  if (!listId) return null
  const list = getList(listId)
  const anchor = playMusicInfo.isTempPlay ? list[playInfo.playerPlayIndex] : current
  const historyIndex = playedList.findIndex(item => isSameMusicIdentity(item.musicInfo, anchor))
  const future = playedList.slice(historyIndex + 1).find(item => allowed(item.musicInfo) &&
    (item.listId != listId || list.some(music => isSameMusicIdentity(music, item.musicInfo))))
  if (future) return future
  let mode = settingState.setting['player.togglePlayMethod']
  if (!automatic && ['list', 'singleLoop', 'none'].includes(mode)) mode = 'listLoop'
  if (mode == 'none') return null
  if (mode == 'singleLoop') return allowed(current) ? { ...playMusicInfo, musicInfo: current } : null
  if (mode == 'random' && randomNextMusicInfo.info && allowed(randomNextMusicInfo.info.musicInfo) &&
      list.some(item => isSameMusicIdentity(item, randomNextMusicInfo.info!.musicInfo))) return randomNextMusicInfo.info

  // Previewing must not clear history or consume temporary queue entries.
  const { filteredList, canPlayList, playerIndex } = filterMusicList({
    listId,
    list,
    playedList,
    playerMusicInfo: list[playInfo.playerPlayIndex],
    isNext: true,
    dislikeInfo: dislikeState.dislikeInfo,
  })
  const candidates = filteredList.length ? filteredList : canPlayList
  if (!candidates.length) return null
  let musicInfo: LX.Player.PlayMusic | undefined
  if (mode == 'random') {
    const available = candidates.filter(allowed)
    musicInfo = available[getRandom(0, available.length)]
  } else {
    const ordered = candidates.slice(playerIndex + 1)
    if (mode == 'listLoop') ordered.push(...candidates.slice(0, playerIndex + 1))
    musicInfo = ordered.find(allowed)
  }
  if (!musicInfo) return null
  const next = { musicInfo, listId, isTempPlay: false }
  if (mode == 'random') {
    randomNextMusicInfo.info = next
    randomNextMusicInfo.resetHistory = !filteredList.length && !!playedList.length
    global.state_event.playQueueUpdated()
  }
  return next
}

const handlePlayNext = async(playMusicInfo: LX.Player.PlayMusicInfo) => {
  setPlayMusicInfo(playMusicInfo.listId, playMusicInfo.musicInfo, playMusicInfo.isTempPlay)
  await handlePlay()
  void ensurePrivateFmNextSongs(getTargetMusicInfo(playMusicInfo.musicInfo)).catch(err => { console.log(err) })
}
export const playQueuedMusicInfo = async(info: LX.Player.PlayMusicInfo) => {
  preloadFailureState.reset()
  await handlePlayNext(info)
}
/**
 * 下一曲
 * @param isAutoToggle 是否自动切换
 * @returns
 */
export const playNext = async(isAutoToggle = false, failed = false): Promise<void> => {
  const enabled = settingState.setting['player.preloadNext'] && settingState.setting['player.autoSkipOnError']
  if (!isAutoToggle && preloadFailureState.stopped) preloadFailureState.reset()
  const current = playerState.playMusicInfo.musicInfo
  if (enabled && failed && current) preloadFailureState.add(current)
  if (enabled && preloadFailureState.stopped) {
    await stop()
    setStatusText(global.i18n.t('player__preload_stopped'))
    return
  }
  const excluded = new Set(enabled ? preloadFailureState.failed : [])
  if (excluded.size && current) excluded.add(createPlayerMusicIdentity(current))
  const listId = playerState.playInfo.playerListId
  const next = await getNextPlayMusicInfo(excluded, isAutoToggle)
  if (current !== playerState.playMusicInfo.musicInfo || listId != playerState.playInfo.playerListId) return
  if (!next) {
    if (excluded.size) {
      await stop()
      setStatusText(global.i18n.t('player__preload_exhausted'))
    } else if (!current || !listId || !getList(listId).length) await handleToggleStop()
    return
  }
  const resetHistory = randomNextMusicInfo.info == next && randomNextMusicInfo.resetHistory
  nextMusicPreload.retain(next.musicInfo)
  if (resetHistory) clearPlayedList()
  const index = playerState.tempPlayList.indexOf(next)
  if (index >= 0) for (let i = 0; i <= index; i++) removeTempPlayList(0)
  else while (playerState.tempPlayList.length && excluded.has(createPlayerMusicIdentity(playerState.tempPlayList[0].musicInfo))) removeTempPlayList(0)
  await handlePlayNext(next)
}

/**
 * 上一曲
 */
export const playPrev = async(isAutoToggle = false): Promise<void> => {
  preloadFailureState.reset()
  const partyQueuePlayMusicInfo = getPartyQueuePlayMusicInfo(-1)
  if (partyQueuePlayMusicInfo) {
    await handlePlayNext(partyQueuePlayMusicInfo)
    return
  }

  const playMusicInfo = playerState.playMusicInfo
  if (playMusicInfo.musicInfo == null) return handleToggleStop()
  const playInfo = playerState.playInfo

  const currentListId = playInfo.playerListId
  if (!currentListId) return handleToggleStop()
  const currentList = getList(currentListId)

  const playedList = playerState.playedList
  if (playedList.length) {
    let currentId: string
    if (playMusicInfo.isTempPlay) {
      const musicInfo = currentList[playInfo.playerPlayIndex]
      if (musicInfo) currentId = musicInfo.id
    } else {
      currentId = playMusicInfo.musicInfo.id
    }
    // 从已播放列表移除播放列表已删除的歌曲
    let index
    for (index = playedList.findIndex(m => m.musicInfo.id === currentId) - 1; index > -1; index--) {
      const playMusicInfo = playedList[index]
      const currentId = playMusicInfo.musicInfo.id
      if (playMusicInfo.listId == currentListId && !currentList.some(m => m.id === currentId)) {
        removePlayedList(index)
        continue
      }
      break
    }

    if (index > -1) {
      await handlePlayNext(playedList[index])
      return
    }
  }

  // const isCheckFile = findNum > 2
  let { filteredList, playerIndex } = await filterList({ // 过滤已播放歌曲
    listId: currentListId,
    list: currentList,
    playedList,
    playerMusicInfo: currentList[playInfo.playerPlayIndex],
    isNext: false,
  })
  if (!filteredList.length) return handleToggleStop()

  // let currentIndex = filteredList.indexOf(currentList[playInfo.playerPlayIndex])
  if (playerIndex == -1 && filteredList.length) playerIndex = 0
  let nextIndex = playerIndex
  if (!playMusicInfo.isTempPlay) {
    let togglePlayMethod = settingState.setting['player.togglePlayMethod']
    if (!isAutoToggle) {
      switch (togglePlayMethod) {
        case 'list':
        case 'singleLoop':
        case 'none':
          togglePlayMethod = 'listLoop'
      }
    }
    switch (togglePlayMethod) {
      case 'random':
        nextIndex = getRandom(0, filteredList.length)
        break
      case 'listLoop':
      case 'list':
        nextIndex = playerIndex === 0 ? filteredList.length - 1 : playerIndex - 1
        break
      case 'singleLoop':
        break
      default:
        nextIndex = -1
        return
    }
    if (nextIndex < 0) return
  }


  await handlePlayNext({
    musicInfo: filteredList[nextIndex],
    listId: currentListId,
    isTempPlay: false,
  })
}

/**
 * 恢复播放
 */
export const play = () => {
  if (playerState.playMusicInfo.musicInfo == null) return
  if (isEmpty()) {
    if (createGettingUrlId(playerState.playMusicInfo.musicInfo) != global.lx.gettingUrlId) void setMusicUrl(playerState.playMusicInfo.musicInfo)
    return
  }
  void setPlay()
}

/**
 * 暂停播放
 */
export const pause = async() => {
  await setPause()
}

/**
 * 停止播放
 */
export const stop = async() => {
  clearDelayNextTimeout()
  clearLoadTimeout()
  nextMusicPreload.cancel()
  playbackCoordinator.cancel('play')
  await setStop()
  global.app_event.stop()
}

/**
 * 播放、暂停播放切换
 */
export const togglePlay = () => {
  global.lx.isPlayedStop &&= false
  if (playerState.isPlay) {
    void pause()
  } else {
    play()
  }
}

/**
 * 收藏当前播放的歌曲
 */
export const collectMusic = () => {
  if (!playerState.playMusicInfo.musicInfo) return
  void addListMusics(LIST_IDS.LOVE, [
    'progress' in playerState.playMusicInfo.musicInfo
      ? playerState.playMusicInfo.musicInfo.metadata.musicInfo
      : playerState.playMusicInfo.musicInfo,
  ], settingState.setting['list.addMusicLocationType'])
}

/**
 * 取消收藏当前播放的歌曲
 */
export const uncollectMusic = () => {
  if (!playerState.playMusicInfo.musicInfo) return
  void removeListMusics(LIST_IDS.LOVE, [
    'progress' in playerState.playMusicInfo.musicInfo
      ? playerState.playMusicInfo.musicInfo.metadata.musicInfo.id
      : playerState.playMusicInfo.musicInfo.id,
  ])
}

/**
 * 不喜欢当前播放的歌曲
 */
export const dislikeMusic = async() => {
  if (!playerState.playMusicInfo.musicInfo) return
  const minfo = 'progress' in playerState.playMusicInfo.musicInfo ? playerState.playMusicInfo.musicInfo.metadata.musicInfo : playerState.playMusicInfo.musicInfo
  await addDislikeInfo([{ name: minfo.name, singer: minfo.singer }])
  await playNext(true)
}

