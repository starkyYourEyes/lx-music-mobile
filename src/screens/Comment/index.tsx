import { useCallback, useEffect, useRef, useState } from 'react'
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'
import PagerView from 'react-native-pager-view'
import PageContent from '@/components/PageContent'
import MiniPlayer from '@/components/player/PlayerBar'
import { IconButton, font, radius, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { COMPONENT_IDS } from '@/config/constant'
import { setComponentId } from '@/core/common'
import { createPlayerMusicIdentity, getTargetMusicInfo } from '@/core/player/helpers'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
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
  const theme = useTheme()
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
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {online && tabs.map(({ id, label }, index) => <TouchableOpacity key={id} accessibilityRole="tab"
          accessibilityLabel={label} accessibilityState={{ selected: active == id }} onPress={() => { pager.current?.setPage(index) }}
          style={[styles.chip, { backgroundColor: theme[active == id ? 'c-accent' : 'c-surface-2'] }]}>
          <Text size={font.secondary} color={theme[active == id ? 'c-on-accent' : 'c-text']}>{label}</Text>
        </TouchableOpacity>)}
      </ScrollView>
      <IconButton icon="available_updates" accessibilityLabel={t('comment_switch_current')} onPress={switchSong} />
    </View>
    {online
      ? <PagerView ref={pager} key={createPlayerMusicIdentity(online)} style={styles.spacer} initialPage={active == 'hot' ? 0 : 1}
          onPageSelected={({ nativeEvent }) => { select(nativeEvent.position == 0 ? 'hot' : 'new') }}>
          {(['hot', 'new'] as const).map(tab => <View key={tab} collapsable={false} style={styles.spacer}>
            {visited[tab] && <List active={active == tab} tab={tab} musicInfo={online} onUpdateTotal={updateTotal} />}
          </View>)}
        </PagerView>
      : <View style={styles.empty}><Text size={font.title}>{t('comment_not support')}</Text></View>}
    <MiniPlayer componentId={componentId} />
  </PageContent>
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.gutter, paddingVertical: space.small },
  chips: { gap: space.small },
  chip: { minHeight: size.touch, minWidth: size.touch, paddingHorizontal: space.gutter, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  spacer: { flex: 1 },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: space.gutter },
})
