import { useCallback, useRef, useState, type ReactNode } from 'react'
import { FlatList, StyleSheet, TouchableOpacity, useWindowDimensions, View, type ViewToken } from 'react-native'
import { CoverVisible, EmptyState, IconButton, PillButton, Refresh, SectionHeader, Shelf, Skeleton, font, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { LIST_IDS } from '@/config/constant'
import { setTempList } from '@/core/list'
import { playList } from '@/core/player/player'
import { useI18n } from '@/lang'
import type { ListInfoItem } from '@/store/songlist/state'
import { useTheme } from '@/store/theme/hook'
import { errorText } from '@/utils/errorText'
import { toast } from '@/utils/tools'
import PlaylistItem from './components/PlaylistRail'
import RadioCard from './components/RadioCard'
import SongItem from './components/SongSection'

export interface HomeSection {
  id: string
  title: string
  songs?: LX.Music.MusicInfo[]
  playlists?: ListInfoItem[]
  queueId?: string
  loading?: boolean
  error?: string
  onRefresh?: () => void
  onRadio?: () => void
  // 有 radio 时整栏显示成一张电台卡片（如 QQ 猜你喜欢），不显示横向列表
  radio?: { id: string, onStart: () => void }
  onSettings?: () => void
  /** Tells the platform that a recommended song was not wanted. */
  onFeedback?: (song: LX.Music.MusicInfo) => Promise<void>
}
/** Why the page has nothing to show, when no section could be loaded. */
export const homeFailure = (sections: HomeSection[], error?: string | null) => error ??
  (sections.every(section => section.error && !section.songs?.length && !section.playlists?.length) ? sections[0]?.error : undefined)
export const playSection = async(section: HomeSection, index: number) => {
  if (!section.songs?.length) return
  if (section.id == 'love') { await playList(LIST_IDS.LOVE, index); return }
  await setTempList(section.queueId ?? 'recommend_' + section.id, section.songs)
  await playList(LIST_IDS.TEMP, index)
}

type Entry = ListInfoItem | LX.Music.MusicInfo
const entryKey = (entry: Entry) => ('meta' in entry ? 'song:' : 'list:') + entry.source + ':' + entry.id
const viewabilityConfig = { itemVisiblePercentThreshold: 0 }
function useVisibleKeys() {
  const [visible, setVisible] = useState<Set<string>>(() => new Set())
  const onViewableItemsChanged = useCallback(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    setVisible(new Set(viewableItems.map(item => item.key)))
  }, [])
  return { visible, onViewableItemsChanged }
}

interface ContentProps {
  section: HomeSection
  componentId: string
  full?: boolean
  onOpen: (item: ListInfoItem) => void
  onShowAll?: () => void
  /** Width of the page, without the rail of the landscape layout. */
  width?: number
}

const songRows = 3
const nextColumnPeek = 48
/** Songs stand three in a column; the next column looks in from the right. */
export const songColumnWidth = (width: number) => Math.floor((width - nextColumnPeek) / Math.max(1, Math.floor(width / 330)))
export const songColumns = <T,>(songs: T[]) => Array.from({ length: Math.ceil(songs.length / songRows) }, (_, index) => songs.slice(index * songRows, (index + 1) * songRows))

function SectionContent({ section, componentId, full = false, onOpen, onShowAll, width = 0 }: ContentProps) {
  const t = useI18n()
  const theme = useTheme()
  const { visible, onViewableItemsChanged } = useVisibleKeys()
  const songs = section.songs ?? []
  const playlists = section.playlists ?? []
  const data: Entry[] = [...songs, ...playlists]
  const play = (index: number) => { void playSection(section, index).catch(error => { toast(errorText(error)) }) }
  const renderEntry = (item: Entry, index: number) => 'meta' in item
    ? <SongItem item={item} componentId={componentId} onPlay={() => { play(index) }} onFeedback={section.onFeedback} />
    : <PlaylistItem item={item} full={full} onOpen={onOpen} />
  const controls = <>
    {section.onRadio && <IconButton icon="waveform" accessibilityLabel={t('home_continuous')} onPress={section.onRadio} />}
    {section.onSettings && <IconButton quiet icon="slider" accessibilityLabel={t('ui_recommend_preferences')} onPress={section.onSettings} />}
  </>
  if (full) {
    return <>
      <View style={styles.toolbar}>
        {songs.length > 0 && <PillButton primary icon="play" label={t('play_all')} accessibilityLabel={t('play_all') + ' · ' + section.title} onPress={() => { play(0) }} />}
        <View style={styles.spacer} />
        {section.onRefresh && <IconButton quiet icon="available_updates" accessibilityLabel={t('ui_refresh_section', { title: section.title })}
          onPress={section.onRefresh} disabled={section.loading} />}
        {controls}
      </View>
      <FlatList data={data} keyExtractor={entryKey} extraData={visible} contentContainerStyle={styles.list}
        ListEmptyComponent={section.loading ? <>{Array.from({ length: 6 }, (_, index) => <Skeleton key={index} variant="row" />)}</>
          : <EmptyState icon={section.error ? 'warning' : 'album'} title={section.error ?? t('no_item')}
            action={section.onRefresh && { label: t('ui_retry'), onPress: section.onRefresh }} />}
        onViewableItemsChanged={onViewableItemsChanged} viewabilityConfig={viewabilityConfig}
        getItemLayout={(_, index) => ({ index, length: size.row, offset: index * size.row })}
        renderItem={({ item, index }) => <CoverVisible.Provider value={visible.has(entryKey(item))}>{renderEntry(item, index)}</CoverVisible.Provider>} />
    </>
  }
  let content
  if (!data.length) {
    content = section.loading ? <View style={styles.inset}><Skeleton variant="shelf" /></View>
      : <TouchableOpacity accessibilityRole="button" disabled={!section.onRefresh} style={[styles.inset, styles.message]} onPress={section.onRefresh}>
          <Text size={font.secondary} color={theme['c-text-sub']}>{section.error ?? t('no_item')}</Text>
          {section.error && section.onRefresh ? <Text size={font.secondary} color={theme['c-accent']}>{t('ui_retry')}</Text> : null}
        </TouchableOpacity>
  } else if (playlists.length) {
    content = <View style={{ paddingLeft: space.gutter }}>
      <Shelf data={data} itemWidth={size.shelfCard} keyExtractor={entryKey} renderItem={({ item, index }) => renderEntry(item, index)} />
    </View>
  } else {
    content = <Shelf snap gap={0} data={songColumns(songs)} itemWidth={songColumnWidth(width)} keyExtractor={column => entryKey(column[0])}
      renderItem={({ item, index }) => <>{item.map((song, row) => <View key={entryKey(song)}>{renderEntry(song, index * songRows + row)}</View>)}</>} />
  }
  return <>
    <SectionHeader title={section.title} onShowAll={onShowAll} onRefresh={section.onRefresh} loading={section.loading && data.length > 0}>
      {songs.length > 0 && <IconButton icon="play" accessibilityLabel={t('play_all') + ' · ' + section.title} onPress={() => { play(0) }} />}
      {controls}
    </SectionHeader>
    {content}
  </>
}

