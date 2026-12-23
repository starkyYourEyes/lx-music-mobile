import type { SearchType } from '@/store/search/state'
import type { OnlineListProps } from '@/components/OnlineList'
import MusicList from './MusicList'
import SonglistList from './SonglistList'
import type { SearchQuery } from './useSearchResults'

export default function List({ text, source, type, onSelecting }: SearchQuery & { type: SearchType, onSelecting: OnlineListProps['onSelecting'] }) {
  return type == 'songlist'
    ? <SonglistList text={text} source={source} />
    : <MusicList text={text} source={source} onSelecting={onSelecting} />
}
