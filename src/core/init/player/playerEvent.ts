import settingState from '@/store/setting/state'
import { acceptCurrentListeningSession, getCurrentListeningSessionId } from '@/store/listeningTime/action'
import { archiveIfComplete } from '@/core/music/audioArchive'
import { getLoadedPlaceholderKey, getLoadedPlaybackSessionId } from '@/plugins/player/playList'
import { setMusicInfo } from '@/core/player/playInfo'
import { playbackCoordinator } from '@/core/music/playbackSession'
import { createGettingUrlId } from '@/core/player/helpers'
import { partyPlayer } from '@/core/player/party'
import { playNext, setMusicUrl } from '@/core/player/player'
import { setStatusText } from '@/core/player/playStatus'
import { getPosition, isEmpty, setStop } from '@/plugins/player'
import { isActive } from '@/utils/tools'
import BackgroundTimer from 'react-native-background-timer'
import playerState from '@/store/player/state'
import { setNowPlayTime } from '@/core/player/progress'
import { addRecentPlayMusic } from '@/store/recentPlay/action'


export default () => {
  let retryNum = 0
  let failedPlaceholderKey: string | null = null
  let prevTimeoutId: string | null = null
  let recentMusicIdentity = ''

  let loadingTimeout: number | null = null
  let delayNextTimeout: number | null = null
  const startLoadingTimeout = () => {
    // console.log('start load timeout')
    clearLoadingTimeout()
    loadingTimeout = BackgroundTimer.setTimeout(() => {
      // if (global.lx.isPlayedStop) {
      //   prevTimeoutId = null
      //   setStatusText('')
      //   return
      // }

      // 如果加载超时，则尝试刷新URL
      if (prevTimeoutId == playerState.musicInfo.id) {
        prevTimeoutId = null
        partyPlayer.onFailed()
        if (settingState.setting['player.autoSkipOnError']) void playNext(true, true)
      } else {
        prevTimeoutId = playerState.musicInfo.id
        if (playerState.playMusicInfo.musicInfo) void setMusicUrl(playerState.playMusicInfo.musicInfo, true)
      }
    }, 25000)
  }
  const clearLoadingTimeout = () => {
    if (!loadingTimeout) return
    // console.log('clear load timeout')
    BackgroundTimer.clearTimeout(loadingTimeout)
    loadingTimeout = null
  }

  const clearDelayNextTimeout = () => {
    // console.log(this.delayNextTimeout)
    if (!delayNextTimeout) return
    BackgroundTimer.clearTimeout(delayNextTimeout)
    delayNextTimeout = null
  }
  const addDelayNextTimeout = () => {
    clearDelayNextTimeout()
    delayNextTimeout = BackgroundTimer.setTimeout(() => {
      if (global.lx.isPlayedStop) {
        setStatusText('')
        return
      }
      if (settingState.setting['player.autoSkipOnError']) void playNext(true, true)
    }, 5000)
  }

  const handleLoadstart = () => {
    console.log('handleLoadstart', playerState.isPlay)
    if (global.lx.isPlayedStop || !playerState.isPlay) return
    startLoadingTimeout()
    setStatusText(global.i18n.t('player__loading'))
  }

  // const handleLoadeddata = () => {
  //   setStatusText(global.i18n.t('player__loading'))
  // }

  // const handleCanplay = () => {
  //   setStatusText('')
  // }

  const handlePlaying = () => {
    if (getLoadedPlaybackSessionId() != getCurrentListeningSessionId()) return
    clearDelayNextTimeout()
    acceptCurrentListeningSession(getLoadedPlaybackSessionId())
    setMusicInfo({ qualityVerified: true })
    setStatusText(getLoadedPlaceholderKey() ? global.i18n.t('player__using_cached_audio') : '')
    clearLoadingTimeout()
    const musicInfo = playerState.playMusicInfo.musicInfo
    if (!musicInfo) return
    const sourceMusicInfo = 'progress' in musicInfo ? musicInfo.metadata.musicInfo : musicInfo
    const identity = `${sourceMusicInfo.source}:${sourceMusicInfo.id}`
    if (identity == recentMusicIdentity) return
    recentMusicIdentity = identity
    addRecentPlayMusic(sourceMusicInfo)
  }

  const handleEmpied = () => {
    // A late empty-queue event can belong to the stop after a media error.
    clearLoadingTimeout()
  }

  const handleWating = () => {
    setStatusText(global.i18n.t('player__buffering'))
  }

  const handleError = () => {
    setMusicInfo({ quality: null, qualityVerified: false })
    if (!playerState.musicInfo.id) return
    clearLoadingTimeout()
    if (global.lx.isPlayedStop) return
    const key = getLoadedPlaceholderKey()
    if (key && playerState.playMusicInfo.musicInfo) {
      if (getLoadedPlaybackSessionId() != getCurrentListeningSessionId() || key == failedPlaceholderKey) return
      failedPlaceholderKey = key
      retryNum = 2
      prevTimeoutId = playerState.musicInfo.id
      void setMusicUrl(playerState.playMusicInfo.musicInfo, { isRefresh: true, purpose: 'recovery', failedCacheKey: key })
      return
    }
    const { musicInfo } = playerState.playMusicInfo
    // 正在重新获取地址，等它回来。一起听时房间有变化就会试着接着放，坏掉的地址会再报一次错
    if (musicInfo && createGettingUrlId(musicInfo) == global.lx.gettingUrlId) return
    if (musicInfo && retryNum < 2) { // 若音频URL无效则尝试刷新2次URL
      const signal = playbackCoordinator.begin('play')
      void getPosition().catch(() => 0).then(position => {
        if (signal.aborted || playerState.playMusicInfo.musicInfo !== musicInfo) return
        if (position) setNowPlayTime(position)
        retryNum++
        void setMusicUrl(musicInfo, { isRefresh: true, purpose: 'recovery' })
        setStatusText(global.i18n.t('player__refresh_url'))
      })
      return
    }
    if (!isEmpty()) void setStop()
    partyPlayer.onFailed()
    setStatusText(global.i18n.t(partyPlayer.isWaitingForOthers() ? 'party_notice_song_failed' : 'player__error'))

    if (!settingState.setting['player.autoSkipOnError']) return
    if (isActive()) addDelayNextTimeout()
    else {
      console.warn('error skip to next')
      void playNext(true, true)
    }
  }

  const handleSetPlayInfo = () => {
    retryNum = 0
    failedPlaceholderKey = null
    prevTimeoutId = null
    recentMusicIdentity = ''
    clearDelayNextTimeout()
    clearLoadingTimeout()
  }

  // const handlePlayedStop = () => {
  //   clearDelayNextTimeout()
  //   clearLoadingTimeout()
  // }


  // App events run on the next turn, after the native queue may already have changed.
  const archiveLoadedMusic: typeof global.app_event.musicToggled = (departing) => {
    if (departing) void archiveIfComplete(departing).catch(err => { console.warn('Audio cache archive failed', err) })
  }

  global.app_event.on('playerLoadstart', handleLoadstart)
  // global.app_event.on('playerLoadeddata', handleLoadeddata)
  // global.app_event.on('playerCanplay', handleCanplay)
  global.app_event.on('playerPlaying', handlePlaying)
  global.app_event.on('playerWaiting', handleWating)
  global.app_event.on('playerEmptied', handleEmpied)
  global.app_event.on('playerError', handleError)
  global.app_event.on('pause', clearLoadingTimeout)
  global.app_event.on('musicToggled', archiveLoadedMusic)
  global.app_event.on('playerEnded', archiveLoadedMusic)
  global.app_event.on('musicToggled', handleSetPlayInfo)
  global.app_event.on('stop', handleSetPlayInfo)
}
