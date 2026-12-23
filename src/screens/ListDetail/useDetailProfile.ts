import { LIST_IDS } from '@/config/constant'
import { createList } from '@/core/list'
import { applyListProfiles, useListProfiles } from '@/core/listProfile'
import { getPlatformStatus } from '@/core/platform'
import { useI18n } from '@/lang'
import { useSourceNames } from '@/store/common/hook'
import { DAILY_RECOMMEND_TEMP_LIST_ID } from '@/store/dailyRecommend/action'
import { useMyList } from '@/store/list/hook'
import listState from '@/store/list/state'
import boardState from '@/store/leaderboard/state'
import { toast } from '@/utils/tools'
import { platformNames } from '../Home/Vertical/DrawerAccount'
import { handleCollect as collectBoard } from '../Home/Views/Leaderboard/listAction'
import { handleCollect } from '../SonglistDetail/listAction'
import { personalListId, type ListDetailParams } from './model'
import { availableTrack } from './playback'
import type { DetailPage } from './data'

// Some catalog adapters use an empty string for missing artwork or author.
const firstText = (...values: Array<string | null | undefined>) => values.find((value): value is string => !!value?.trim())

export function useDetailProfile(params: ListDetailParams, data: DetailPage) {
  const t = useI18n()
  const names = useSourceNames()
  const lists = useMyList()
  const { profiles } = useListProfiles()
  const listId = personalListId(params)
  // 平台歌单和平台"我喜欢"都可以复制到本地；只复制打开页面时那个账号的歌
  const copyable = params.kind == 'platform' || params.kind == 'liked'
  const account = copyable ? getPlatformStatus(params.provider).profile?.id : undefined
  const userList = listState.userList.find(item => item.id == listId)
  const profile = listId ? profiles[listId] : undefined
  const info = params.kind == 'platform' ? params.playlist : params.kind == 'my' || params.kind == 'liked' ? undefined : params.info
  const source = params.kind == 'platform' || params.kind == 'liked' ? ({ netease: 'wy', qq_music: 'tx', kugou: 'kg' } as const)[params.provider]
    : params.kind == 'my' ? userList?.source : params.source
  const byline = firstText(data.info?.author, info?.author) ?? (params.kind == 'platform' || params.kind == 'liked' || (params.kind == 'virtual' && params.id == 'daily')
    ? t(platformNames[params.provider ?? 'netease']) : source ? firstText(names[source]) ?? source.toUpperCase() : '')
  const cover = firstText(profile?.coverUrl, params.kind == 'liked' ? params.cover : undefined, info?.img, data.info?.img, data.list[0]?.meta?.picUrl)
  const description = firstText(profile?.description, data.info?.desc, info?.desc)
  let title = firstText(info?.name, data.info?.name) ?? ''
  switch (params.kind) {
    case 'my': title = lists.find(list => list.id == listId)?.name ?? (listId == LIST_IDS.TEMP ? t('list_name_temp') : listId ?? ''); break
    case 'virtual':
      if (params.id == 'recent') title = t('recent_play')
      else if (params.id == 'love') title = t('library_liked')
      else if (params.id == 'daily') title = t(params.provider == 'qq_music' ? 'home_qq_daily' : 'home_daily')
      break
    case 'liked': title = t('library_liked'); break
    case 'leaderboard': title ||= boardState.boards[params.source]?.list.find(item => item.id == params.boardId)?.name ?? params.boardId; break
    case 'online': title ||= params.id; break
  }

  const collect = () => {
    let operation: Promise<void>
    if (params.kind == 'leaderboard') operation = collectBoard(params.boardId, title, params.source)
    else if (params.kind == 'online' || params.kind == 'virtual') {
      const id = params.id == 'daily' ? DAILY_RECOMMEND_TEMP_LIST_ID : params.id
      operation = handleCollect(id, source ?? 'wy', title)
    } else return
    void operation.catch(error => { toast(String(error)) })
  }
  const copy = async() => {
    if (!copyable || getPlatformStatus(params.provider).profile?.id != account) return
    const list = data.list.filter(song => availableTrack(params, song))
    if (!list.length) return
    const id = 'userlist_' + Date.now()
    await createList({ id, name: title, list })
    await applyListProfiles({ [id]: { group: 'mine', coverUrl: cover, description: description ?? t('detail_copied_from', { source: byline, title }) } })
    toast(t('detail_copied', { count: list.length }))
  }
  const canCollect = params.kind == 'online' || params.kind == 'leaderboard' ||
    (params.kind == 'virtual' && params.id != 'recent' && params.id != 'love' && (!params.provider || params.provider == 'netease'))
  const originId = params.kind == 'leaderboard' ? 'board__' + params.boardId : params.kind == 'online' || params.kind == 'virtual' ? params.id : undefined
  const collected = canCollect && listState.userList.some(list => list.source == source && list.sourceListId == originId)
  return { title, byline, cover, description, userList, collected, collect: canCollect ? collect : undefined, copy: copyable ? copy : undefined }
}
