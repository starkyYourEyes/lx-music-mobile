import { forwardRef, useCallback, useImperativeHandle, useRef, useState, type ReactElement } from 'react'
import { FlatList, StyleSheet, TouchableOpacity, useWindowDimensions, View, type ViewToken } from 'react-native'
import { CoverCard, CoverVisible, EmptyState, PlaylistRow, Refresh, Skeleton, font, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { coverCardLabelHeight } from '@/components/ui/cardLayout'
import { useI18n } from '@/lang'
import { NAV_SHEAR_NATIVE_IDS } from '@/config/constant'
import { useFontSize } from '@/store/common/hook'
import { useSettingValue } from '@/store/setting/hook'
import { type ListInfoItem } from '@/store/songlist/state'
import { useTheme } from '@/store/theme/hook'
import { useLayout } from '@/utils/hooks'

export interface ListProps {
  layout?: 'grid' | 'rows'
  header?: ReactElement
  onRefresh: () => void
  onLoadMore: () => void
  onOpenDetail: (item: ListInfoItem) => void
}
export type Status = 'loading' | 'refreshing' | 'end' | 'error' | 'idle'

export interface ListType {
  setList: (list: ListInfoItem[], showSource?: boolean) => void
  setStatus: (val: Status) => void
}

const keyFor = (item: ListInfoItem) => item.source + '__' + item.id
const visibility = { itemVisiblePercentThreshold: 0 }

export default forwardRef<ListType, ListProps>(({ layout = 'grid', header, onRefresh, onLoadMore, onOpenDetail }, ref) => {
  const [items, setItems] = useState<ListInfoItem[]>([])
  const [showSource, setShowSource] = useState(false)
  const [status, setStatus] = useState<Status>('loading')
  const statusRef = useRef<Status>('loading')
  const [visible, setVisible] = useState<Set<string>>(() => new Set())
  const onViewableItemsChanged = useCallback(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    setVisible(new Set(viewableItems.map(item => item.key)))
  }, [])
  const theme = useTheme()
  const t = useI18n()
  const sourceNames = useSettingValue('common.sourceNameType')
  const appFont = useFontSize()
  const { fontScale } = useWindowDimensions()
  const { width, onLayout } = useLayout()
  const [headerHeight, setHeaderHeight] = useState(0)
  const grid = layout == 'grid'
  const room = width - space.gutter * 2 + space.medium
  const columns = grid ? Math.max(2, Math.floor(room / (size.shelfCard + space.medium))) : 1
  const coverSize = Math.max(0, Math.floor(room / columns) - space.medium)
  const rowHeight = grid ? coverSize + coverCardLabelHeight(appFont * fontScale) + space.small + space.gutter : size.row

  useImperativeHandle(ref, () => ({
    setList(list, showSource = false) {
      setItems(list)
      setShowSource(showSource)
    },
    setStatus(value) {
      statusRef.current = value
      setStatus(value)
    },
  }), [])

  const loadMore = () => {
    if (statusRef.current == 'idle' && items.length > 0) onLoadMore()
  }
  let empty = null
  if (status == 'loading') {
    empty = grid
      ? <View style={styles.placeholders}>{Array.from({ length: 2 * columns }, (_, index) => <Skeleton key={index} variant="card" width={coverSize} />)}</View>
      : <>{Array.from({ length: 8 }, (_, index) => <Skeleton key={index} variant="row" />)}</>
  } else if (status == 'end') empty = <EmptyState icon="music-folder" title={t(grid ? 'no_item' : 'search_empty')} />
  else if (status == 'error') empty = <EmptyState icon="warning" title={t('ui_load_failed')} action={{ label: t('ui_retry'), onPress: onLoadMore }} />
  const label = status == 'loading' ? 'list_loading' : status == 'end' ? 'list_end' : status == 'error' ? 'list_error' : null

  return <View style={styles.page} onLayout={onLayout}>
    {width > 0 && <FlatList key={columns} data={items} keyExtractor={keyFor} extraData={visible}
      numColumns={columns} columnWrapperStyle={grid ? styles.columns : undefined}
      onViewableItemsChanged={onViewableItemsChanged} viewabilityConfig={visibility}
      getItemLayout={(_, index) => ({ length: rowHeight, offset: headerHeight + rowHeight * index, index })}
      ListHeaderComponent={header && <View onLayout={event => { setHeaderHeight(event.nativeEvent.layout.height) }}>{header}</View>}
      renderItem={({ item }) => {
        const coverNativeID = NAV_SHEAR_NATIVE_IDS.songlistDetail_pic + '_from_' + item.id
        const open = () => { onOpenDetail(item) }
        const subtitle = [showSource && t(`source_${sourceNames}_${item.source}`), item.author].filter(Boolean).join(' · ')
        return <CoverVisible.Provider value={visible.has(keyFor(item))}>
          {grid
            ? <View style={{ height: rowHeight, width: coverSize }}>
                <CoverCard coverNativeID={coverNativeID} shape="square" size={coverSize} uri={item.img} title={item.name} subtitle={subtitle} onPress={open} />
              </View>
            : <PlaylistRow coverNativeID={coverNativeID} cover={item.img} title={item.name} subtitle={subtitle} onPress={open} onLongPress={open} />}
        </CoverVisible.Provider>
      }}
      onEndReachedThreshold={0.6} onEndReached={loadMore}
      refreshControl={<Refresh refreshing={status == 'refreshing'} onRefresh={onRefresh} />}
      ListEmptyComponent={empty}
      ListFooterComponent={items.length && label ? <TouchableOpacity accessibilityRole={status == 'error' ? 'button' : 'text'} disabled={status != 'error'} style={styles.footer} onPress={onLoadMore}>
        <Text size={font.secondary} color={theme[status == 'error' ? 'c-accent' : 'c-text-sub']}>{t(label)}</Text>
      </TouchableOpacity> : null} />}
  </View>
})

const styles = StyleSheet.create({
  page: { flex: 1 },
  columns: { paddingHorizontal: space.gutter, columnGap: space.medium },
  placeholders: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: space.gutter, columnGap: space.medium, rowGap: space.gutter },
  footer: { minHeight: size.touch, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.gutter },
})
