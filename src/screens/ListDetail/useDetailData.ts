import { useCallback, useEffect, useRef, useState } from 'react'
import { subscribeLikedSongs } from '@/core/platform/catalog'
import { loadDetailPage, type DetailPage } from './data'
import { isActiveRow, personalListId, type ListDetailParams } from './model'

type Status = 'loading' | 'refreshing' | 'more' | 'end' | 'error'
const empty: DetailPage = { list: [], hasMore: false }

export function useDetailData(params: ListDetailParams) {
  const [data, setData] = useState(empty)
  const [status, setStatus] = useState<Status>('loading')
  const request = useRef<symbol>()
  const retryRefresh = useRef(false)
  const nextPage = useRef(1)
  const listId = personalListId(params)

  const load = useCallback(async(refresh = false, localUpdate = false) => {
    if (!refresh && !localUpdate && (request.current != null || !nextPage.current)) return
    const ticket = Symbol('detail request')
    request.current = ticket
    const force = refresh || (!localUpdate && retryRefresh.current)
    const page = force || localUpdate ? 1 : nextPage.current
    setStatus(refresh ? 'refreshing' : 'loading')
    try {
      const result = await loadDetailPage(params, page, force, list => {
        if (request.current == ticket && list.length) setData({ list, hasMore: false })
      })
      if (ticket != request.current) return
      setData(prev => page == 1 ? result : { ...prev, list: [...prev.list, ...result.list], hasMore: result.hasMore })
      retryRefresh.current = false
      nextPage.current = result.hasMore ? page + 1 : 0
      setStatus(result.hasMore ? 'more' : 'end')
    } catch {
      if (request.current != ticket) return
      retryRefresh.current = force
      nextPage.current = page
      setStatus('error')
    } finally {
      if (request.current == ticket) request.current = undefined
    }
  }, [params])

  useEffect(() => {
    retryRefresh.current = false
    nextPage.current = 1
    setData(empty)
    void load()
    const localChanged = (ids: string[]) => { if (listId && ids.includes(listId)) void load(false, true) }
    const recentChanged = (list: LX.Music.MusicInfo[]) => { setData({ list, hasMore: false }) }
    if (listId) global.app_event.on('myListMusicUpdate', localChanged)
    const recent = params.kind == 'virtual' && params.id == 'recent'
    if (recent) global.state_event.on('recentPlayListUpdated', recentChanged)
    // 平台"我喜欢"缓存被改过（♥ 同步、页面删除、别处刷新）：重新读缓存，不请求平台。
    // 这一页自己正在加载时跳过，它拿到的就是最新的
    const likedProvider = params.kind == 'liked' ? params.provider : null
    const unsubscribeLiked = likedProvider
      ? subscribeLikedSongs(provider => { if (provider == likedProvider && request.current == null) void load(false, true) })
      : null
    return () => {
      unsubscribeLiked?.()
      request.current = undefined
      if (listId) global.app_event.off('myListMusicUpdate', localChanged)
      if (recent) global.state_event.off('recentPlayListUpdated', recentChanged)
    }
  }, [params, listId, load])

  const removeTrack = (song: LX.Music.MusicInfo) => {
    setData(current => ({ ...current, list: current.list.filter(item => !isActiveRow(item, song)) }))
  }
  return { data, status, load, removeTrack }
}
