import { cachedPlatformPlaylists } from '@/core/platform/catalog'
import { providers, recommendationModules } from '@/core/platform'
import { getCachedListName } from '@/core/songlist'
import type { I18n } from '@/lang'
import { DAILY_RECOMMEND_TEMP_LIST_ID } from '@/store/dailyRecommend/action'
import leaderboard from '@/store/leaderboard/state'
import { PRIVATE_FM_TEMP_LIST_ID } from '@/store/privateFm/action'
import recommend from '@/store/recommend/state'

// Temporary queues retain their origin ID. Resolve it from data already on the device.
export async function getTempListName(id: string, t: I18n['t']): Promise<string> {
  switch (id) {
    case DAILY_RECOMMEND_TEMP_LIST_ID: return t('recommend_daily')
    case PRIVATE_FM_TEMP_LIST_ID: return t('recommend_private_fm')
    case 'recommend_recent_play': return t('recent_play')
    case 'recommend_similarSongs': return t('recommend_similar_songs')
    case 'recommend_styleSongs': return recommend.homeRecommendation?.styleSongsTitle?.trim() ? recommend.homeRecommendation.styleSongsTitle : t('recommend_style_songs')
  }
  const fallback = t('list_name_temp')
  if (id.startsWith('board__')) {
    const boardId = id.slice('board__'.length)
    for (const board of Object.values(leaderboard.boards)) {
      const item = board.list.find(item => item.id == boardId)
      if (item) return item.name
    }
  }
  if (id.startsWith('platform_')) {
    const provider = providers.find(provider => id.startsWith(`platform_${provider.id}_`))
    if (provider) {
      const playlistId = id.slice(`platform_${provider.id}_`.length)
      const module = recommendationModules(provider.id).find(item => item.id == playlistId)
      if (module) return module.title
      for (const kind of ['created', 'collected'] as const) {
        const lists = await cachedPlatformPlaylists(provider.id, kind)
        const list = lists.find(item => item.sourceListId == playlistId)
        if (list) return list.name
      }
    }
  }
  const name = getCachedListName(id)
  return name?.trim() ? name : fallback
}
