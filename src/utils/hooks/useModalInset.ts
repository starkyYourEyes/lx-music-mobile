import { useCallback, useState } from 'react'
import type { LayoutChangeEvent } from 'react-native'
import { windowSizeTools } from '../windowSizeTools'

let latest = 0

/** A Modal covers the whole screen, while the pages end above the system navigation bar. */
export const modalInset = (modal: { width: number, height: number }, page: { width: number, height: number }) =>
  Math.round(modal.width) == Math.round(page.width) ? Math.min(64, Math.max(0, Math.round(modal.height - page.height))) : 0

/** Space to leave free at the bottom of a Modal; `onLayout` belongs on the view that fills it. */
export function useModalInset() {
  const [inset, setInset] = useState(latest)
  const onLayout = useCallback(({ nativeEvent: { layout } }: LayoutChangeEvent) => {
    latest = modalInset(layout, windowSizeTools.getSize())
    setInset(latest)
  }, [])
  return { inset, onLayout }
}
