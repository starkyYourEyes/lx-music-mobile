import { DAILY_RECOMMEND_CARD_ID } from '@/core/netease/helpers'
import { parseDailySongCategoryPlaylistId } from '@/shared/platform-api/netease/dailyCategory'
import type { ListDetailParams } from '@/screens/ListDetail/model'
import type { ListInfoItem } from '@/store/songlist/state'

export interface RecentPlaylist extends ListInfoItem { platformDetail?: boolean, kind?: 'leaderboard' }
export interface PlaylistPlay { list: RecentPlaylist, scope: string, lastPlayedAt: number }
export interface PlaylistDisplay { title: string, cover?: string, byline: string }

export function playlistFromDetail(params: ListDetailParams, display?: PlaylistDisplay): RecentPlaylist | null {
  // 平台"我喜欢"每次都现拉，不进最近播放的歌单
  if (params.kind == 'my' || params.kind == 'liked') return null
  if (params.kind == 'platform') {
    const source = ({ netease: 'wy', qq_music: 'tx', kugou: 'kg' } as const)[params.provider]
    return { ...params.playlist, source, author: params.playlist.author ?? '', platformDetail: true }
  }
  const source = params.source ?? 'wy'
  const id = params.kind == 'leaderboard' ? params.boardId : params.id
  if (source == 'wy' && id == DAILY_RECOMMEND_CARD_ID) return null
  if (params.kind == 'virtual' && (source != 'wy' || !parseDailySongCategoryPlaylistId(id))) return null
  return {
    ...params.info,
    source,
    id,
    name: display?.title ?? params.info?.name ?? id,
    img: display?.cover ?? params.info?.img,
    author: display?.byline ?? params.info?.author ?? '',
    kind: params.kind == 'leaderboard' ? 'leaderboard' : undefined,
  }
}

const week = 7 * 24 * 60 * 60 * 1000
const withinWeek = (rows: PlaylistPlay[], now: number) => rows.filter(row => row.lastPlayedAt >= now - week)
  .sort((a, b) => b.lastPlayedAt - a.lastPlayedAt)

export function addPlaylistPlay(rows: PlaylistPlay[], list: RecentPlaylist, account: string, now: number) {
  const scope = list.platformDetail ? list.source + ':' + account : list.source
  const others = rows.filter(row => row.scope != scope || row.list.id != list.id)
  let sourceCount = 0
  return withinWeek([{ list, scope, lastPlayedAt: now }, ...others], now)
    .filter(row => row.list.source != list.source || ++sourceCount <= 20)
}

export function selectRecentPlaylists(rows: PlaylistPlay[], source: string, account: string, now: number) {
  const lists = new Map<string, RecentPlaylist>()
  for (const { scope, list } of withinWeek(rows, now)) {
    if ((scope == source || scope == source + ':' + account) && !lists.has(list.id)) lists.set(list.id, list)
  }
  return [...lists.values()]
}
