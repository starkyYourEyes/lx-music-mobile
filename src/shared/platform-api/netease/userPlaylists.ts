// 由 lx-platform-api 同步生成，请勿手改。到 lx-platform-api 仓库修改后运行 npm run sync。
import type { PlatformPlaylistSummary } from '../types'
import { asObject } from './value'

type NeteaseUserPlaylist = PlatformPlaylistSummary & { provider: 'netease' }

export const normalizeNeteaseUserPlaylist = (row: any, accountUid: string): NeteaseUserPlaylist | null => {
  const id = String(row?.id ?? row?.playlistId ?? '')
  if (!id) return null

  const kind = String(row.creator?.userId ?? row.user?.userId) == accountUid ? 'created' : 'collected'
  const summary: NeteaseUserPlaylist = {
    provider: 'netease',
    accountKey: accountUid,
    kind,
    id,
    sourceListId: id,
    name: String(row.name ?? ''),
    coverUrl: String(row.coverImgUrl ?? row.picUrl ?? row.coverUrl ?? ''),
  }
  if (kind == 'created' && Number(row.specialType) == 5) summary.liked = true
  return summary
}

export const parseNeteaseUserPlaylistPage = (body: unknown, accountUid: string) => {
  const { playlist, more } = asObject(body)
  return {
    rows: Array.isArray(playlist) ? playlist.map(row => normalizeNeteaseUserPlaylist(row, accountUid)) : null,
    more,
  }
}
