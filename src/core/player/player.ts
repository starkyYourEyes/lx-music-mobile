import { getCurrentListeningSessionId } from '@/store/listeningTime/action'
import { playbackCoordinator } from '@/core/music/playbackSession'
import { audioCacheKeyPrefix, buildPlaceholderUrl, getAudioCacheSongId, isPlaceholderUrl } from '@/core/music/audioCacheKey'
import { audioCachePolicy, shouldWriteAudioCache } from '@/core/music/audioCachePolicy'
import { audioCache, findCachedAudio } from '@/plugins/player/audioCache'
import { partyPlayer } from './party'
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
import { setProgress } from '@/core/player/progress'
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
import type { PlayerResource, PlayerResourceInput } from '@/plugins/player/utils'
import { ensurePrivateFmNextSongs, exitPrivateFmMode, PRIVATE_FM_TEMP_LIST_ID } from '@/store/privateFm/action'
import privateFmState from '@/store/privateFm/state'
import listState from '@/store/list/state'
import {
  createGettingUrlId,
  createPlayerMusicIdentity,
  getTargetMusicInfo,
} from './helpers'

interface SetMusicUrlOptions {
  isRefresh?: boolean
}

interface PlayOptions extends SetMusicUrlOptions {
  /** 不是跟着一起听的房间换歌时，说明这首歌是怎么换上的 */
  reason?: 'select' | 'next' | 'previous' | 'auto'
  shouldPlay?: boolean
}

interface PlayMusicOptions extends SetMusicUrlOptions {
  listId?: string | null
  isTempPlay?: boolean
  clearTempList?: boolean
}

const normalizePlayMusicOptions = (options?: PlayMusicOptions): Required<PlayMusicOptions> => {
  return {
    isRefresh: options?.isRefresh ?? false,
    listId: options?.listId ?? null,
    isTempPlay: options?.isTempPlay ?? true,
    clearTempList: options?.clearTempList ?? true,
  }
}

const isSameMusicIdentity = (
  left: LX.Player.PlayMusic | LX.Music.MusicInfo | LX.Download.ListItem | null | undefined,
  right: LX.Player.PlayMusic | LX.Music.MusicInfo | LX.Download.ListItem | null | undefined,
) => createPlayerMusicIdentity(left ?? null) === createPlayerMusicIdentity(right ?? null)