interface FeedProps {
  componentId: string
  sections: HomeSection[]
  selected?: string
  header: ReactNode
  refreshing: boolean
  onRefresh: () => void
  onOpen: ContentProps['onOpen']
  onShowAll: (section: HomeSection) => void
  offset: number
  saveOffset: (offset: number) => void
}
export function HomeFeed({ sections, componentId, header, refreshing, onRefresh, selected, onOpen, onShowAll, offset, saveOffset }: FeedProps) {
  const ref = useRef<FlatList<HomeSection>>(null)
  const initialOffset = useRef(offset)
  const restored = useRef(!offset)
  const { visible, onViewableItemsChanged } = useVisibleKeys()
  const [headerHeight, setHeaderHeight] = useState(0)
  const [headerVisible, setHeaderVisible] = useState(!offset)
  const [width, setWidth] = useState(useWindowDimensions().width)
  const viewportHeight = useRef(0)
  const contentHeight = useRef(0)
  const restore = () => {
    if (restored.current || !viewportHeight.current || !contentHeight.current) return
    const max = Math.max(0, contentHeight.current - viewportHeight.current)
    if (max + 1 < initialOffset.current && sections.some(section => section.loading)) return
    restored.current = true
    ref.current?.scrollToOffset({ offset: Math.min(initialOffset.current, max), animated: false })
  }
  if (selected) {
    const section = sections.find(item => item.id == selected)
    return section ? <SectionContent section={section} componentId={componentId} full onOpen={onOpen} /> : null
  }
  return <FlatList ref={ref} data={sections} keyExtractor={item => item.id} extraData={visible} showsVerticalScrollIndicator={false}
    onLayout={({ nativeEvent: { layout } }) => {
      viewportHeight.current = layout.height
      setWidth(layout.width)
      restore()
    }}
    ListHeaderComponent={<View onLayout={event => { setHeaderHeight(event.nativeEvent.layout.height) }}>
      <CoverVisible.Provider value={headerVisible}>{header}</CoverVisible.Provider>
    </View>}
    refreshControl={<Refresh refreshing={refreshing} onRefresh={onRefresh} />}
    initialNumToRender={4} windowSize={5} onViewableItemsChanged={onViewableItemsChanged} viewabilityConfig={viewabilityConfig}
    onContentSizeChange={(_, height) => { contentHeight.current = height; restore() }}
    onScrollBeginDrag={() => { restored.current = true }}
    onScroll={({ nativeEvent }) => {
      const offset = Math.max(0, nativeEvent.contentOffset.y)
      if (restored.current) saveOffset(offset)
      setHeaderVisible(offset < headerHeight || offset == 0)
    }} scrollEventThrottle={16}
    // 每栏按自己最高的卡片排版，栏底统一留 space.medium：下一栏标题行本身上方还有约 8dp，合起来和雷达歌单下方的间距一致
    renderItem={({ item }) => <View style={{ paddingBottom: space.medium }}>
      <CoverVisible.Provider value={visible.has(item.id)}>
        {item.radio
          ? <RadioCard title={item.title} radioId={item.radio.id} preview={item.songs?.[0]} loading={item.loading} error={item.error}
            onStart={item.radio.onStart} onRetry={item.onRefresh} />
          : <SectionContent section={item} componentId={componentId} width={width} onOpen={onOpen} onShowAll={() => { onShowAll(item) }} />}
      </CoverVisible.Provider>
    </View>} />
}

const styles = StyleSheet.create({
  toolbar: { minHeight: size.header, paddingHorizontal: space.gutter, flexDirection: 'row', alignItems: 'center', gap: space.small },
  spacer: { flex: 1 },
  list: { paddingBottom: space.large },
  inset: { paddingHorizontal: space.gutter },
  message: { minHeight: size.touch, flexDirection: 'row', alignItems: 'center', gap: space.small },
})
