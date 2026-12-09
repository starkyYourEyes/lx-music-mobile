import { useCallback, useState } from 'react'
import type { ViewToken } from 'react-native'

const viewabilityConfig = { itemVisiblePercentThreshold: 0 }

export function useVisibleRows() {
  const [visibleKeys, setVisibleKeys] = useState<Set<string>>(() => new Set())
  const onViewableItemsChanged = useCallback(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    setVisibleKeys(new Set(viewableItems.map(item => item.key)))
  }, [])
  return { visibleKeys, viewabilityConfig, onViewableItemsChanged }
}
