import searchMusicState from '@/store/search/music/state'
import searchMusicActions, { type SearchResult } from '@/store/search/music/action'
import musicSdk from '@/utils/musicSdk'
import { createPagedSearch } from './pagedSearch'

export const setSource: typeof searchMusicActions['setSource'] = (source) => {
  searchMusicActions.setSource(source)
}
export const setSearchText: typeof searchMusicActions['setSearchText'] = (text) => {
  searchMusicActions.setSearchText(text)
}
export const setListInfo: typeof searchMusicActions.setListInfo = (result, page, text) => {
  return searchMusicActions.setListInfo(result, page, text)
}

export const clearListInfo: typeof searchMusicActions.clearListInfo = (source) => {
  searchMusicActions.clearListInfo(source)
}

export const search = createPagedSearch<LX.Music.MusicInfoOnline, SearchResult>(
  searchMusicState,
  async(source, text, page, limit) => musicSdk[source].musicSearch.search(text, page, limit) as Promise<SearchResult>,
  setListInfo,
)
