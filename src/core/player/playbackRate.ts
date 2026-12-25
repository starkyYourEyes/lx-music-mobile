import { updateSetting } from '@/core/common'
import { setPlaybackRate as setLyricRate } from '@/core/lyric'
import { setPlaybackRate as setPlayerRate, updateMetaData } from '@/plugins/player'
import playerActions from '@/store/player/action'
import playerState from '@/store/player/state'
import { partyPlayer } from './party'

/** 只换播放器、歌词和通知栏的倍速，不改设置 */
export const applyPlaybackRate = async(rate: number) => {
  playerActions.setPlayRate(rate)
  void setLyricRate(rate).catch(() => {})
  try {
    await setPlayerRate(rate)
    await updateMetaData(playerState.musicInfo, playerState.isPlay, playerState.lastLyric, true)
  } catch {
    // 播放器还没有初始化，初始化时会用 playRate
  }
}

/** 用户选好了倍速。一起听时改的是房间的倍速，自己的设置不变 */
export const changePlaybackRate = (rate: number) => {
  void applyPlaybackRate(rate)
  if (!partyPlayer.onRate(rate)) updateSetting({ 'player.playbackRate': rate })
}
