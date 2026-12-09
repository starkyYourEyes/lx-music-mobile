import { useEffect } from 'react'

import MusicList from './MusicList'
import PageContent from '@/components/PageContent'
import StatusBar from '@/components/common/StatusBar'
import { setComponentId } from '@/core/common'
import { COMPONENT_IDS } from '@/config/constant'
import { type ListInfoItem } from '@/store/songlist/state'
import MiniPlayer from '@/components/player/PlayerBar'
import { ListInfoContext } from './state'
import { rememberList } from '@/store/recommend/recentLists'


export default ({ componentId, info }: { componentId: string, info: ListInfoItem }) => {
  useEffect(() => { setComponentId(COMPONENT_IDS.songlistDetail, componentId) }, [componentId])
  // Recently opened playlists feed the home quick grid.
  useEffect(() => { rememberList(info) }, [info])

  return (
    <PageContent>
      <StatusBar />
      <ListInfoContext.Provider value={info}>
        <MusicList componentId={componentId} />
      </ListInfoContext.Provider>
      <MiniPlayer componentId={componentId} />
    </PageContent>
  )
}

// const styles = createStyle({
//   container: {
//     width: '100%',
//     flex: 1,
//     flexDirection: 'row',
//     borderTopWidth: BorderWidths.normal,
//   },
//   content: {
//     flex: 1,
//   },
// })
