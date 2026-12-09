export const getAudioCacheSongId = (musicInfo: LX.Music.MusicInfoOnline): string => String(musicInfo.meta.songId ?? '')

export const audioCacheKeyPrefix = (platform: LX.OnlineSource, songId: string, quality?: LX.Quality): string =>
  `${platform}_${songId}_${quality ? quality + '_' : ''}`

export const buildAudioCacheKey = ({ platform, songId, quality, sourceId }: {
  platform: LX.OnlineSource
  songId: string
  quality: LX.Quality
  sourceId: string
}): string => audioCacheKeyPrefix(platform, songId, quality) + sourceId

export const AUDIO_CACHE_PLACEHOLDER_HOST = 'lx-audio-cache.invalid'
const placeholderPrefix = `https://${AUDIO_CACHE_PLACEHOLDER_HOST}/`
export const buildPlaceholderUrl = (key: string): string => placeholderPrefix + encodeURIComponent(key)
export const isPlaceholderUrl = (url: string): boolean => url.startsWith(placeholderPrefix)
