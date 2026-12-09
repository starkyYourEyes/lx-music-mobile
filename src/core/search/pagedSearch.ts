import type { Source } from '@/store/search/music/state'

interface SearchState<Item> {
  sources: Source[]
  maxPages: Partial<Record<Source, number>>
  listInfos: Partial<Record<Source, { list: Item[], key: string | null, page: number, limit: number }>>
}

export function createPagedSearch<Item, Result>(
  state: SearchState<Item>,
  request: (source: LX.OnlineSource, text: string, page: number, limit: number) => Promise<Result>,
  save: (result: Result | Result[], page: number, text: string) => Item[],
) {
  let latest = 0
  return async(text: string, page: number, source: Source, refresh = false): Promise<Item[]> => {
    const id = ++latest
    if (!text) return []
    const info = state.listInfos[source]
    if (!info) throw new Error('source not found: ' + source)
    if (!refresh && info.key == text && (page == 1 || page == info.page)) return info.list

    let result: Result | Result[]
    if (source == 'all') {
      const sources = state.sources.filter((s): s is LX.OnlineSource => s != 'all' && (page == 1 || page <= (state.maxPages[s] ?? 0)))
      const responses = await Promise.allSettled(sources.map(async s => request(s, text, page, info.limit)))
      result = responses.flatMap(response => response.status == 'fulfilled' ? [response.value] : [])
      const failure = responses.find(response => response.status == 'rejected')
      if (!result.length && failure?.status == 'rejected') throw failure.reason
    } else {
      result = await request(source, text, page, info.limit)
    }
    if (id != latest) return []
    const list = save(result, page, text)
    info.key = text
    return list
  }
}
