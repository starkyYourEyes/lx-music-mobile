import { useCallback, useEffect, useRef, type ReactElement } from 'react'
import { getList } from '@/core/songlist'
import songlistState, { type ListInfoItem } from '@/store/songlist/state'
import Songlist, { type SonglistType } from './components/Songlist'

interface Props {
  componentId: string
  header: ReactElement
  source: LX.OnlineSource
  tagId: string
  sortId: string
}

export default function List({ componentId, header, source, tagId, sortId }: Props) {
  const list = useRef<SonglistType>(null)
  const request = useRef<symbol>()
  const pending = useRef(false)
  const loaded = useRef<ListInfoItem[]>([])
  const nextPage = useRef(1)

  const load = useCallback(async(refresh = false) => {
    if (pending.current && !refresh) return
    pending.current = true
    const ticket = Symbol('playlist page')
    request.current = ticket
    const page = refresh ? 1 : nextPage.current
    list.current?.setStatus(refresh ? 'refreshing' : 'loading')
    try {
      // Some providers use numeric sort IDs in their request body.
      const providerSort = songlistState.sortList[source]?.find(sort => String(sort.id) == sortId)?.id ?? sortId
      const result = await getList(source, tagId, providerSort, page, refresh)
      if (request.current != ticket) return
      loaded.current = page == 1 ? result.list : [...loaded.current, ...result.list]
      nextPage.current = page + 1
      list.current?.setList(loaded.current)
      const hasMore = result.list.length > 0 && page * Math.max(1, result.limit) < result.total
      list.current?.setStatus(hasMore ? 'idle' : 'end')
    } catch {
      if (request.current == ticket) {
        nextPage.current = page
        list.current?.setStatus('error')
      }
    } finally {
      if (request.current == ticket) pending.current = false
    }
  }, [source, tagId, sortId])

  useEffect(() => {
    nextPage.current = 1
    loaded.current = []
    list.current?.setList([])
    void load()
    return () => {
      request.current = undefined
      pending.current = false
    }
  }, [load])

  return <Songlist ref={list} componentId={componentId} header={header} onRefresh={() => { void load(true) }} onLoadMore={() => { void load() }} />
}
