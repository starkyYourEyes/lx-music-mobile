import { LIST_IDS } from '@/config/constant'
import { getListMusics, refreshWebDAVList } from '@/core/list'
import { getListDetail as getBoard } from '@/core/leaderboard'
import { getListDetail } from '@/core/songlist'
import { getPlatformStatus } from '@/core/platform'
import { cachedPlatformSongs, refreshPlatformSongs } from '@/core/platform/catalog'
import { loadLikedSongs } from '@/core/platform/liked'
import { loadDailyRecommendSongs } from '@/store/dailyRecommend/action'
import { initRecentPlayList } from '@/store/recentPlay/action'
import type { ListDetailInfo } from '@/store/songlist/state'
import { platformHomeCache } from '../Home/Views/Recommend/platformHome'
import type { ListDetailParams } from './model'

export interface DetailPage {
  list: LX.Music.MusicInfo[]
  info?: ListDetailInfo['info']
  hasMore: boolean
  total?: number
}

export async function loadDetailPage(params: ListDetailParams, page: number, refresh: boolean,
  onCached?: (list: LX.Music.MusicInfo[]) => void): Promise<DetailPage> {
  const complete = (list: LX.Music.MusicInfo[]) => ({ list: [...list], hasMore: false })
  const paged = (result: { list: LX.Music.MusicInfo[], limit: number, total: number, info?: DetailPage['info'] }) => ({
    list: result.list,
    info: result.info,
    total: result.total,
    hasMore: result.list.length > 0 && page * Math.max(result.limit, 1) < result.total,
  })
  switch (params.kind) {
    case 'my': return complete(refresh && params.listId == LIST_IDS.WEBDAV
      ? await refreshWebDAVList()
      : await getListMusics(params.listId))
    case 'online': return paged(await getListDetail(params.id, params.source, page, refresh))
    case 'leaderboard': return paged(await getBoard(params.boardId, page, refresh))
    case 'platform': {
      const { provider, playlist } = params
      if (onCached) onCached(await cachedPlatformSongs(provider, playlist.id))
      return complete(await refreshPlatformSongs(provider, playlist.id))
    }
    // 第一次打开时完整拉取，之后读缓存；下拉或菜单刷新（refresh）才重新拉
    case 'liked': return complete(await loadLikedSongs(params.provider, refresh))
    case 'virtual':
      if (params.id == 'recent') return complete(await initRecentPlayList())
      if (params.id == 'love') return complete(await getListMusics(LIST_IDS.LOVE))
      if (params.provider && params.provider != 'netease') {
        const cache = platformHomeCache(params.provider, getPlatformStatus(params.provider).profile?.id ?? 'public')
        await cache.load(params.id, refresh || !!cache.snapshot()[params.id]?.error)
        const module = cache.snapshot()[params.id]
        if (module.error) throw new Error(module.error)
        return complete(module.songs)
      }
      if (params.id == 'daily') return complete(await loadDailyRecommendSongs(refresh))
      return paged(await getListDetail(params.id, params.source ?? 'wy', page, refresh))
  }
}
