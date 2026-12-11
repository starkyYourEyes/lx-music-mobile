import { likedKeys, likedProvider } from './keys'
import type { LikedEntry, LikedFailure, LikedResult, LikedService } from './types'

const PAGE_LIMIT = 200
const INCOMPLETE_ERROR = '网易云"我喜欢"未能完整加载，请稍后重试'

export interface NeteaseLikedDeps {
  getUserPlaylists: () => Promise<LX.PlatformPlaylistSummary[]>
  getPlaylistDetail: (id: string, page: number, limit: number) => Promise<{ list: LX.Music.MusicInfo[], total: number }> // 页面展示用，带完整歌曲信息
  getTrackIds: (id: string) => Promise<string[]> // 同步和删除用，只取数字 ID，一次请求
  like: (song: LX.Music.MusicInfo) => Promise<void> // 加入
  removeFromPlaylist: (pid: string, songIds: string[]) => Promise<void> // 移除，一次批量
  concurrency?: number // 加入的并发数，默认 3
}

const errorMessage = (error: unknown) => error instanceof Error ? error.message : String(error)

// keys.ts 的网易云键是 `id:<数字>`，没有键说明拿不到数字 ID；别的平台的 id 键不算
const songIdOf = (song: LX.Music.MusicInfo) => likedProvider(song) == 'netease' ? likedKeys(song).find(key => key.startsWith('id:'))?.slice(3) ?? null : null

// 网易云的键只有 `id:<数字>`，匹配只需平台上的数字 ID 集合；返回平台上的 ID（删除用），没有就返回 null
const indexIds = (ids: string[]) => {
  const platformIds = new Set(ids)
  return (song: LX.Music.MusicInfo) => {
    const id = songIdOf(song)
    return id && platformIds.has(id) ? id : null
  }
}

export const createNeteaseLiked = ({ getUserPlaylists, getPlaylistDetail, getTrackIds, like, removeFromPlaylist, concurrency = 3 }: NeteaseLikedDeps): LikedService => {
  const locate = async() => {
    const playlist = (await getUserPlaylists()).find(item => item.liked)
    if (!playlist) throw new Error('找不到网易云"我喜欢的音乐"歌单')
    return playlist
  }

  const listOf = async(pid: string) => {
    const entries: LikedEntry[] = []
    for (let page = 1; ; page++) {
      let { list, total } = await getPlaylistDetail(pid, page, PAGE_LIMIT)
      // 还应有歌却拿到空页：重试一次，仍为空就报错。返回残缺列表会让同步把平台上的歌当成缺失，进而误删本地
      if (!list.length && (page - 1) * PAGE_LIMIT < total) {
        ({ list, total } = await getPlaylistDetail(pid, page, PAGE_LIMIT))
        if (!list.length && (page - 1) * PAGE_LIMIT < total) throw new Error(INCOMPLETE_ERROR)
      }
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
    const find = indexIds(await getTrackIds((await locate()).id))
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
    const find = indexIds(await getTrackIds(pid))
    const ids = new Set<string>()
    const batch: LX.Music.MusicInfo[] = []
    for (const song of songs) {
      const handle = find(song)
      if (!handle) {
        result.skipped.push(song)
        continue
      }
      ids.add(handle)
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
