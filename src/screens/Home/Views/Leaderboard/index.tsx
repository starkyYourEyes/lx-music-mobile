import { useEffect, useState } from 'react'
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useSourceListI18n } from '@/components/SourceSelector'
import { ActionSheet, BrowseTile, ChipBar, EmptyState, radius, space } from '@/components/ui'
import { browseTileHeight } from '@/components/ui/cardLayout'
import { getBoardsList } from '@/core/leaderboard'
import { navigations } from '@/navigation'
import { useI18n } from '@/lang'
import { useFontSize } from '@/store/common/hook'
import boardState, { type BoardItem } from '@/store/leaderboard/state'
import { useTheme } from '@/store/theme/hook'
import { getLeaderboardSetting, saveLeaderboardSetting } from '@/utils/data'
import { toast } from '@/utils/tools'
import { tileColor } from '../Search/browseTiles'
import { handleCollect, handlePlay } from './listAction'

export default function Leaderboard({ initialSource, componentId }: { initialSource?: LX.OnlineSource, componentId: string }) {
  const t = useI18n()
  const theme = useTheme()
  const { width, height, fontScale } = useWindowDimensions()
  const columns = width > height ? 4 : 2
  const rowHeight = browseTileHeight(useFontSize() * fontScale) + space.small
  const [source, setSource] = useState(initialSource)
  const [boards, setBoards] = useState<BoardItem[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [retry, setRetry] = useState(0)
  const [headerHeight, setHeaderHeight] = useState(0)
  const platforms = useSourceListI18n(boardState.sources)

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
  const cell = [styles.cell, { width: `${100 / columns}%` as const, height: rowHeight }]
  const empty = status == 'error'
    ? <EmptyState icon="warning" title={t('ui_load_failed')} action={{ label: t('ui_retry'), onPress: () => { setRetry(retry + 1) } }} />
    : status == 'ready' ? <EmptyState icon="leaderboard" title={t('no_item')} />
      : <View style={styles.placeholders}>
          {Array.from({ length: 4 * columns }, (_, index) => <View key={index} style={cell}><View style={[styles.placeholder, { backgroundColor: theme['c-surface-1'] }]} /></View>)}
        </View>
  return <FlatList key={source + columns} data={boards} numColumns={columns} contentContainerStyle={styles.grid} columnWrapperStyle={styles.columns}
    keyExtractor={item => item.id} getItemLayout={(_, index) => ({ length: rowHeight, offset: headerHeight + rowHeight * index, index })}
    ListHeaderComponent={<View style={styles.filters} onLayout={event => { setHeaderHeight(event.nativeEvent.layout.height) }}>
      <ChipBar items={platforms.map(({ label, action }) => ({ label, id: action }))} value={source} onChange={id => {
        const next = boardState.sources.find(item => item == id)
        if (!next) return
        setBoards([])
        setSource(next)
        void saveLeaderboardSetting({ source: next })
      }} />
    </View>}
    ListEmptyComponent={empty}
    renderItem={({ item, index }) => <View style={cell}>
      <BrowseTile title={item.name} color={tileColor(index)} icon="leaderboard" onPress={() => { openBoard(item) }} onLongPress={() => { showActions(item) }}
        more={{ label: t('ui_playlist_more') + ' · ' + item.name, onPress: () => { showActions(item) } }} />
    </View>} />
}

const styles = StyleSheet.create({
  filters: { paddingBottom: space.small },
  grid: { paddingBottom: space.gutter },
  columns: { paddingHorizontal: space.medium },
  cell: { paddingHorizontal: space.tiny, paddingBottom: space.small },
  placeholders: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: space.medium },
  placeholder: { flex: 1, borderRadius: radius.coverLarge },
})
