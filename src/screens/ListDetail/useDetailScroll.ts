import { useCallback, useEffect, useRef, useState } from 'react'
import { Animated, type FlatList, type NativeSyntheticEvent, type NativeScrollEvent } from 'react-native'
import { size } from '@/components/ui/tokens'
import { getListPosition, saveListPosition } from '@/utils/data'

import { restoreOffset } from './model'

export function useDetailScroll(key: string | undefined, threshold: number, ready: boolean, rows: number, locateIndex?: number) {
  const ref = useRef<FlatList<LX.Music.MusicInfo>>(null)
  const scrollY = useRef(new Animated.Value(0)).current
  const touched = useRef(false)
  const restored = useRef(false)
  const [headerHeight, setHeaderHeight] = useState(0)
  const [viewport, setViewport] = useState(0)
  const [contentHeight, setContentHeight] = useState(0)
  const [savedOffset, setSavedOffset] = useState<number>()
  const [sticky, setSticky] = useState(false)
  const [showTop, setShowTop] = useState(false)
  useEffect(() => {
    if (!key) return
    let active = true
    void getListPosition(key).then(offset => { if (active) setSavedOffset(offset) }).catch(() => { if (active) setSavedOffset(0) })
    return () => { active = false }
  }, [key])

  const locate = useCallback((index: number, animated = true) => {
    if (index < 0) return
    ref.current?.scrollToOffset({ offset: Math.max(0, headerHeight + index * size.row - size.header), animated })
  }, [headerHeight])

  useEffect(() => {
    if (restored.current || touched.current || !ready || !headerHeight || !contentHeight || savedOffset == null) return
    const target = locateIndex != null && locateIndex >= 0 ? headerHeight + size.row * locateIndex - size.header : savedOffset
    const offset = restoreOffset(target, { header: headerHeight, content: contentHeight, rowsHeight: rows * size.row, viewport })
    if (offset == null) return
    restored.current = true
    if (offset) ref.current?.scrollToOffset({ offset, animated: false })
  }, [ready, savedOffset, contentHeight, headerHeight, locateIndex, rows, viewport])

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = Math.max(0, event.nativeEvent.contentOffset.y)
    scrollY.setValue(y)
    setSticky(y >= threshold)
    setShowTop(y > size.row * 6)
    if (key && touched.current) void saveListPosition(key, y)
  }
  const scrollTop = () => {
    touched.current = true
    ref.current?.scrollToOffset({ offset: 0, animated: true })
  }
  return {
    ref,
    scrollY,
    sticky,
    showTop,
    headerHeight,
    setHeaderHeight,
    setContentHeight,
    setViewport,
    locate,
    onScroll,
    onScrollBeginDrag: () => { touched.current = true },
    scrollTop,
  }
}
