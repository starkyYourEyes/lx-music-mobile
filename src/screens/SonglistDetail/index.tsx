import ListDetail from '../ListDetail'
import type { ListInfoItem } from '@/store/songlist/state'

export default function SonglistDetail({ componentId, info }: { componentId: string, info: ListInfoItem & { kind?: 'leaderboard' } }) {
  return <ListDetail componentId={componentId} params={info.kind == 'leaderboard'
    ? { kind: 'leaderboard', boardId: info.id, source: info.source, info }
    : { kind: 'online', id: info.id, source: info.source, info }} />
}
