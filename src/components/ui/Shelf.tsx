import { useCallback, useContext, useState } from 'react'
import { FlatList, View, type ListRenderItem, type ViewToken } from 'react-native'
import { CoverVisible } from './Cover'
import { space } from './tokens'

interface Props<T> {
  data: T[]
  renderItem: ListRenderItem<T>
  keyExtractor: (item: T, index: number) => string
  itemWidth: number
}

const viewabilityConfig = { itemVisiblePercentThreshold: 0 }

export function Shelf<T>({ data, renderItem, keyExtractor, itemWidth }: Props<T>) {
  const shelfVisible = useContext(CoverVisible)
  const [visible, setVisible] = useState<Set<string>>(() => new Set())
  const onViewableItemsChanged = useCallback(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    setVisible(new Set(viewableItems.map(item => item.key)))
  }, [])
  const stride = itemWidth + space.medium
  return <FlatList horizontal data={data} keyExtractor={keyExtractor} showsHorizontalScrollIndicator={false}
    initialNumToRender={4} extraData={visible} viewabilityConfig={viewabilityConfig} onViewableItemsChanged={onViewableItemsChanged}
    getItemLayout={(_, index) => ({ length: stride, offset: index * stride, index })}
    renderItem={info => (
      <View style={{ width: stride, paddingRight: space.medium }}>
        <CoverVisible.Provider value={shelfVisible && visible.has(keyExtractor(info.item, info.index))}>{renderItem(info)}</CoverVisible.Provider>
      </View>
    )} />
}
