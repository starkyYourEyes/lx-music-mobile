import { search } from '@/core/search/songlist'
import Songlist, { type SonglistType } from '@/screens/Home/Views/SongList/components/Songlist'
import commonState from '@/store/common/state'
import state, { type ListInfoItem } from '@/store/search/songlist/state'
import { useSearchResults, type SearchQuery, type SearchResults } from './useSearchResults'

const results: SearchResults<ListInfoItem, SonglistType> = {
  search,
  listInfos: state.listInfos,
  setList: (view, list, _append, showSource) => { view.setList(list, showSource) },
}

export default function SonglistList(query: SearchQuery) {
  const props = useSearchResults(query, results)
  return <Songlist {...props} layout="rows" componentId={commonState.componentIds.home!} />
}
