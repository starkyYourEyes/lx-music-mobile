import { playbackCoordinator } from '@/core/music/playbackSession'
import { getUserApiList } from '@/utils/data'
import { setUserApiList } from '@/core/userApi'
import { initSourceRuntime } from '@/core/sourceRuntime'

export default async(setting: LX.AppSetting) => {
  initSourceRuntime()
  // Runtime readiness is not a configuration change. In particular, a slow
  // global primary must not invalidate a platform source that is already playing.
  global.state_event.on('configUpdated', keys => {
    if (keys.some(key => ['player.fallbackSources', 'player.disabledFallbackSources', 'common.apiSource', 'common.apiSourceByPlatform', 'player.playQuality'].includes(key))) playbackCoordinator.invalidate()
  })
  setUserApiList(await getUserApiList())
}
