import { useContext, useEffect, useState, type ReactNode } from 'react'
import { AppRegistry, RootTagContext, StyleSheet, View } from 'react-native'

/** What empties an open screen, by the tag of its root view. */
const screens = new Map<number, () => void>()

/**
 * React Native takes the content out of the root view of a closed screen itself. When React then removes it, the root is already empty,
 * so nothing happens: every view of the screen stays registered, with its pictures, until the app ends.
 * Views that were taken out of a view below the root before that are released.
 */
export function releaseClosedScreens() {
  const registry = AppRegistry as { unmountApplicationComponentAtRootTag: (rootTag: number) => void }
  const unmount = registry.unmountApplicationComponentAtRootTag
  registry.unmountApplicationComponentAtRootTag = rootTag => {
    screens.get(rootTag)?.()
    unmount(rootTag)
  }
}

export default function ScreenContent({ children }: { children: ReactNode }) {
  const rootTag = useContext(RootTagContext)
  const [open, setOpen] = useState(true)
  useEffect(() => {
    screens.set(rootTag, () => { setOpen(false) })
    return () => { screens.delete(rootTag) }
  }, [rootTag])
  // Not collapsable: it has to be a view of its own.
  return <View collapsable={false} style={styles.screen}>{open && children}</View>
}

const styles = StyleSheet.create({ screen: { flex: 1 } })
