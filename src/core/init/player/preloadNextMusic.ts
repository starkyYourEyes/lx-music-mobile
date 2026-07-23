import { getMusicUrl } from '@/core/music'
import { getNextPlayMusicInfo, resetRandomNextMusicInfo } from '@/core/player/player'
import { checkUrl } from '@/utils/request'
import playerState from '@/store/player/state'
import { isCached } from '@/plugins/player/utils'
import { runWithLoadingState } from '@/core/player/helpers'


const preloadMusicInfo = {
  isLoading: false,
  preProgress: 0,
  info: null as LX.Player.PlayMusicInfo | null,
}
const resetPreloadInfo = () => {
  preloadMusicInfo.preProgress = 0
  preloadMusicInfo.info = null
  preloadMusicInfo.isLoading = false
}
const preloadNextMusicUrl = async(curTime: number) => {
  if (curTime - preloadMusicInfo.preProgress < 3) return
  return runWithLoadingState(preloadMusicInfo, async() => {
    console.log('preload next music url')
    const info = await getNextPlayMusicInfo()
    if (!info) return
    preloadMusicInfo.info = info
    const resource = await getMusicUrl({ musicInfo: info.musicInfo }).catch(() => '')
    const url = typeof resource == 'string' ? resource : resource.url
    if (!url) return
    console.log('preload url', url)
    const checkOptions = typeof resource == 'string' ? undefined : { headers: resource.headers }
    const [cached, available] = await Promise.all([
      isCached(url),
      checkUrl(url, checkOptions).then(() => true).catch(() => false),
    ])
    if (cached || available) return
    const refreshedResource = await getMusicUrl({ musicInfo: info.musicInfo, isRefresh: true }).catch(() => '')
    const refreshedUrl = typeof refreshedResource == 'string' ? refreshedResource : refreshedResource.url
    console.log('preload url refresh', refreshedUrl)
  })
}

export default () => {
  const setProgress = (time: number) => {
    if (!playerState.musicInfo.id) return
    preloadMusicInfo.preProgress = time
  }

  const handleSetPlayInfo = () => {
    resetPreloadInfo()
  }

  const handleConfigUpdated: typeof global.state_event.configUpdated = (keys, settings) => {
    if (!keys.includes('player.togglePlayMethod')) return
    if (!preloadMusicInfo.info || preloadMusicInfo.info.isTempPlay) return
    resetRandomNextMusicInfo()
    preloadMusicInfo.info = null
    preloadMusicInfo.preProgress = playerState.progress.nowPlayTime
  }

  const handlePlayProgressChanged: typeof global.state_event.playProgressChanged = (progress) => {
    const duration = progress.maxPlayTime
    if (duration > 10 && duration - progress.nowPlayTime < 10 && !preloadMusicInfo.info) {
      void preloadNextMusicUrl(progress.nowPlayTime)
    }
  }

  global.app_event.on('setProgress', setProgress)
  global.app_event.on('musicToggled', handleSetPlayInfo)
  global.state_event.on('configUpdated', handleConfigUpdated)
  global.state_event.on('playProgressChanged', handlePlayProgressChanged)
}
