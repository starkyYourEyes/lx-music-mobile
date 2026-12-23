import { useCallback, useMemo, useRef, useState, forwardRef, useImperativeHandle } from 'react'
import { FlatList, type FlatListProps, View, type ViewToken } from 'react-native'

// import { useMusicList } from '@/store/list/hook'
import ListItem, { ITEM_HEIGHT, SearchTrack } from './ListItem'
import { createStyle, getRowInfo, type RowInfoType } from '@/utils/tools'
import type { Position } from './ListMenu'
import type { SelectMode } from './MultipleModeBar'
import { useTheme } from '@/store/theme/hook'
import settingState from '@/store/setting/state'
import { MULTI_SELECT_BAR_HEIGHT } from './MultipleModeBar'
import { useI18n } from '@/lang'
import Text from '@/components/common/Text'
import { handlePlay } from './listAction'
import { useSettingValue } from '@/store/setting/hook'
import { usePlayMusicInfo, useIsPlay } from '@/store/player/hook'
import { createPlayerMusicIdentity } from '@/core/player/helpers'
import { EmptyState, Refresh, Skeleton, size, space } from '@/components/ui'

type FlatListType = FlatListProps<LX.Music.MusicInfoOnline>

export type {
  RowInfoType,
}

export interface ListProps {
  onShowMenu: (musicInfo: LX.Music.MusicInfoOnline, index: number, position?: Position, startSelection?: () => void) => void
  onMuiltSelectMode: () => void
  onSelectAll: (isAll: boolean, count: number) => void
  onRefresh: () => void
  onLoadMore: () => void
  onPlayList?: (index: number) => void
  progressViewOffset?: number
  ListHeaderComponent?: FlatListType['ListEmptyComponent']
  checkHomePagerIdle: boolean
  rowType?: RowInfoType
}
export interface ListType {
  setList: (list: LX.Music.MusicInfoOnline[], isAppend: boolean, showSource: boolean) => void
  setIsMultiSelectMode: (isMultiSelectMode: boolean) => void
  setSelectMode: (mode: SelectMode) => void
  selectAll: (isAll: boolean) => void
  getSelectedList: () => LX.Music.MusicInfoOnline[]
  getList: () => LX.Music.MusicInfoOnline[]
  setStatus: (val: Status) => void
}
export type Status = 'loading' | 'refreshing' | 'end' | 'error' | 'idle'

interface SearchRows {
  currentKey: string
  playing: boolean
  sourceLabel: (source: LX.OnlineSource) => string | undefined
  visibleKeys: Set<string>
  onViewableItemsChanged: NonNullable<FlatListType['onViewableItemsChanged']>
}
const viewabilityConfig = { itemVisiblePercentThreshold: 0 }

