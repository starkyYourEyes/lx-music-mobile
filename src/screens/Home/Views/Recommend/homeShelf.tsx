import { useCallback, useRef, useState, type ReactNode } from 'react'
import { FlatList, RefreshControl, View, useWindowDimensions, type ViewToken } from 'react-native'
import { CoverVisible, IconButton, SectionHeader, Shelf, font, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { homeShelfRowHeight, radioCardRowHeight } from '@/components/ui/cardLayout'
import { LIST_IDS } from '@/config/constant'
import { setTempList } from '@/core/list'
import { playList } from '@/core/player/player'
import { useI18n } from '@/lang'
import { useFontSize } from '@/store/common/hook'
import type { ListInfoItem } from '@/store/songlist/state'
import { useTheme } from '@/store/theme/hook'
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
  onFeedback?: (song: LX.Music.MusicInfo, dislike: boolean) => Promise<void>
}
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
}
function SectionContent({ section, componentId, full = false, onOpen, onShowAll }: ContentProps) {
  const t = useI18n()
  const theme = useTheme()
  const { visible, onViewableItemsChanged } = useVisibleKeys()
  const songs = section.songs ?? []
  const data: Entry[] = [...songs, ...(section.playlists ?? [])]
  const play = (index: number) => { void playSection(section, index).catch(error => { toast(String(error)) }) }
  const renderEntry = (item: Entry, index: number) => 'meta' in item
    ? <SongItem item={item} full={full} componentId={componentId} onPlay={() => { play(index) }} onFeedback={section.onFeedback} />
    : <PlaylistItem item={item} full={full} onOpen={onOpen} />
  const header = <View style={{ flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', paddingRight: space.small }}>
    {full ? section.onRefresh && <IconButton icon="available_updates" accessibilityLabel={t('ui_refresh_section', { title: section.title })}
      onPress={section.onRefresh} disabled={section.loading} />
      : <View style={{ flex: 1 }}><SectionHeader title={section.title} onShowAll={onShowAll} onRefresh={section.onRefresh} loading={section.loading} /></View>}
    {songs.length > 0 && <IconButton icon="play" accessibilityLabel={t('play_all') + ' · ' + section.title} onPress={() => { play(0) }} />}
    {section.onRadio && <IconButton icon="volume-higt" accessibilityLabel={t('home_continuous')} onPress={section.onRadio} />}
    {section.onSettings && <IconButton icon="setting" accessibilityLabel={t('ui_recommend_preferences')} onPress={section.onSettings} />}
  </View>
  const empty = <Text size={font.secondary} color={theme['c-text-sub']} style={{ margin: space.gutter }}>
    {section.error ?? t(section.loading ? 'recommend_loading' : 'no_item')}
  </Text>
  if (full) {
    return <>{header}<FlatList data={data} keyExtractor={entryKey} extraData={visible} ListEmptyComponent={empty}
    onViewableItemsChanged={onViewableItemsChanged} viewabilityConfig={viewabilityConfig}
    getItemLayout={(_, index) => ({ index, length: size.row, offset: index * size.row })}
    renderItem={({ item, index }) => <CoverVisible.Provider value={visible.has(entryKey(item))}>{renderEntry(item, index)}</CoverVisible.Provider>} /></>
  }
  return <>{header}{data.length ? <View style={{ paddingLeft: space.gutter }}>
    <Shelf data={data} itemWidth={size.shelfCard} keyExtractor={entryKey} renderItem={({ item, index }) => renderEntry(item, index)} />
  </View> : empty}</>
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
  const viewportHeight = useRef(0)
  const contentHeight = useRef(0)
  const restore = () => {
    if (restored.current || !viewportHeight.current || !contentHeight.current) return
    const max = Math.max(0, contentHeight.current - viewportHeight.current)
    if (max + 1 < initialOffset.current && sections.some(section => section.loading)) return
    restored.current = true
    ref.current?.scrollToOffset({ offset: Math.min(initialOffset.current, max), animated: false })
  }
  const scale = useFontSize() * useWindowDimensions().fontScale
  const rowHeight = (section: HomeSection) => {
    if (section.radio) return radioCardRowHeight(scale)
    if (section.playlists?.length) return homeShelfRowHeight(scale)
    return section.songs?.length ? homeShelfRowHeight(scale, 1) : size.touch * 2 + space.gutter
  }
  if (selected) {
    const section = sections.find(item => item.id == selected)
    return section ? <SectionContent section={section} componentId={componentId} full onOpen={onOpen} /> : null
  }
  return <FlatList ref={ref} data={sections} keyExtractor={item => item.id} extraData={visible} showsVerticalScrollIndicator={false}
    onLayout={event => { viewportHeight.current = event.nativeEvent.layout.height; restore() }}
    ListHeaderComponent={<View onLayout={event => { setHeaderHeight(event.nativeEvent.layout.height) }}>
      <CoverVisible.Provider value={headerVisible}>{header}</CoverVisible.Provider>
    </View>}
    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    initialNumToRender={4} windowSize={5} onViewableItemsChanged={onViewableItemsChanged} viewabilityConfig={viewabilityConfig}
    getItemLayout={(_, index) => ({ index, length: rowHeight(sections[index]), offset: sections.slice(0, index).reduce((y, section) => y + rowHeight(section), headerHeight) })}
    onContentSizeChange={(_, height) => { contentHeight.current = height; restore() }}
    onScrollBeginDrag={() => { restored.current = true }}
    onScroll={({ nativeEvent }) => {
      const offset = Math.max(0, nativeEvent.contentOffset.y)
      if (restored.current) saveOffset(offset)
      setHeaderVisible(offset < headerHeight || offset == 0)
    }} scrollEventThrottle={16}
    renderItem={({ item }) => <View style={{ height: rowHeight(item) }}>
      <CoverVisible.Provider value={visible.has(item.id)}>
        {item.radio
          ? <RadioCard title={item.title} radioId={item.radio.id} preview={item.songs?.[0]} loading={item.loading} error={item.error}
            onStart={item.radio.onStart} onRetry={item.onRefresh} />
          : <SectionContent section={item} componentId={componentId} onOpen={onOpen} onShowAll={() => { onShowAll(item) }} />}
      </CoverVisible.Provider>
    </View>} />
}
