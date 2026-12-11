import type { Provider } from '@/core/platform'

// 这一轮只同步网易云和 QQ；酷狗暂缓，其他来源不属于任何平台
const providerBySource: Partial<Record<LX.Source, Provider>> = { wy: 'netease', tx: 'qq_music' }

export const likedProvider = (song: LX.Music.MusicInfo): Provider | null => providerBySource[song.source] ?? null

const neteaseKeys = (song: LX.Music.MusicInfo) => {
  const id = String(song.meta.songId || song.id).replace(/^wy_/, '')
  return /^\d+$/.test(id) ? [`id:${id}`] : []
}

// 旧数据的 meta.songId 可能是纯数字的歌曲 ID（qq.ts 加入时也按数字 ID 用），这时同时给出 id 键，才能和平台行对上
const legacyQQId = (mid: string) => {
  if (!/^\d+$/.test(mid)) return null
  const id = Number(mid)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

const qqKeys = (song: LX.Music.MusicInfo_tx) => {
  const keys: string[] = []
  const mid = String(song.meta.songId ?? '')
  if (mid) keys.push(`mid:${mid}`)
  const id = song.meta.id
  if (Number.isInteger(id) && id! > 0) keys.push(`id:${id!}`)
  const legacy = legacyQQId(mid)
  if (legacy && !keys.includes(`id:${legacy}`)) keys.push(`id:${legacy}`)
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
