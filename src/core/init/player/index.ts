import initPlayer from './player'
import initPlayInfo from './playInfo'
import initPlayStatus from './playStatus'
import { watchPlayingFavorite } from '@/core/player/playingFavorite'
import initPlayerEvent from './playerEvent'
import initWatchList from './watchList'
import initPlayProgress from './playProgress'
import initPreloadNextMusic from './preloadNextMusic'
import initLyric from './lyric'
import initParty from './party'
import playerActions from '@/store/player/action'

export default async(setting: LX.AppSetting) => {
  playerActions.setPlayRate(setting['player.playbackRate'])
  await initPlayer()
  await initLyric(setting)
  await initPlayInfo(setting)
  initPlayStatus()
  watchPlayingFavorite()
  initPlayerEvent()
  initWatchList()
  initPlayProgress()
  initPreloadNextMusic()
  initParty()
}