/** 加载好以后要不要出声。加载期间可能又按了暂停 */
let isPlayWanted = true
/** 被来电话之类暂时打断，还没有结束。本来就没有要听的不算 */
let isInterrupted = false
/** 打断还没有结束，这时去放会被系统拒绝，结束时也就不会再通知我们 */
export const isInterruptedNow = () => isInterrupted
/** 又出声了，或者用户要听，不等打断结束就去试 */
export const clearInterruption = () => { isInterrupted = false }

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
  const isRefresh = typeof options == 'object' ? !!options.isRefresh : !!options
  global.lx.gettingUrlId = createGettingUrlId(musicInfo)
  const signal = playbackCoordinator.begin('play')
  activeUrlRequest = signal
  if (isRefresh) nextMusicPreload.cancel()
  const preloaded = !isRefresh && nextMusicPreload.take(musicInfo, signal)
  const resourcePromise = preloaded
    ? preloaded.then(async resource => adoptPreloadedResource(musicInfo, resource, signal))
      .catch(async() => signal.aborted ? null : getMusicPlayUrl(musicInfo, false, signal))
    : getMusicPlayUrl(musicInfo, isRefresh, signal, typeof options == 'object' ? options : undefined)
  return resourcePromise.then((url) => {
    if (!url || signal.aborted) return
    const resource = { ...(typeof url == 'string' ? { url } : url), signal, sessionId: getCurrentListeningSessionId(), shouldPlay: () => isPlayWanted }
    const placeholder = !!resource.cacheKey && isPlaceholderUrl(resource.url)
    if (placeholder) setStatusText(global.i18n.t('player__using_cached_audio'))
    else if (!isPlayWanted) setStatusText('')
    setMusicInfo({ sourceId: resource.sourceId ?? null, fromCache: placeholder, quality: resource.quality ?? null, qualityVerified: placeholder })
    // 加载期间可能拖动过进度
    setResource(musicInfo, resource, { startTime: playerState.progress.nowPlayTime })
  }).catch((err: any) => {
    if (signal.aborted) return
    console.log(err)
    setStatusText(err.kind == 'unplayable' ? global.i18n.t('player__no_source') : err.message as string)
    global.app_event.error()
    partyPlayer.onFailed()
    if (settingState.setting['player.autoSkipOnError']) addDelayNextTimeout()
  }).finally(() => {
    if (activeUrlRequest == signal) {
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

/** 正在放的只是插播，比如一起听队列里的歌，房间放完它还要接着放本机的播放列表 */
const isPartyInsert = () => playerState.playMusicInfo.isTempPlay && !!partyPlayer.getUpcoming()?.isListOwner

/** 已经换了歌，马上就要开始加载 */
let scheduledLoad: AbortSignal | null = null
const debouncePlay = debounceBackgroundTimer((signal: AbortSignal, musicInfo: LX.Player.PlayMusic, listId: string | null, options?: boolean | SetMusicUrlOptions) => {
  scheduledLoad = null
  if (signal.aborted) return
  void setMusicUrl(musicInfo, options)
  loadMusicMeta(musicInfo, listId)
}, 200)

// 处理音乐播放
const handlePlay = async({ reason, shouldPlay = true, ...options }: PlayOptions = {}) => {
  isPlayWanted = shouldPlay
  if (shouldPlay) clearInterruption()
  if (reason && !global.lx.restorePlayInfo) partyPlayer.onSelect(reason)
  const signal = playbackCoordinator.begin('play')
  if (!isInitialized()) {
    await checkNotificationPermission()
    void checkIgnoringBatteryOptimization()
    await playerInitial({
      volume: settingState.setting['player.volume'],
      playRate: playerState.playRate,
      cacheSize: settingState.setting['player.cacheSize'] ? parseInt(settingState.setting['player.cacheSize']) : 0,
      isHandleAudioFocus: settingState.setting['player.isHandleAudioFocus'],
      isEnableAudioOffload: settingState.setting['player.isEnableAudioOffload'],
    })
  }

  if (signal.aborted) return
  // 跟着一起听的房间换歌，本机不出声的话，定时关闭到点了还是要退出
  if (shouldPlay) global.lx.isPlayedStop &&= false
  resetRandomNextMusicInfo()

  if (global.lx.restorePlayInfo) {
    void handleRestorePlay(global.lx.restorePlayInfo)
    global.lx.restorePlayInfo = null
    return
  }

  const playMusicInfo = playerState.playMusicInfo
  const musicInfo = playMusicInfo.musicInfo

  if (!musicInfo) return
  if (!isPartyInsert() && (playMusicInfo.listId != LIST_IDS.TEMP || listState.tempListMeta.id != PRIVATE_FM_TEMP_LIST_ID)) exitPrivateFmMode()
  // 要在等待之前：等待的时候就可能要选下一首，那时得知道这首已经放过
  if (settingState.setting['player.togglePlayMethod'] == 'random' && !playMusicInfo.isTempPlay) addPlayedList(playMusicInfo as LX.Player.PlayMusicInfo)

  await setStop(isInterrupted)
  if (signal.aborted) return
  global.app_event.pause()

  clearDelayNextTimeout()
  clearLoadTimeout()

  scheduledLoad = signal
  debouncePlay(signal, musicInfo, playMusicInfo.listId, options)
}

/**
 * 播放列表内歌曲
 * @param listId 列表id
 * @param id 歌曲id
 */
export const playListById = async(listId: string, id: string) => {
  if (partyPlayer.handleSelect()) return
  preloadFailureState.reset()
  const prevListId = playerState.playInfo.playerListId
  setPlayListId(listId)
  const musicInfo = getList(listId).find(m => m.id == id)
  if (!musicInfo) return
  setPlayMusicInfo(listId, musicInfo)
  if (settingState.setting['player.isAutoCleanPlayedList'] || prevListId != listId) clearPlayedList()
  clearTempPlayeList()
  await handlePlay({ reason: 'select' })
}

/**
 * 播放列表内歌曲
 * @param listId 列表id
 * @param index 播放的歌曲位置
 */
export const playList = async(listId: string, index: number) => {
  if (partyPlayer.handleSelect()) return
  preloadFailureState.reset()
  const prevListId = playerState.playInfo.playerListId
  setPlayListId(listId)
  setPlayMusicInfo(listId, getList(listId)[index])
  if (settingState.setting['player.isAutoCleanPlayedList'] || prevListId != listId) clearPlayedList()
  clearTempPlayeList()
  await handlePlay({ reason: 'select' })
}

export const playMusicInfo = async(musicInfo: LX.Player.PlayMusic, options?: PlayMusicOptions) => {
  if (partyPlayer.handleSelect()) return
  preloadFailureState.reset()
  const normalizedOptions = normalizePlayMusicOptions(options)
  if (normalizedOptions.listId != null || !normalizedOptions.isTempPlay) {
    setPlayListId(normalizedOptions.listId)
  }
  setPlayMusicInfo(normalizedOptions.listId, musicInfo, normalizedOptions.isTempPlay)
  if (normalizedOptions.clearTempList) clearTempPlayeList()
  await handlePlay({
    reason: 'select',
    isRefresh: normalizedOptions.isRefresh,
  })
}

const handleToggleStop = async(isUser = false) => {
  if (partyPlayer.handleNoNext(isUser)) return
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

/** 本机的播放列表放到了哪一首。插播的歌不算，看列表原来的位置 */
const getListMusic = () => {
  const { playInfo, playMusicInfo } = playerState
  return playMusicInfo.isTempPlay ? getList(playInfo.playerListId)[playInfo.playerPlayIndex] : playMusicInfo.musicInfo
}

const getPrivateFmNextPlayMusicInfo = async(): Promise<LX.Player.PlayMusicInfo | null | undefined> => {
  if (!privateFmState.isPrivateFmActive ||
    playerState.playInfo.playerListId != LIST_IDS.TEMP ||
    listState.tempListMeta.id != PRIVATE_FM_TEMP_LIST_ID) return undefined

  const currentMusicInfo = getListMusic()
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
  const partyNext = partyPlayer.getNext()
  if (partyNext !== undefined) return partyNext && allowed(partyNext.musicInfo) ? partyNext : null
  const temporary = playerState.tempPlayList.find(item => allowed(item.musicInfo))
  if (temporary) return temporary
  const current = playerState.playMusicInfo.musicInfo
  if (!current) return null
  const fmNext = await getPrivateFmNextPlayMusicInfo()
  if (current !== playerState.playMusicInfo.musicInfo) return null
  const anchor = getListMusic()
  if (fmNext !== undefined) {
    const list = getList(LIST_IDS.TEMP)
    const index = list.findIndex(item => isSameMusicIdentity(item, anchor))
    const musicInfo = list.slice(index + 1).find(allowed)
    return musicInfo ? { musicInfo, listId: LIST_IDS.TEMP, isTempPlay: false } : null
  }
  const { playInfo, playMusicInfo, playedList } = playerState
  const listId = playInfo.playerListId
  if (!listId) return null
  const list = getList(listId)
  const historyIndex = playedList.findIndex(item => isSameMusicIdentity(item.musicInfo, anchor))
  const future = playedList.slice(historyIndex + 1).find(item => allowed(item.musicInfo) &&
    (item.listId != listId || list.some(music => isSameMusicIdentity(music, item.musicInfo))))
  if (future) return future
  let mode = settingState.setting['player.togglePlayMethod']
  if (!automatic && ['list', 'singleLoop', 'none'].includes(mode)) mode = 'listLoop'
  if (mode == 'none') return null
  if (mode == 'singleLoop') {
    if (anchor && isPartyInsert()) return allowed(anchor) ? { musicInfo: anchor, listId, isTempPlay: false } : null
    return allowed(current) ? { ...playMusicInfo, musicInfo: current } : null
  }
  if (mode == 'random' && randomNextMusicInfo.info && allowed(randomNextMusicInfo.info.musicInfo) &&
      list.some(item => isSameMusicIdentity(item, randomNextMusicInfo.info!.musicInfo))) return randomNextMusicInfo.info

  // Previewing must not clear history or consume temporary queue entries.
  const { filteredList, canPlayList, playerIndex } = filterMusicList({
    listId,
    list,
    playedList,
    // 改过列表以后，playerPlayIndex 要过一会儿才更新
    playerMusicInfo: list.find(item => isSameMusicIdentity(item, anchor)) ?? list[playInfo.playerPlayIndex],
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

const handlePlayNext = async(playMusicInfo: LX.Player.PlayMusicInfo, reason: PlayOptions['reason']) => {
  setPlayMusicInfo(playMusicInfo.listId, playMusicInfo.musicInfo, playMusicInfo.isTempPlay)
  await handlePlay({ reason })
  void ensurePrivateFmNextSongs(getTargetMusicInfo(playMusicInfo.musicInfo)).catch(err => { console.log(err) })
}
export const playQueuedMusicInfo = async(info: LX.Player.PlayMusicInfo) => {
  if (partyPlayer.handleSelect()) return
  preloadFailureState.reset()
  await handlePlayNext(info, 'select')
}

/** 选好的下一首要放了，把它和排在它前面的从“稍后播放”里去掉。随机播放选到新的一轮时，清空已播放列表 */
const takeFromQueue = (next: LX.Player.PlayMusicInfo) => {
  if (randomNextMusicInfo.info == next && randomNextMusicInfo.resetHistory) clearPlayedList()
  const index = playerState.tempPlayList.indexOf(next)
  for (let i = 0; i <= index; i++) removeTempPlayList(0)
}

/** 换成一起听房间的歌。track 是它在本机播放列表里的位置，没有就临时插播，播放列表保持原样 */
export const playPartyMusic = async(musicInfo: LX.Music.MusicInfo, { track, time, duration, shouldPlay }: {
  track: LX.Player.PlayMusicInfo | null
  time: number
  duration: number
  shouldPlay: boolean
}) => {
  preloadFailureState.reset()
  global.lx.restorePlayInfo = null
  if (track) takeFromQueue(track)
  setPlayMusicInfo(track?.listId ?? null, track?.musicInfo ?? musicInfo, track?.isTempPlay ?? true)
  setProgress(time, duration)
  await handlePlay({ shouldPlay })
}

/** 按本机的播放列表换到下一首。automatic 决定怎么选，reason 是换歌的原因 */
const advance = async(automatic: boolean, failed = false, reason: PlayOptions['reason'] = automatic ? 'auto' : 'next') => {
  const isUser = reason != 'auto'
  const enabled = settingState.setting['player.preloadNext'] && settingState.setting['player.autoSkipOnError']
  if (!automatic && preloadFailureState.stopped) preloadFailureState.reset()
  const current = playerState.playMusicInfo.musicInfo
  if (enabled && failed && current) preloadFailureState.add(current)
  if (enabled && preloadFailureState.stopped) {
    if (!partyPlayer.handleNoNext(isUser)) await stop()
    setStatusText(global.i18n.t('player__preload_stopped'))
    return
  }
  const excluded = new Set(enabled ? preloadFailureState.failed : [])
  if (excluded.size && current) excluded.add(createPlayerMusicIdentity(current))
  const listId = playerState.playInfo.playerListId
  const next = await getNextPlayMusicInfo(excluded, automatic)
  if (current !== playerState.playMusicInfo.musicInfo || listId != playerState.playInfo.playerListId) return
  if (!next) {
    const isHandled = partyPlayer.handleNoNext(isUser)
    if (excluded.size) {
      if (!isHandled) await stop()
      setStatusText(global.i18n.t('player__preload_exhausted'))
    } else if (!isHandled && (!current || !listId || !getList(listId).length)) await handleToggleStop()
    return
  }
  nextMusicPreload.retain(next.musicInfo)
  if (!playerState.tempPlayList.includes(next)) {
    while (playerState.tempPlayList.length && excluded.has(createPlayerMusicIdentity(playerState.tempPlayList[0].musicInfo))) removeTempPlayList(0)
  }
  takeFromQueue(next)
  await handlePlayNext(next, reason)
}

/**
 * 下一曲
 * @param isAutoToggle 是否自动切换
 * @param failed 是否因为当前这首放不出来
 */
export const playNext = async(isAutoToggle = false, failed = false): Promise<void> => {
  if (partyPlayer.handleNext(failed ? 'failed' : isAutoToggle ? 'ended' : 'user')) return
  await advance(isAutoToggle, failed)
}

/** 正在放的歌从播放列表里移除了，或者刚被标为不喜欢，换到下一曲 */
export const skipCurrentMusic = async(reason: 'removed' | 'disliked'): Promise<void> => {
  const isDisliked = reason == 'disliked'
  if (partyPlayer.handleNext(isDisliked ? 'user' : 'removed')) {
    // 房间还在放它，和本机的列表已经没有关系了
    if (!isDisliked) playerState.playMusicInfo.isTempPlay = true
    return
  }
  await advance(true, false, isDisliked ? 'next' : 'auto')
}

/**
 * 上一曲
 */
export const playPrev = async(isAutoToggle = false): Promise<void> => {
  preloadFailureState.reset()
  if (partyPlayer.handlePrevious()) return

  const playMusicInfo = playerState.playMusicInfo
  if (playMusicInfo.musicInfo == null) return handleToggleStop(true)
  const playInfo = playerState.playInfo

  const currentListId = playInfo.playerListId
  if (!currentListId) return handleToggleStop(true)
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
      await handlePlayNext(playedList[index], 'previous')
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
  if (!filteredList.length) return handleToggleStop(true)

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
  }, 'previous')
}

/** 只动本机的播放器，不影响一起听的房间 */
export const playLocally = () => {
  isPlayWanted = true
  const { musicInfo } = playerState.playMusicInfo
  if (musicInfo == null) return
  if (isEmpty()) {
    // 自己去加载的话，歌词和封面就不会加载了
    if (scheduledLoad && !scheduledLoad.aborted) return
    if (createGettingUrlId(musicInfo) == global.lx.gettingUrlId) return
    // 和换歌时一样先停下。放完以后声音被别的应用拿走过的话，不停就去加载，系统会再说一次，加载好就不出声了
    const signal = playbackCoordinator.begin('play')
    void setStop().catch(() => {}).then(() => { if (!signal.aborted) void setMusicUrl(musicInfo) })
    return
  }
  void setPlay()
}

/** 只动本机的播放器，不影响一起听的房间 */
export const pauseLocally = async() => {
  isPlayWanted = false
  await setPause()
}

/** 被系统打断了。isTemporary 是来电话之类，结束以后播放器自己会恢复；拔掉耳机、别的应用开始放歌就不会 */
export const handleInterrupted = (isTemporary: boolean) => {
  // 一起听的房间停着时也算，打断期间别人可能接着放
  isInterrupted = isTemporary && (isPlayWanted || partyPlayer.willFollow())
  // 正在加载的歌，加载好以后也不出声
  if (!isTemporary) isPlayWanted = false
  global.app_event.playerInterrupted()
}

/** 暂时的打断结束了。播放器自己会恢复，但是本来就没有声音、或者这期间换过歌的话不会，这时要重新跟上一起听的房间 */
export const handleInterruptionEnd = () => {
  const isSilent = isInterrupted && (!isPlayWanted || isEmpty())
  isInterrupted = false
  if (isSilent && partyPlayer.getUpcoming()) void partyPlayer.resume()
}

/**
 * 恢复播放
 */
export const play = () => {
  clearInterruption()
  if (!partyPlayer.onPlay()) playLocally()
}

/**
 * 暂停播放
 * @param isUser 是不是用户按的。一起听时，不是用户按的只停本机
 */
export const pause = async(isUser = true) => {
  isInterrupted = false
  partyPlayer.onPause(isUser)
  await pauseLocally()
}

/**
 * 用户拖动了进度
 */
export const seek = (time: number) => {
  global.app_event.setProgress(time)
  partyPlayer.onSeek(time)
}

/**
 * 停止播放
 */
export const stop = async() => {
  isPlayWanted = false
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
  await skipCurrentMusic('disliked')
}

