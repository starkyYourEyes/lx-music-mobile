import type { Provider } from '@/core/platform'

export interface LikedEntry {
  song: LX.Music.MusicInfo
  handle: string // 删除用的平台编号：wy 用 songId；tx 用 `${songId}:${songType}`
}
export interface LikedFailure { song: LX.Music.MusicInfo, error: string }
export interface LikedResult { done: LX.Music.MusicInfo[], skipped: LX.Music.MusicInfo[], failed: LikedFailure[] }
export interface LikedService {
  locate: () => Promise<LX.PlatformPlaylistSummary> // 当前账号的"我喜欢"；找不到就抛错
  list: () => Promise<LikedEntry[]> // 每次都完整拉取，顺序和平台一致
  add: (songs: LX.Music.MusicInfo[]) => Promise<LikedResult> // skipped = 平台上已有
  remove: (songs: LX.Music.MusicInfo[]) => Promise<LikedResult> // 内部先取平台上的歌（网易云只取 ID）再匹配；skipped = 平台上没有
}
export type LikedAction = 'add' | 'remove'
export interface LikedReport { provider: Provider, action: LikedAction, failed: LikedFailure[] }
