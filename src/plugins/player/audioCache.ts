import { NativeModules } from 'react-native'
import { audioCacheKeyPrefix, getAudioCacheSongId } from '@/core/music/audioCacheKey'
import { qualityOrder } from '@/utils/musicSdk/gdstudio'

interface NativeAudioCache {
  configure: (enabled: boolean, maxBytes: number) => Promise<void>
  findComplete: (prefix: string) => Promise<string | null>
  listComplete: (prefix: string) => Promise<string[]>
  isComplete: (key: string) => Promise<boolean>
  getStats: () => Promise<{ bytes: number, complete: number, partial: number }>
  clear: (exceptKeys: string[]) => Promise<void>
  removeKey: (key: string) => Promise<void>
  purgeLegacyKeys: () => Promise<number>
  exportToFile: (key: string, path: string) => Promise<{ ext: 'flac' | 'mp3' | 'm4a' | 'ogg' | 'wav' | '', bytes: number }>
}

export const audioCache = NativeModules.AudioCache as NativeAudioCache

export const findCachedAudio = async(musicInfo: LX.Music.MusicInfoOnline, targetQuality: LX.Quality, mode: 'target' | 'best'): Promise<{ key: string, quality: LX.Quality } | null> => {
  const songId = getAudioCacheSongId(musicInfo)
  if (!songId) return null
  if (mode == 'target') {
    const key = await audioCache.findComplete(audioCacheKeyPrefix(musicInfo.source, songId, targetQuality))
    return key ? { key, quality: targetQuality } : null
  }

  const prefix = audioCacheKeyPrefix(musicInfo.source, songId)
  const keys = await audioCache.listComplete(prefix)
  for (const quality of qualityOrder) {
    const key = keys.find(key => key.startsWith(prefix + quality + '_'))
    if (key) return { key, quality }
  }
  return null
}
