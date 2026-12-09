import type { SearchType } from '@/store/search/state'
import MusicList from './MusicList'
import SonglistList from './SonglistList'
import type { SearchQuery } from './useSearchResults'

export default function List({ text, source, type }: SearchQuery & { type: SearchType }) {
  return type == 'songlist'
    ? <SonglistList text={text} source={source} />
    : <MusicList text={text} source={source} />
}
