import OnlineList, { type OnlineListProps, type OnlineListType } from '@/components/OnlineList'
import { search } from '@/core/search/music'
import state from '@/store/search/music/state'
import { useSearchResults, type SearchQuery, type SearchResults } from './useSearchResults'

const results: SearchResults<LX.Music.MusicInfoOnline, OnlineListType> = {
  search,
  listInfos: state.listInfos,
  setList: (view, list, append, showSource) => { view.setList(list, append, showSource) },
}

export default function MusicList({ onSelecting, ...query }: SearchQuery & { onSelecting: OnlineListProps['onSelecting'] }) {
  const props = useSearchResults(query, results)
  return <OnlineList {...props} searchResults checkHomePagerIdle onSelecting={onSelecting} />
}
