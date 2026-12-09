import { useEffect } from 'react'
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
import { rememberList } from '@/store/recommend/recentLists'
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
  const account = params.kind == 'platform' ? getPlatformStatus(params.provider).profile?.id : undefined
  const userList = listState.userList.find(item => item.id == listId)
  const profile = listId ? profiles[listId] : undefined
  const info = params.kind == 'platform' ? params.playlist : params.kind == 'my' ? undefined : params.info
  const source = params.kind == 'platform' ? ({ netease: 'wy', qq_music: 'tx', kugou: 'kg' } as const)[params.provider]
    : params.kind == 'my' ? userList?.source : params.source
  const byline = firstText(data.info?.author, info?.author) ?? (params.kind == 'platform' || (params.kind == 'virtual' && params.id == 'daily')
    ? t(platformNames[params.provider ?? 'netease']) : source ? firstText(names[source]) ?? source.toUpperCase() : t('nav_library'))
  const cover = firstText(profile?.coverUrl, info?.img, data.info?.img, data.list[0]?.meta?.picUrl)
  const description = firstText(profile?.description, data.info?.desc, info?.desc)
  let title = firstText(info?.name, data.info?.name) ?? ''
  switch (params.kind) {
    case 'my': title = lists.find(list => list.id == listId)?.name ?? (listId == LIST_IDS.TEMP ? t('list_name_temp') : listId ?? ''); break
    case 'virtual':
      if (params.id == 'recent') title = t('recent_play')
      else if (params.id == 'love') title = t('library_liked')
      else if (params.id == 'daily') title = t(params.provider == 'qq_music' ? 'home_qq_daily' : 'home_daily')
      break
    case 'leaderboard': title ||= boardState.boards[params.source]?.list.find(item => item.id == params.boardId)?.name ?? params.boardId; break
    case 'online': title ||= params.id; break
  }

  useEffect(() => {
    if (params.kind == 'platform' && source) {
      rememberList({ ...params.playlist, source, author: params.playlist.author ?? '', platformDetail: true }, source + ':' + (account ?? 'public'))
    } else if (params.kind == 'online' || params.kind == 'leaderboard' || (params.kind == 'virtual' && params.info)) {
      const id = params.kind == 'leaderboard' ? params.boardId : params.id
      rememberList({
        ...params.info,
        id,
        name: title,
        img: cover,
        source: source ?? 'wy',
        author: byline,
        kind: params.kind == 'leaderboard' ? 'leaderboard' : undefined,
      })
    }
  }, [params, source, title, cover, byline, account])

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
    if (params.kind != 'platform' || getPlatformStatus(params.provider).profile?.id != account) return
    const list = data.list.filter(song => availableTrack(params, song))
    if (!list.length) return
    const id = 'userlist_' + Date.now()
    await createList({ id, name: title, list })
    await applyListProfiles({ [id]: { group: 'mine', coverUrl: cover, description: description ?? t('detail_copied_from', { source: byline, title }) } })
    toast(t('detail_copied', { count: list.length }))
  }
  const canCollect = params.kind == 'online' || params.kind == 'leaderboard' ||
    (params.kind == 'virtual' && params.id != 'recent' && params.id != 'love' && (!params.provider || params.provider == 'netease'))
  return { title, byline, cover, description, userList, collect: canCollect ? collect : undefined, copy }
}
