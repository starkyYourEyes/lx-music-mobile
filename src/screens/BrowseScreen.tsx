import { useRef } from 'react'
import { IconButton } from '@/components/ui/IconButton'
import { COMPONENT_IDS } from '@/config/constant'
import { useI18n } from '@/lang'
import { type BrowseParams } from '@/navigation/navigation'
import Leaderboard from './Home/Views/Leaderboard'
import SongList, { type SongListType } from './Home/Views/SongList'
import StackPage from './StackPage'

export default function BrowseScreen({ componentId, kind, source, tagId }: BrowseParams & { componentId: string }) {
  const t = useI18n()
  const songList = useRef<SongListType>(null)
  return <StackPage componentId={componentId} name={COMPONENT_IDS.browse} title={t(kind == 'leaderboard' ? 'nav_top' : 'ui_browse_songlists')}
    right={kind == 'songlist' && <IconButton icon="dots-vertical" accessibilityLabel={t('ui_open_menu')} onPress={() => { songList.current?.showMenu() }} />}>
    {kind == 'leaderboard' ? <Leaderboard componentId={componentId} initialSource={source} /> : <SongList ref={songList} componentId={componentId} initialSource={source} initialTag={tagId} />}
  </StackPage>
}
