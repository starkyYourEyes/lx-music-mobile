import { useEffect, useRef } from 'react'
import type { Source } from '@/store/search/music/state'
import type { Status } from '@/components/OnlineList/List'

export interface SearchQuery {
  text: string
  source: Source
}

export interface SearchResults<Item, View> {
  search: (text: string, page: number, source: Source, refresh: boolean) => Promise<Item[]>
  listInfos: Partial<Record<Source, { page: number, maxPage: number }>>
  setList: (view: View, list: Item[], append: boolean, showSource: boolean) => void
}

interface ResultListView {
  setStatus: (status: Status) => void
}

export function useSearchResults<Item, View extends ResultListView>(
  { text, source }: SearchQuery,
  results: SearchResults<Item, View>,
) {
  const ref = useRef<View>(null)
  const request = useRef<(refresh: boolean) => void>()

  useEffect(() => {
    let latest = 0
    const cursor = { busy: false, nextPage: 1 as number | null, forceRefresh: false }
    const load = async(refresh: boolean) => {
      if (cursor.busy && !refresh) return
      if (refresh) {
        cursor.nextPage = 1
        cursor.forceRefresh = true
      }
      if (cursor.nextPage == null) return
      cursor.busy = true
      const page = cursor.nextPage
      const id = ++latest
      ref.current?.setStatus(refresh ? 'refreshing' : 'loading')
      try {
        const list = await results.search(text, page, source, cursor.forceRefresh)
        if (id != latest || !ref.current) return
        const info = results.listInfos[source]!
        results.setList(ref.current, list, page > 1, source == 'all')
        cursor.nextPage = info.page < info.maxPage ? info.page + 1 : null
        cursor.forceRefresh = false
        ref.current.setStatus(cursor.nextPage == null ? 'end' : 'idle')
      } catch {
        if (id == latest) ref.current?.setStatus('error')
      } finally {
        if (id == latest) cursor.busy = false
      }
    }
    request.current = refresh => { void load(refresh) }
    void load(false)
    return () => {
      latest++
      request.current = undefined
    }
  }, [text, source, results])

  return { ref, onRefresh: () => request.current?.(true), onLoadMore: () => request.current?.(false) }
}
