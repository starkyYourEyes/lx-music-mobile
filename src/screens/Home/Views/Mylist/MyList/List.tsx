import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import { FlatList, Pressable, StyleSheet, UIManager, useWindowDimensions, View, type GestureResponderEvent, type ViewToken } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { Cover } from '@/components/ui/Cover'
import { EmptyState, IconArt, IconButton, font, radius, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { useFontSize } from '@/store/common/hook'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import { getListPosition, saveListPosition } from '@/utils/data'
import { LIST_SCROLL_POSITION_KEY } from '@/config/constant'
import { getLibraryGridLayout } from '../libraryLayout'

export interface Entry {
  id: string
  name: string
  cover?: string
  subtitle?: string
  /** Lists that never have a cover of their own. */
  art?: 'love' | 'recent' | 'cloud'
  /** The player goes through this list. */
  current?: boolean
  group?: LX.List.UserListGroup
  onPress: () => void
  onMore?: () => void
}
export interface Section {
  id: string
  heading?: ReactElement
  entries: Entry[]
}

interface Row {
  id: string
  entries: Entry[]
  heading?: ReactElement
  offset: number
  length: number
}

interface Props {
  sections: Section[]
  grid: boolean
  landscape: boolean
  header: ReactElement
  scrollKey: string
  /** The list shows what a search has found. */
  searching: boolean
  onDrop?: (from: string, to: string) => void
  onVisible?: (ids: string[]) => void
}

/**
 * Keeps the touch for the row that was picked up. The pager around the tabs takes every touch that moves
 * more than 8 dp, up and down as well, and the row would be dropped at once. React Native gives the touch
 * back when the finger is lifted.
 */
const holdTouch = ({ nativeEvent }: GestureResponderEvent) => {
  (UIManager as unknown as { setJSResponder: (tag: number, blockNative: boolean) => void }).setJSResponder(Number(nativeEvent.target), true)
}

const artIcons = { love: 'love-fill', recent: 'music_time', cloud: 'cloud' }
const Artwork = ({ item, side, visible }: { item: Entry, side: number, visible: boolean }) => item.art && !item.cover
  ? <IconArt icon={artIcons[item.art]} size={side} accent={item.art == 'love'} />
  : <Cover uri={visible ? item.cover : undefined} size={side} />

export default function LibraryList({ sections, grid, landscape, header, scrollKey, searching, onDrop, onVisible }: Props) {
  const t = useI18n()
  const theme = useTheme()
  const list = useRef<FlatList<Row>>(null)
  const [listSize, setListSize] = useState({ width: 0, height: 0 })
  const [headerHeight, setHeaderHeight] = useState(0)
  const [visible, setVisible] = useState<Set<string>>(new Set())
  const notifyVisible = useRef(onVisible)
  notifyVisible.current = onVisible
  const viewability = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    const ids = viewableItems.flatMap(token => (token.item as Row).entries.map(item => item.id))
    setVisible(new Set(ids))
    notifyVisible.current?.(ids)
  })
  const appFont = useFontSize()
  const { fontScale } = useWindowDimensions()
  let firstRowTop = headerHeight
  if (grid && landscape) {
    for (const section of sections) {
      if (section.heading) firstRowTop += size.touch
      if (section.entries.length) break
    }
  }
  const { columns, side, rowHeight } = grid
    ? getLibraryGridLayout(listSize.width, listSize.height - firstRowTop, landscape, appFont * fontScale)
    : { columns: 1, side: size.cover, rowHeight: size.row }
  const rows = useMemo(() => {
    const rows: Row[] = []
    let offset = 0
    let row: Row | undefined
    for (const section of sections) {
      if (section.heading) {
        row = undefined
        rows.push({ id: 'heading:' + section.id, entries: [], heading: section.heading, offset, length: size.touch })
        offset += size.touch
      }
      for (const entry of section.entries) {
        if (!row || row.entries.length == columns) {
          row = { id: JSON.stringify([section.id, entry.id]), entries: [], offset, length: rowHeight }
          rows.push(row)
          offset += rowHeight
        }
        row.entries.push(entry)
      }
    }
    return rows
  }, [sections, columns, rowHeight])

  // Restore after both storage and the native list have measured their content.
  const positionKey = scrollKey == 'all' && !grid ? LIST_SCROLL_POSITION_KEY : LIST_SCROLL_POSITION_KEY + ':' + scrollKey + (grid ? ':grid' : ':list')
  const pendingOffset = useRef<number>()
  const contentHeight = useRef(0)
  const viewport = useRef(0)
  const interacted = useRef(false)
  const restore = useCallback(() => {
    if (interacted.current || pendingOffset.current == null || !viewport.current || !contentHeight.current) return
    const max = Math.max(0, contentHeight.current - viewport.current)
    const offset = Math.min(pendingOffset.current, max)
    if (offset > 0) list.current?.scrollToOffset({ offset, animated: false })
    if (offset == pendingOffset.current) pendingOffset.current = undefined
  }, [])
  useEffect(() => {
    let active = true
    void getListPosition(positionKey).then(offset => {
      if (!active) return
      pendingOffset.current = offset
      restore()
    })
    return () => { active = false }
  }, [positionKey, restore])

  const drag = useRef<{ item: Entry, x: number, y: number, row: number, col: number, target?: Entry, moved: boolean }>()
  const [highlight, setHighlight] = useState('')
  const move = ({ nativeEvent }: GestureResponderEvent) => {
    const current = drag.current
    if (!current) return
    const dx = nativeEvent.pageX - current.x
    const dy = nativeEvent.pageY - current.y
    if (Math.abs(dx) + Math.abs(dy) > 12) current.moved = true
    const index = current.row + Math.round(dy / rowHeight)
    const column = grid ? Math.max(0, Math.min(columns - 1, current.col + Math.round(dx / (side + space.medium)))) : 0
    const target = rows[index]?.entries[column]
    current.target = target?.group === current.item.group ? target : undefined
    setHighlight(current.target?.id ?? current.item.id)
  }
  const finish = (cancelled: boolean) => {
    const current = drag.current
    if (!current) return
    drag.current = undefined
    setHighlight('')
    if (cancelled) return
    if (!current.moved) current.item.onMore?.()
    else if (current.target && current.target.id != current.item.id) onDrop?.(current.item.id, current.target.id)
  }

  const renderEntry = (item: Entry, row: number, col: number) => {
    const { subtitle } = item
    const more = item.onMore && <IconButton quiet icon="dots-vertical" accessibilityLabel={t('ui_playlist_more') + ' · ' + item.name} onPress={item.onMore} />
    return <View key={item.id} collapsable={false} style={[styles.cell, grid && { flex: 0, flexBasis: side },
      highlight == item.id && { backgroundColor: theme['c-surface-2'] }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={[item.name, subtitle, item.current && t('phase1_queue_current')].filter(Boolean).join(' · ')}
        style={[styles.main, grid && styles.gridMain]} onPress={item.onPress}
        onLongPress={!item.onMore ? undefined : event => {
          if (!onDrop || !item.group) {
            item.onMore?.()
            return
          }
          holdTouch(event)
          drag.current = { item, x: event.nativeEvent.pageX, y: event.nativeEvent.pageY, row, col, moved: false }
          setHighlight(item.id)
        }}>
        <Artwork item={item} side={side} visible={visible.has(item.id)} />
        <View style={[styles.labels, grid && { justifyContent: 'flex-start', alignSelf: 'stretch', paddingRight: more ? size.touch : 0 }]}>
          <Text numberOfLines={grid ? 2 : 1} size={grid ? font.card : font.title} style={item.current && styles.current} color={theme[item.current ? 'c-accent' : 'c-text']}>{item.name}</Text>
          {subtitle ? <View style={styles.detail}>
            {item.current && <Icon name="playing" rawSize={size.iconSmall} color={theme['c-accent']} />}
            <Text style={styles.subtitle} numberOfLines={1} size={grid ? font.caption : font.secondary} color={theme['c-text-sub']}>{subtitle}</Text>
          </View> : null}
        </View>
      </Pressable>
      {grid && more ? <View style={[styles.gridMore, { top: space.tiny + side + space.small }]}>{more}</View> : more}
    </View>
  }

  return <View style={styles.page} onLayout={({ nativeEvent: { layout } }) => {
    viewport.current = layout.height
    setListSize({ width: layout.width, height: layout.height })
    restore()
  }}
    onTouchMove={move} onTouchEnd={() => { finish(false) }} onTouchCancel={() => { finish(true) }}>
    <FlatList ref={list} data={rows} keyExtractor={row => row.id} scrollEnabled={!highlight}
      keyboardShouldPersistTaps="handled" onViewableItemsChanged={viewability.current}
      onContentSizeChange={(_, height) => {
        contentHeight.current = height
        restore()
      }}
      onScrollBeginDrag={() => { interacted.current = true }}
      onScroll={e => { if (interacted.current) void saveListPosition(positionKey, e.nativeEvent.contentOffset.y) }}
      getItemLayout={(_, index) => ({ index, length: rows[index].length, offset: headerHeight + rows[index].offset })}
      ListHeaderComponent={<View onLayout={e => { setHeaderHeight(e.nativeEvent.layout.height) }}>{header}</View>}
      ListEmptyComponent={<EmptyState title={t(searching ? 'search_empty' : 'no_item')} icon={searching ? 'search-2' : 'music-folder'} />} contentContainerStyle={styles.list}
      renderItem={({ item, index }) => item.heading ?? <View style={[styles.row, { height: item.length }]}>{item.entries.map((entry, col) => renderEntry(entry, index, col))}</View>} />
  </View>
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  list: { paddingBottom: space.large },
  row: { flexDirection: 'row', paddingLeft: space.gutter, paddingRight: space.gutter, gap: space.medium },
  cell: { flex: 1, flexDirection: 'row', alignItems: 'center', minWidth: 0, borderRadius: radius.card },
  main: { flex: 1, alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: space.medium },
  gridMain: { flexDirection: 'column', paddingTop: space.tiny, alignItems: 'flex-start', gap: space.small },
  gridMore: { position: 'absolute', right: 0 },
  labels: { flex: 1, minWidth: 0, justifyContent: 'center' },
  current: { fontWeight: font.medium },
  detail: { flexDirection: 'row', alignItems: 'center', gap: space.tiny },
  subtitle: { flexShrink: 1 },
})
