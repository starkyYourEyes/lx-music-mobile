import { useEffect, useState } from 'react'
import { FlatList, StyleSheet, TouchableOpacity, useWindowDimensions, View } from 'react-native'
import { ActionSheet, IconButton, font, radius, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { textBlockHeight } from '@/components/ui/cardLayout'
import { Icon } from '@/components/common/Icon'
import { getBoardsList } from '@/core/leaderboard'
import { navigations } from '@/navigation'
import { useI18n } from '@/lang'
import { useFontSize } from '@/store/common/hook'
import boardState, { type BoardItem } from '@/store/leaderboard/state'
import { useTheme } from '@/store/theme/hook'
import { getLeaderboardSetting, saveLeaderboardSetting } from '@/utils/data'
import { toast } from '@/utils/tools'
import PlatformBar from '../SongList/components/PlatformBar'
import { handleCollect, handlePlay } from './listAction'

export default function Leaderboard({ initialSource, componentId }: { initialSource?: LX.OnlineSource, componentId: string }) {
  const t = useI18n()
  const theme = useTheme()
  const scale = useFontSize() * useWindowDimensions().fontScale
  const cardHeight = Math.max(size.tile, size.iconLarge + 2 * space.medium + textBlockHeight(font.title, 2, scale))
  const rowHeight = cardHeight + space.medium
  const [source, setSource] = useState(initialSource)
  const [boards, setBoards] = useState<BoardItem[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [retry, setRetry] = useState(0)
  const [headerHeight, setHeaderHeight] = useState(0)

  useEffect(() => {
    if (initialSource) return
    let active = true
    void getLeaderboardSetting().then(saved => { if (active) setSource(saved.source) })
    return () => { active = false }
  }, [initialSource])

  useEffect(() => {
    if (!source) return
    let active = true
    setBoards([])
    setStatus('loading')
    void getBoardsList(source).then(list => {
      if (!active) return
      setBoards(list)
      setStatus('ready')
    }).catch(() => { if (active) setStatus('error') })
    return () => { active = false }
  }, [source, retry])

  if (!source) return null
  const openBoard = (item: BoardItem) => {
    void saveLeaderboardSetting({ source, boardId: item.id })
    navigations.pushSonglistDetailScreen(componentId, { id: item.id, name: item.name, source, author: '' }, 'leaderboard')
  }
  const showActions = (item: BoardItem) => {
    void ActionSheet.show({
      header: { title: item.name },
      items: [
        { id: 'play', label: t('play'), icon: 'play' },
        { id: 'collect', label: t('collect_toplist'), icon: 'love' },
      ],
      onSelect: action => {
        const operation = action == 'play' ? handlePlay(item.id) : handleCollect(item.id, item.name, source)
        void operation.catch(() => { toast(t('load_failed')) })
      },
    })
  }
  return <View style={styles.page}>
    <FlatList key={source} data={boards} numColumns={2} contentContainerStyle={styles.grid} columnWrapperStyle={styles.columns}
      keyExtractor={item => item.id} getItemLayout={(_, index) => ({ length: rowHeight, offset: headerHeight + rowHeight * index, index })}
      ListHeaderComponent={<View style={styles.filters} onLayout={event => { setHeaderHeight(event.nativeEvent.layout.height) }}>
        <PlatformBar sources={boardState.sources} value={source} onChange={next => {
          setBoards([])
          setSource(next)
          void saveLeaderboardSetting({ source: next })
        }} />
      </View>}
      ListEmptyComponent={<TouchableOpacity style={styles.status} disabled={status != 'error'}
        accessibilityRole={status == 'error' ? 'button' : 'text'} onPress={() => { setRetry(retry + 1) }}>
        <Text size={font.secondary} color={theme[status == 'error' ? 'c-accent' : 'c-text-sub']}>{t(status == 'error' ? 'list_error' : status == 'loading' ? 'list_loading' : 'no_item')}</Text>
      </TouchableOpacity>}
      renderItem={({ item }) => <View style={[styles.cell, { height: rowHeight }]}>
        <View style={[styles.card, { backgroundColor: theme['c-surface-1'] }]}>
          <TouchableOpacity style={styles.body} accessibilityRole="button" accessibilityLabel={item.name}
            onPress={() => { openBoard(item) }} onLongPress={() => { showActions(item) }}>
            <Icon name="leaderboard" rawSize={size.iconLarge} color={theme['c-accent']} />
            <Text size={font.title} numberOfLines={2} color={theme['c-text']} style={styles.title}>{item.name}</Text>
          </TouchableOpacity>
          <View style={styles.menu}><IconButton icon="dots-vertical" accessibilityLabel={t('ui_playlist_more') + ' · ' + item.name}
            onPress={() => { showActions(item) }} /></View>
        </View>
      </View>} />
  </View>
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  filters: { gap: space.small, paddingVertical: space.small },
  grid: { paddingBottom: space.gutter },
  columns: { paddingHorizontal: space.medium },
  cell: { width: '50%', paddingHorizontal: space.small / 2, paddingBottom: space.medium },
  card: { flex: 1, borderRadius: radius.card, overflow: 'hidden' },
  body: { flex: 1, justifyContent: 'space-between', padding: space.medium },
  title: { fontWeight: font.bold },
  menu: { position: 'absolute', right: 0, top: 0 },
  status: { alignItems: 'center', justifyContent: 'center', minHeight: size.touch },
})
