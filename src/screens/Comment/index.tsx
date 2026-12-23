import { useCallback, useEffect, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import PagerView from 'react-native-pager-view'
import PageContent from '@/components/PageContent'
import MiniPlayer from '@/components/player/PlayerBar'
import { ChipBar, EmptyState, IconButton, space } from '@/components/ui'
import { COMPONENT_IDS } from '@/config/constant'
import { setComponentId } from '@/core/common'
import { createPlayerMusicIdentity, getTargetMusicInfo } from '@/core/player/helpers'
import { useI18n } from '@/lang'
import playerState from '@/store/player/state'
import music from '@/utils/musicSdk'
import { toast } from '@/utils/tools'
import Header from './components/Header'
import List from './components/List'

type Tab = 'hot' | 'new'
const readCurrentSong = () => {
  const current = playerState.playMusicInfo.musicInfo
  return current && getTargetMusicInfo(current)
}

export default function Comments({ componentId }: { componentId: string }) {
  const t = useI18n()
  const pager = useRef<PagerView>(null)
  const [song, setSong] = useState(readCurrentSong)
  const [active, setActive] = useState<Tab>('hot')
  const [visited, setVisited] = useState({ hot: true, new: false })
  const [total, setTotal] = useState<{ hot?: number, new?: number }>({})
  const updateTotal = useCallback((tab: Tab, count: number) => { setTotal(prev => ({ ...prev, [tab]: count })) }, [])
  const select = (tab: Tab) => {
    setActive(tab)
    setVisited(prev => prev[tab] ? prev : { ...prev, [tab]: true })
  }

  useEffect(() => { setComponentId(COMPONENT_IDS.comment, componentId) }, [componentId])
  const switchSong = () => {
    const current = readCurrentSong()
    if (!current) return
    if (createPlayerMusicIdentity(current) == createPlayerMusicIdentity(song)) {
      toast(t('comment_refresh', { name: current.name }))
      return
    }
    setTotal({})
    setVisited({ hot: active == 'hot', new: active == 'new' })
    setSong(current)
  }
  const online = song && song.source != 'local' && song.source != 'webdav' && music[song.source]?.comment ? song : null
  const tabs = (['hot', 'new'] as const).map(id => ({
    id, label: t(id == 'hot' ? 'comment_tab_hot' : 'comment_tab_new', { total: total[id] == null ? '' : '(' + total[id] + ')' }).trim(),
  }))

  return <PageContent>
    <Header componentId={componentId} musicInfo={song} />
    <View style={styles.tabs}>
      <View style={styles.spacer}>
        {online && <ChipBar items={tabs} value={active} onChange={id => { if (id) pager.current?.setPage(id == 'hot' ? 0 : 1) }} />}
      </View>
      <IconButton icon="available_updates" accessibilityLabel={t('comment_switch_current')} onPress={switchSong} />
    </View>
    {online
      ? <PagerView ref={pager} key={createPlayerMusicIdentity(online)} style={styles.spacer} initialPage={active == 'hot' ? 0 : 1}
          onPageSelected={({ nativeEvent }) => { select(nativeEvent.position == 0 ? 'hot' : 'new') }}>
          {(['hot', 'new'] as const).map(tab => <View key={tab} collapsable={false} style={styles.spacer}>
            {visited[tab] && <List active={active == tab} tab={tab} musicInfo={online} onUpdateTotal={updateTotal} />}
          </View>)}
        </PagerView>
      : <View style={[styles.spacer, styles.empty]}><EmptyState icon="comment" title={t('comment_not support')} /></View>}
    <MiniPlayer componentId={componentId} />
  </PageContent>
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', alignItems: 'center', paddingRight: space.small },
  spacer: { flex: 1 },
  empty: { justifyContent: 'center' },
})
