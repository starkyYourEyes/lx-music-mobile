import { COMPONENT_IDS } from '@/config/constant'
import { useI18n } from '@/lang'
import { type BrowseParams } from '@/navigation/navigation'
import Leaderboard from './Home/Views/Leaderboard'
import SongList from './Home/Views/SongList'
import StackPage from './StackPage'

export default function BrowseScreen({ componentId, kind, source, tagId }: BrowseParams & { componentId: string }) {
  const t = useI18n()
  return <StackPage componentId={componentId} name={COMPONENT_IDS.browse} title={t(kind == 'leaderboard' ? 'nav_top' : 'ui_browse_songlists')}>
    {kind == 'leaderboard' ? <Leaderboard initialSource={source} /> : <SongList initialSource={source} initialTag={tagId} />}
  </StackPage>
}
