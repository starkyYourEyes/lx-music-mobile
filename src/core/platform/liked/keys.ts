import type { Provider } from '@/core/platform'

// 这一轮只同步网易云和 QQ；酷狗暂缓，其他来源不属于任何平台
const providerBySource: Partial<Record<LX.Source, Provider>> = { wy: 'netease', tx: 'qq_music' }

export const likedProvider = (song: LX.Music.MusicInfo): Provider | null => providerBySource[song.source] ?? null

const neteaseKeys = (song: LX.Music.MusicInfo) => {
  const id = String(song.meta.songId || song.id).replace(/^wy_/, '')
  return /^\d+$/.test(id) ? [`id:${id}`] : []
}

const qqKeys = (song: LX.Music.MusicInfo_tx) => {
  const keys: string[] = []
  const mid = String(song.meta.songId ?? '')
  if (mid) keys.push(`mid:${mid}`)
  const id = song.meta.id
  if (Number.isInteger(id) && id! > 0) keys.push(`id:${id!}`)
  return keys
}

export const likedKeys = (song: LX.Music.MusicInfo): string[] => {
  switch (likedProvider(song)) {
    case 'netease': return neteaseKeys(song)
    case 'qq_music': return qqKeys(song as LX.Music.MusicInfo_tx)
    default: return []
  }
}

export const sameLikedSong = (a: LX.Music.MusicInfo, b: LX.Music.MusicInfo): boolean => {
  const provider = likedProvider(a)
  if (!provider || provider != likedProvider(b)) return false
  const keys = new Set(likedKeys(a))
  return likedKeys(b).some(key => keys.has(key))
}
