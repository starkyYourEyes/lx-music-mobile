import { getNextPlayMusicInfo, resetRandomNextMusicInfo, resolveMusicResource } from '@/core/player/player'
import { partyPlayer } from '@/core/player/party'
import { playbackCoordinator } from '@/core/music/playbackSession'
import { preloadFailureState } from '@/core/player/preloadState'
import { createPlayerMusicIdentity, getTargetMusicInfo } from '@/core/player/helpers'
import { nextMusicPreload, isPreloadNetworkAvailable } from '@/core/player/preloadResource'
import { createPreloadScheduler } from '@/core/player/preloadScheduler'
import { setStatusText } from '@/core/player/playStatus'
import playerState from '@/store/player/state'
import settingState from '@/store/setting/state'

export default () => {
  const scheduler = createPreloadScheduler({
    now: () => performance.now(),
    enabled: () => settingState.setting['player.preloadNext'],
    stopped: () => preloadFailureState.stopped,
    online: isPreloadNetworkAvailable,
    select: async() => {
      const excluded = new Set(settingState.setting['player.autoSkipOnError'] ? preloadFailureState.failed : [])
      if (excluded.size && playerState.playMusicInfo.musicInfo) excluded.add(createPlayerMusicIdentity(playerState.playMusicInfo.musicInfo))
      const next = await getNextPlayMusicInfo(excluded)
      partyPlayer.onNextChosen(next)
      return next
    },
    prepare: async(info) => nextMusicPreload.start(info.musicInfo,
      async signal => resolveMusicResource(info.musicInfo, false, signal, 'preload'), playbackCoordinator.begin('preload')),
    cancel() { nextMusicPreload.cancelPending(); playbackCoordinator.cancel('preload') },
    stable() { preloadFailureState.reset() },
    failure(info) {
      // 房间的下一首是大家的，本机放不出来也不会跳过
      const autoSkip = settingState.setting['player.autoSkipOnError'] && !partyPlayer.getNext()
      const name = getTargetMusicInfo(info.musicInfo).name
      if (autoSkip) preloadFailureState.add(info.musicInfo)
      setStatusText(global.i18n.t(preloadFailureState.stopped ? 'player__preload_stopped' : autoSkip ? 'player__preload_skipped' : 'player__preload_failed', { name }))
      return autoSkip
    },
  })
  const playing = () => { scheduler.playing() }
  const unstable = () => { scheduler.unstable() }
  const stop = () => { nextMusicPreload.cancel(); scheduler.stop() }
  const changed = () => { scheduler.changed(); resetRandomNextMusicInfo() }
  const musicChanged = (musicInfo = playerState.playMusicInfo.musicInfo) => {
    scheduler.musicChanged()
    nextMusicPreload.retain(musicInfo)
  }
  const progress = () => { void scheduler.tick() }
  const seek = () => {
    scheduler.unstable()
    // Some native seeks stay in Playing and do not emit a new state event.
    if (playerState.isPlay) scheduler.playing()
  }
  const configUpdated: typeof global.state_event.configUpdated = keys => {
    if (!keys.some(key => ['player.togglePlayMethod', 'player.preloadNext', 'player.autoSkipOnError',
      'player.playQuality', 'common.apiSource', 'common.apiSourceByPlatform', 'player.fallbackSources', 'player.disabledFallbackSources',
      'player.audioCache.enable', 'player.audioCache.onlyMyLists', 'player.audioCache.maxSizeMb',
      'webdav.url', 'webdav.username', 'webdav.password'].includes(key))) return
    preloadFailureState.reset()
    nextMusicPreload.cancel()
    changed()
  }
  const listChanged = (ids: string[]) => { if (playerState.playInfo.playerListId && ids.includes(playerState.playInfo.playerListId)) changed() }
  let partyNext = ''
  const partyChanged: typeof global.state_event.partyUpdated = ({ room }) => {
    const next = partyPlayer.getNext()
    // 自己的列表没有变，不用重新选。随机播放时重选会换成另一首，又要告诉房间一次
    const key = next === undefined ? '' : createPlayerMusicIdentity(next?.musicInfo)
    if (key == partyNext) return
    const current = room?.playback.currentMusic
    // 房间换到了提前加载好的这一首，本机马上也会换过去
    if (current && createPlayerMusicIdentity(current) == partyNext) musicChanged(current)
    else scheduler.changed()
    partyNext = key
  }
  const sourceChanged = () => { preloadFailureState.reset(); nextMusicPreload.cancel(); changed() }
  const unbind: Array<() => void> = [playbackCoordinator.onInvalidate(sourceChanged)]
  const app = <K extends Parameters<typeof global.app_event.on>[0]>(event: K, handler: typeof global.app_event[K]) => {
    global.app_event.on(event, handler)
    unbind.push(() => global.app_event.off(event, handler))
  }
  const state = <K extends Parameters<typeof global.state_event.on>[0]>(event: K, handler: typeof global.state_event[K]) => {
    global.state_event.on(event, handler)
    unbind.push(() => global.state_event.off(event, handler))
  }
  app('musicToggled', () => { musicChanged() })
  app('setProgress', seek)
  app('playerPlaying', playing)
  for (const event of ['playerWaiting', 'playerPause', 'playerLoadstart', 'playerError', 'playerEnded', 'pause'] as const) app(event, unstable)
  app('stop', stop)
  app('myListMusicUpdate', listChanged)
  app('downloadListUpdate', changed)
  state('configUpdated', configUpdated)
  state('playProgressChanged', progress)
  state('playTempPlayListChanged', changed)
  state('playPlayedListChanged', changed)
  state('partyUpdated', partyChanged)
  state('neteaseAccountStatusUpdated', sourceChanged)
  return () => { nextMusicPreload.cancel(); scheduler.dispose(); for (const off of unbind) off() }
}
