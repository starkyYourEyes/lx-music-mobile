import { addPlayedList, clearPlayedList } from '@/core/player/playedList'
import { pause, playNext } from '@/core/player/player'
import { setStatusText, setIsPlay } from '@/core/player/playStatus'
// import { resetPlayerMusicInfo } from '@/core/player/playInfo'
import { setStop } from '@/plugins/player'
import { delayUpdateMusicInfo } from '@/plugins/player/playList'
import playerState from '@/store/player/state'
import settingState from '@/store/setting/state'
import { migratePlayerCache } from '@/plugins/player/utils'
import { audioCache } from '@/plugins/player/audioCache'
import { applyAudioCacheSetting } from '@/core/music/audioCacheSetting'
import { getData, saveData } from '@/plugins/storage'
import { storageDataPrefix } from '@/config/constant'
import { log } from '@/utils/log'

const configureCache = async() => {
  // Both native setup and configure can open files/TrackPlayer.
  await migratePlayerCache()
  await applyAudioCacheSetting(settingState.setting)
}

const purgeLegacyKeys = async() => {
  if (await getData<boolean>(storageDataPrefix.audioCacheLegacyPurged)) return
  await audioCache.purgeLegacyKeys()
  await saveData(storageDataPrefix.audioCacheLegacyPurged, true)
}

const initPlayer = async() => {
  const setPlayStatus = () => {
    setIsPlay(true)
  }
  const setPauseStatus = () => {
    setIsPlay(false)
    if (global.lx.isPlayedStop) void pause(false)
  }

  const handleEnded = () => {
    // setTimeout(() => {
    if (global.lx.isPlayedStop) {
      setStatusText(global.i18n.t('player__end'))
      return
    }
    // resetPlayerMusicInfo()
    // global.app_event.stop()
    global.app_event.setProgress(0)
    setStatusText(global.i18n.t('player__end'))
    void playNext(true)
    // })
  }

  const setStopStatus = () => {
    setIsPlay(false)
    setStatusText('')
    void setStop()
  }

  const updatePic = () => {
    if (!settingState.setting['player.isShowNotificationImage']) return
    if (playerState.playMusicInfo.musicInfo && playerState.musicInfo.pic) {
      delayUpdateMusicInfo(playerState.musicInfo, playerState.lastLyric)
    }
  }

  const handleConfigUpdated: typeof global.state_event.configUpdated = (keys, settings) => {
    if (keys.some(key => key == 'player.audioCache.enable' || key == 'player.audioCache.maxSizeMb' || key == 'player.audioCache.onlyMyLists')) {
      void configureCache().catch(err => { log.warn(err) })
    }
    if (keys.includes('player.togglePlayMethod')) {
      const newValue = settings['player.togglePlayMethod']
      if (playerState.playedList.length) clearPlayedList()
      const playMusicInfo = playerState.playMusicInfo
      if (newValue == 'random' && playMusicInfo.musicInfo && !playMusicInfo.isTempPlay) addPlayedList({ ...(playMusicInfo as LX.Player.PlayMusicInfo) })
    }
  }


  global.app_event.on('play', setPlayStatus)
  global.app_event.on('pause', setPauseStatus)
  global.app_event.on('error', setPauseStatus)
  global.app_event.on('stop', setStopStatus)
  global.app_event.on('playerEnded', handleEnded)
  global.app_event.on('picUpdated', updatePic)
  global.state_event.on('configUpdated', handleConfigUpdated)
  try {
    await configureCache()
    await purgeLegacyKeys()
  } catch (err) {
    log.warn('Audio cache initialization failed', err)
  }
}

let initialization: Promise<void> | undefined
export default async() => {
  initialization ??= initPlayer()
  return initialization
}
