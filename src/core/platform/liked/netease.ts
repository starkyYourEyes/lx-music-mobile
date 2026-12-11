import { likedKeys, likedProvider } from './keys'
import type { LikedEntry, LikedFailure, LikedResult, LikedService } from './types'

const PAGE_LIMIT = 200

export interface NeteaseLikedDeps {
  getUserPlaylists: () => Promise<LX.PlatformPlaylistSummary[]>
  getPlaylistDetail: (id: string, page: number, limit: number) => Promise<{ list: LX.Music.MusicInfo[], total: number }>
  like: (song: LX.Music.MusicInfo) => Promise<void> // 加入
  removeFromPlaylist: (pid: string, songIds: string[]) => Promise<void> // 移除，一次批量
  concurrency?: number // 加入的并发数，默认 3
}

const errorMessage = (error: unknown) => error instanceof Error ? error.message : String(error)

// keys.ts 的网易云键是 `id:<数字>`，没有键说明拿不到数字 ID
const songIdOf = (song: LX.Music.MusicInfo) => likedKeys(song).find(key => key.startsWith('id:'))?.slice(3) ?? null

// 与 sameLikedSong 同一规则（同平台且有相同的键），先建索引，避免大列表逐对比较
const indexEntries = (entries: LikedEntry[]) => {
  const byKey = new Map<string, LikedEntry>()
  for (const entry of entries) {
    if (likedProvider(entry.song) != 'netease') continue
    for (const key of likedKeys(entry.song)) if (!byKey.has(key)) byKey.set(key, entry)
  }
  return (song: LX.Music.MusicInfo) => {
    if (likedProvider(song) != 'netease') return null
    for (const key of likedKeys(song)) {
      const entry = byKey.get(key)
      if (entry) return entry
    }
    return null
  }
}

export const createNeteaseLiked = ({ getUserPlaylists, getPlaylistDetail, like, removeFromPlaylist, concurrency = 3 }: NeteaseLikedDeps): LikedService => {
  const locate = async() => {
    const playlist = (await getUserPlaylists()).find(item => item.liked)
    if (!playlist) throw new Error('找不到网易云"我喜欢的音乐"歌单')
    return playlist
  }

  const listOf = async(pid: string) => {
    const entries: LikedEntry[] = []
    for (let page = 1; ; page++) {
      const { list, total } = await getPlaylistDetail(pid, page, PAGE_LIMIT)
      for (const song of list) {
        const handle = songIdOf(song)
        if (handle) entries.push({ song, handle })
      }
      // 空页或 total 无效时停止，避免死循环
      if (!list.length || !(page * PAGE_LIMIT < total)) return entries
    }
  }

  const list = async() => listOf((await locate()).id)

  const add = async(songs: LX.Music.MusicInfo[]): Promise<LikedResult> => {
    const result: LikedResult = { done: [], skipped: [], failed: [] }
    if (!songs.length) return result
    const find = indexEntries(await list())
    const pending: LX.Music.MusicInfo[] = []
    for (const song of songs) {
      if (find(song)) result.skipped.push(song)
      else if (songIdOf(song)) pending.push(song)
      else result.failed.push({ song, error: '缺少网易云歌曲 ID' })
    }
    let next = 0
    const worker = async() => {
      while (next < pending.length) {
        const song = pending[next++]
        try {
          await like(song)
          result.done.push(song)
        } catch (error) {
          result.failed.push({ song, error: errorMessage(error) })
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(Math.max(1, Math.floor(concurrency) || 1), pending.length) }, worker))
    return result
  }

  const remove = async(songs: LX.Music.MusicInfo[]): Promise<LikedResult> => {
    const result: LikedResult = { done: [], skipped: [], failed: [] }
    if (!songs.length) return result
    const pid = (await locate()).id
    const find = indexEntries(await listOf(pid))
    const ids = new Set<string>()
    const batch: LX.Music.MusicInfo[] = []
    for (const song of songs) {
      const entry = find(song)
      if (!entry) {
        result.skipped.push(song)
        continue
      }
      ids.add(entry.handle)
      batch.push(song)
    }
    if (!batch.length) return result
    try {
      await removeFromPlaylist(pid, [...ids])
      result.done.push(...batch)
    } catch (error) {
      const message = errorMessage(error)
      result.failed.push(...batch.map((song): LikedFailure => ({ song, error: message })))
    }
    return result
  }

  return { locate, list, add, remove }
}
