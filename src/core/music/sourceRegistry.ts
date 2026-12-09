import { state } from '@/store/userApi'
import { getKnownSourceCapabilities, getSourceRuntime, requestSource, sourceFingerprint } from '@/core/sourceRuntime'
import { toOldMusicInfo } from '@/utils'
import gdStudio, { qualityOrder } from '@/utils/musicSdk/gdstudio'
import { builtinSources } from './builtinSources'

export { getKnownSourceCapabilities, rememberSourceCapabilities } from '@/core/sourceRuntime'

export interface SourceResolution {
  url: string
  headers?: Record<string, string>
  quality: LX.Quality | null
  requestedQuality: LX.Quality
  persistentCache: boolean
}
export interface PlaybackSourceAdapter {
  id: string
  fingerprint: string
  capabilities: (signal?: AbortSignal) => Promise<Partial<Record<LX.OnlineSource, LX.Quality[]>>>
  resolve: (song: LX.Music.MusicInfoOnline, quality: LX.Quality, options: { purpose: 'play' | 'preload' | 'download', signal?: AbortSignal, remainingMs?: () => number }) => Promise<SourceResolution>
}
export const getAvailableSourceIds = (list = state.list) => new Set([...builtinSources.filter(item => !item.disabled).map(item => item.id), ...list.map(item => item.id)])
const gdAdapter: PlaybackSourceAdapter = {
  id: 'gdstudio',
  fingerprint: 'gdstudio:1',
  capabilities: async() => ({ wy: [...qualityOrder] }),
  async resolve(song, quality, options) {
    if (song.source != 'wy') throw Object.assign(new Error('GD only supports NetEase'), { kind: 'unsupported' })
    return gdStudio.resolve(String(song.meta.songId), quality, options)
  },
}
export const getSourceAdapter = (id: string): PlaybackSourceAdapter | null => {
  if (id == gdAdapter.id) return gdAdapter
  const info = state.list.find(item => item.id == id)
  if (!info) return null
  const fingerprint = sourceFingerprint(info)
  return {
    id,
    fingerprint,
    async capabilities(signal) {
      if (signal?.aborted) throw new Error('cancel request')
      const known = getKnownSourceCapabilities(id, fingerprint)
      if (known) return known
      await getSourceRuntime(id, signal)
      if (signal?.aborted === true) throw new Error('cancel request')
      return getKnownSourceCapabilities(id, fingerprint) ?? {}
    },
    async resolve(song, quality, options) {
      const result = await requestSource(id, song.source, 'musicUrl', toOldMusicInfo(song), quality, options.signal, options.remainingMs)
      const data = result?.data as { url?: unknown, headers?: Record<string, string>, quality?: unknown } | undefined
      if (typeof data?.url != 'string' || !/^https?:\/\//i.test(data.url)) throw new Error('音源未返回音频地址')
      return { url: data.url, headers: data.headers, quality: qualityOrder.includes(data.quality as LX.Quality) ? data.quality as LX.Quality : null, requestedQuality: quality, persistentCache: true }
    },
  }
}