const List = forwardRef<ListType, ListProps & { searchRows?: SearchRows }>(({
  onShowMenu,
  onMuiltSelectMode,
  onSelectAll,
  onRefresh,
  onLoadMore,
  onPlayList,
  progressViewOffset,
  ListHeaderComponent,
  checkHomePagerIdle,
  rowType,
  searchRows,
}, ref) => {
  const t = useI18n()
  const flatListRef = useRef<FlatList>(null)
  const [currentList, setList] = useState<LX.Music.MusicInfoOnline[]>([])
  const [showSource, setShowSource] = useState(false)
  const isMultiSelectModeRef = useRef(false)
  const selectModeRef = useRef<SelectMode>('single')
  const prevSelectIndexRef = useRef(-1)
  const [selectedList, setSelectedList] = useState<LX.Music.MusicInfoOnline[]>([])
  const selectedListRef = useRef<LX.Music.MusicInfoOnline[]>([])
  const [visibleMultiSelect, setVisibleMultiSelect] = useState(false)
  const [status, setStatus] = useState<Status>('idle')
  const rowInfo = useRef(getRowInfo(rowType))
  const isShowAlbumName = useSettingValue('list.isShowAlbumName')
  const isShowInterval = useSettingValue('list.isShowInterval')
  // const currentListIdRef = useRef('')
  // console.log('render music list')

  useImperativeHandle(ref, () => ({
    setList(list, isAppend, showSource) {
      setList(list)
      setShowSource(showSource)
      if (!isAppend && selectedListRef.current.length) setSelectedList(selectedListRef.current = [])
    },
    setIsMultiSelectMode(isMultiSelectMode) {
      isMultiSelectModeRef.current = isMultiSelectMode
      if (!isMultiSelectMode) {
        prevSelectIndexRef.current = -1
        handleUpdateSelectedList([])
      }
      setVisibleMultiSelect(isMultiSelectMode)
    },
    setSelectMode(mode) {
      selectModeRef.current = mode
    },
    selectAll(isAll) {
      let list: LX.Music.MusicInfoOnline[]
      if (isAll) {
        list = [...currentList]
      } else {
        list = []
      }
      handleUpdateSelectedList(list)
    },
    getSelectedList() {
      return selectedListRef.current
    },
    getList() {
      return currentList
    },
    setStatus(val) {
      setStatus(val)
    },
  }))


  const handleUpdateSelectedList = (newList: LX.Music.MusicInfoOnline[]) => {
    onSelectAll(newList.length > 0 && newList.length == currentList.length, newList.length)
    selectedListRef.current = newList
    setSelectedList(newList)
  }
  const handleSelect = (item: LX.Music.MusicInfoOnline, pressIndex: number) => {
    let newList: LX.Music.MusicInfoOnline[]
    if (selectModeRef.current == 'single') {
      prevSelectIndexRef.current = pressIndex
      const index = selectedListRef.current.indexOf(item)
      if (index < 0) {
        newList = [...selectedListRef.current, item]
      } else {
        newList = [...selectedListRef.current]
        newList.splice(index, 1)
      }
    } else {
      if (selectedListRef.current.length) {
        const prevIndex = prevSelectIndexRef.current
        const currentIndex = pressIndex
        if (prevIndex == currentIndex) {
          newList = []
        } else if (currentIndex > prevIndex) {
          newList = currentList.slice(prevIndex, currentIndex + 1)
        } else {
          newList = currentList.slice(currentIndex, prevIndex + 1)
          newList.reverse()
        }
      } else {
        newList = [item]
        prevSelectIndexRef.current = pressIndex
      }
    }

    handleUpdateSelectedList(newList)
  }

  const handlePress = (item: LX.Music.MusicInfoOnline, index: number) => {
    requestAnimationFrame(() => {
      if (checkHomePagerIdle && !global.lx.homePagerIdle) return
      if (isMultiSelectModeRef.current) {
        handleSelect(item, index)
      } else {
        if (settingState.setting['list.isClickPlayList'] && onPlayList != null) {
          onPlayList(index)
        } else {
          // console.log(currentList[index])
          handlePlay(currentList[index])
        }
      }
    })
  }

  const handleLongPress = (item: LX.Music.MusicInfoOnline, index: number) => {
    if (isMultiSelectModeRef.current) return
    prevSelectIndexRef.current = index
    handleUpdateSelectedList([item])
    onMuiltSelectMode()
  }

  const handleLoadMore = () => {
    if (status != 'idle') return
    onLoadMore()
  }


  const renderItem: FlatListType['renderItem'] = ({ item, index }) => {
    if (searchRows) {
      const key = createPlayerMusicIdentity(item)
      const startSelection = () => { handleLongPress(item, index) }
      return <View style={{ width: rowInfo.current.rowWidth }}>
        <SearchTrack item={item} isShowAlbumName={isShowAlbumName} isShowInterval={isShowInterval} sourceLabel={showSource ? searchRows.sourceLabel(item.source) : undefined}
          active={key == searchRows.currentKey} playing={searchRows.playing} visible={searchRows.visibleKeys.has(key)}
          selected={visibleMultiSelect ? selectedList.includes(item) : undefined}
          onPress={() => { handlePress(item, index) }} onLongPress={startSelection}
          onMore={() => { onShowMenu(item, index, undefined, visibleMultiSelect ? undefined : startSelection) }} />
      </View>
    }
    return <ListItem
      item={item}
      index={index}
      showSource={showSource}
      onPress={handlePress}
      onLongPress={handleLongPress}
      onShowMenu={onShowMenu}
      selectedList={selectedList}
      rowInfo={rowInfo.current}
      isShowAlbumName={isShowAlbumName}
      isShowInterval={isShowInterval}
    />
  }
  const getkey: FlatListType['keyExtractor'] = item => item.id
  const getItemLayout: FlatListType['getItemLayout'] = (data, index) => {
    const height = searchRows ? size.row : ITEM_HEIGHT
    return { length: height, offset: height * index, index }
  }
  const refreshControl = useMemo(() => <Refresh refreshing={status == 'refreshing'} onRefresh={onRefresh} />, [status, onRefresh])
  const footerInset = visibleMultiSelect && !searchRows ? MULTI_SELECT_BAR_HEIGHT : 0
  const footerComponent = useMemo(() => {
    let label: FooterLabel
    switch (status) {
      case 'refreshing': return null
      case 'loading':
        label = 'list_loading'
        break
      case 'end':
        label = 'list_end'
        break
      case 'error':
        label = 'list_error'
        break
      case 'idle':
        label = null
        break
    }
    return (
      <View style={{ width: '100%', paddingBottom: footerInset }} >
        <Footer label={label} onLoadMore={onLoadMore} />
      </View>
    )
  }, [onLoadMore, status, footerInset])

  let empty = null
  if (searchRows && !currentList.length) {
    if (status == 'loading') empty = <>{Array.from({ length: 8 }, (_, index) => <Skeleton key={index} variant="row" />)}</>
    else if (status == 'end') empty = <EmptyState icon="search-2" title={t('search_empty')} />
    else if (status == 'error') empty = <EmptyState icon="warning" title={t('ui_load_failed')} action={{ label: t('ui_retry'), onPress: onLoadMore }} />
  }

  return (
    <FlatList
      ref={flatListRef}
      style={styles.list}
      // Room for the button that floats over the end of the list.
      contentContainerStyle={searchRows && visibleMultiSelect ? { paddingBottom: size.touch + 2 * space.gutter } : undefined}
      ListEmptyComponent={empty}
      data={currentList}
      numColumns={rowInfo.current.rowNum}
      horizontal={false}
      maxToRenderPerBatch={4}
      // updateCellsBatchingPeriod={80}
      windowSize={8}
      removeClippedSubviews={true}
      initialNumToRender={12}
      renderItem={renderItem}
      keyExtractor={searchRows ? createPlayerMusicIdentity : getkey}
      onViewableItemsChanged={searchRows?.onViewableItemsChanged}
      viewabilityConfig={searchRows ? viewabilityConfig : undefined}
      getItemLayout={getItemLayout}
      // onRefresh={onRefresh}
      // refreshing={refreshing}
      onEndReachedThreshold={0.5}
      onEndReached={handleLoadMore}
      progressViewOffset={progressViewOffset}
      ListHeaderComponent={ListHeaderComponent}
      refreshControl={refreshControl}
      ListFooterComponent={searchRows && !currentList.length ? null : footerComponent}
    />
  )
})

