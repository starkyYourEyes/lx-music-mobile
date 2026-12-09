import { NativeModules } from 'react-native'
import { playbackCoordinator } from '@/core/music/playbackSession'
import { createNextPreload } from './nextPreload'

let sequence = 0
export const isPreloadNetworkAvailable = async(): Promise<boolean> => NativeModules.MediaProbe.isNetworkAvailable()
export const nextMusicPreload = createNextPreload({
  revision: playbackCoordinator.revision,
  async warm(resource, signal) {
    const { url, headers, cacheKey, cacheWrite } = typeof resource == 'string' ? { url: resource } : resource
    if (signal.aborted) throw new Error('cancel request')
    if (!/^https?:\/\//i.test(url)) return
    const id = `preload:${++sequence}`
    const cancel = () => { NativeModules.MediaProbe.cancel(id) }
    signal.addEventListener('abort', cancel, { once: true })
    try { await NativeModules.MediaProbe.warm(id, url, headers ?? {}, cacheKey ?? null, cacheWrite ?? true) } finally { signal.removeEventListener('abort', cancel) }
    if (signal.aborted) throw new Error('cancel request')
  },
})
playbackCoordinator.onInvalidate(nextMusicPreload.cancel)
