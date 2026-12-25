import { partyConnection } from '@/core/party'
import { getTargetMusicInfo } from '@/core/player/helpers'
import { partyPlayer } from '@/core/player/party'
import { applyPlaybackRate } from '@/core/player/playbackRate'
import { clearInterruption, getNextPlayMusicInfo, isInterruptedNow, pauseLocally, playLocally, playNext, playPartyMusic } from '@/core/player/player'
import { setMaxplayTime, setNowPlayTime } from '@/core/player/progress'
import { cancelTimeoutExit } from '@/core/player/timeoutExit'
import type { Message } from '@/lang'
import { getDuration, getPosition } from '@/plugins/player'
import { getLoadedPlaybackSessionId } from '@/plugins/player/playList'
import type { PartyNotice } from '@/shared/party/player'
import { getCurrentListeningSessionId } from '@/store/listeningTime/action'
import partyState from '@/store/party/state'
import playerState from '@/store/player/state'
import settingState from '@/store/setting/state'
import { toast } from '@/utils/tools'
import BackgroundTimer from 'react-native-background-timer'

const notices: Record<PartyNotice, keyof Message> = {
  host_only: 'party_notice_host_only',
  song_failed: 'party_notice_song_failed',
  too_many_failed: 'party_notice_too_many_failed',
  sync_failed: 'party_notice_sync_failed',
  away: 'party_notice_away',
  still_in_room: 'party_notice_still_in_room',
  dismissed: 'party_notice_dismissed',
  removed: 'party_notice_removed',
  closed: 'party_notice_closed',
}
/** 说的是刚才的操作，看过就行 */
const BRIEF_NOTICES: PartyNotice[] = ['host_only', 'sync_failed']

/** 播放进度每秒更新一次，最多往后推算这么多秒 */
const MAX_ESTIMATE = 2

export default () => {
  /** 最近一次更新的播放进度，和更新的时间 */
  let seen = { time: 0, at: 0 }
  /** 正在出声，进度随时间走 */
  let isMoving = false
  /** 被系统打断了几次，比如来电话、拔掉耳机 */
  let interruptions = 0
  /** 打断以后还没有再出声 */
  let isInterrupted = false

  const updateSeen = () => {
    const { nowPlayTime } = playerState.progress
    if (nowPlayTime != seen.time) seen = { time: nowPlayTime, at: Date.now() }
  }

  partyPlayer.bind({
    getMusic() {
      const { musicInfo } = playerState.playMusicInfo
      return musicInfo && getTargetMusicInfo(musicInfo)
    },
    getTime() {
      updateSeen()
      if (!isMoving) return seen.time
      return seen.time + Math.min(MAX_ESTIMATE, (Date.now() - seen.at) / 1000) * playerState.playRate
    },
    getDuration: () => playerState.progress.maxPlayTime,
    getRate: () => playerState.playRate,
    isPlaying: () => playerState.isPlay,
    isStopped: () => global.lx.isPlayedStop || isInterruptedNow(),
    clearStop() {
      clearInterruption()
      if (global.lx.isPlayedStop) cancelTimeoutExit()
    },
    load(musicInfo, { time, duration, isPlaying, track }) {
      void playPartyMusic(musicInfo, { track, time, duration, shouldPlay: isPlaying })
    },
    play: playLocally,
    pause() { pauseLocally().catch(() => {}) },
    seek(time) {
      setNowPlayTime(time)
      global.app_event.setProgress(time)
    },
    setRate(rate) { void applyPlaybackRate(rate ?? settingState.setting['player.playbackRate']) },
    playNext(reason) {
      if (reason != 'failed') void playNext(reason == 'ended')
      else if (settingState.setting['player.autoSkipOnError']) void playNext(true, true)
    },
    getNext: async() => getNextPlayMusicInfo(),
    async send(input) { await partyConnection.syncPlayback(input) },
    report(input) { partyConnection.ping(input).catch(() => {}) },
    notify(notice) { toast(global.i18n.t(notices[notice]), BRIEF_NOTICES.includes(notice) ? 'short' : 'long') },
    delay(callback, ms) {
      const timer = BackgroundTimer.setTimeout(callback, ms)
      return () => { BackgroundTimer.clearTimeout(timer) }
    },
  })

  const handlePlay = async() => {
    const sessionId = getCurrentListeningSessionId()
    // 上一首歌迟到的事件
    if (getLoadedPlaybackSessionId() != sessionId) return
    const count = interruptions
    const [time, duration] = await Promise.all([getPosition(), getDuration()])
    // 通话时系统不让出声，刚开始放就又停了
    if (count != interruptions || !playerState.isPlay || getCurrentListeningSessionId() != sessionId) return
    clearInterruption()
    setNowPlayTime(time)
    setMaxplayTime(duration)
    seen = { time, at: Date.now() }
    isMoving = true
    if (isInterrupted) {
      isInterrupted = false
      // 房间里只有自己时，打断会让房间也停下，现在一起接着放。别人按的暂停不能动
      const { room, selfClientId } = partyState
      if (room && (room.playback.playing || room.playback.operator?.clientId == selfClientId)) partyPlayer.onPlay()
      // 打断期间房间换了歌，这时正在加载，刚才出声的是原来那首
      if (getCurrentListeningSessionId() != sessionId) return
    }
    partyPlayer.onPlaying()
  }
  const handleProgress = () => {
    updateSeen()
    if (isMoving) partyPlayer.onProgress()
  }
  const handleStill = () => { isMoving = false }
  const handleInterrupted = () => {
    interruptions++
    isInterrupted = true
    partyPlayer.onPause(false)
  }

  // init/player/player.ts 先收到这个事件，这时 isPlay 已经是真的
  global.app_event.on('play', handlePlay)
  global.app_event.on('pause', handleStill)
  global.app_event.on('stop', handleStill)
  global.app_event.on('error', handleStill)
  global.app_event.on('playerWaiting', handleStill)
  global.app_event.on('musicToggled', handleStill)
  global.app_event.on('playerInterrupted', handleInterrupted)
  global.state_event.on('playProgressChanged', handleProgress)
}