type FooterLabel = 'list_loading' | 'list_end' | 'list_error' | null
const Footer = ({ label, onLoadMore }: {
  label: FooterLabel
  onLoadMore: () => void
}) => {
  const theme = useTheme()
  const t = useI18n()
  const handlePress = () => {
    if (label != 'list_error') return
    onLoadMore()
  }
  return (
    label
      ? (
          <View>
            <Text accessibilityRole={label == 'list_error' ? 'button' : 'text'} onPress={label == 'list_error' ? handlePress : undefined} style={styles.footer} color={theme[label == 'list_error' ? 'c-accent' : 'c-text-sub']}>{t(label)}</Text>
          </View>
        )
      : null
  )
}

const styles = createStyle({
  container: {
    flex: 1,
  },
  list: {
    flexGrow: 1,
    flexShrink: 1,
  },
  footer: {
    textAlign: 'center',
    padding: 10,
  },
})

export default List

export const SearchResultsList = forwardRef<ListType, ListProps>((props, ref) => {
  const { musicInfo } = usePlayMusicInfo()
  const playing = useIsPlay()
  const showSource = useSettingValue('list.isShowSource')
  const sourceLabel = (source: LX.OnlineSource) => showSource ? source.toUpperCase() : undefined
  const [visibleKeys, setVisibleKeys] = useState(() => new Set<string>())
  const onViewableItemsChanged = useCallback(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    setVisibleKeys(new Set(viewableItems.map(item => item.key)))
  }, [])
  return <List {...props} ref={ref} searchRows={{ currentKey: createPlayerMusicIdentity(musicInfo), playing, sourceLabel, visibleKeys, onViewableItemsChanged }} />
})
