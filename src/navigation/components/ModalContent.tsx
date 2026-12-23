import { useEffect } from 'react'
import { BackHandler, StyleSheet, View } from 'react-native'
import Text from '@/components/ui/Text'
import { font, radius, space } from '@/components/ui/tokens'
import { useTheme } from '@/store/theme/hook'

interface Props {
  title: string
  /** What the back key does. Without it the question has to be answered. */
  onBack?: () => void
  children: React.ReactNode
}

/** The dialog of a navigation overlay, which has no window of its own like `Dialog` has. */
export default function ModalContent({ title, onBack, children }: Props) {
  const theme = useTheme()
  // Else the key would close the page behind it.
  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack?.()
      return true
    })
    return () => { listener.remove() }
  }, [onBack])
  return <View style={[styles.overlay, { backgroundColor: theme['c-scrim'] }]}>
    <View style={[styles.panel, { backgroundColor: theme['c-surface-1'] }]}>
      <Text accessibilityRole="header" size={font.sectionTitle} style={styles.title}>{title}</Text>
      {children}
    </View>
  </View>
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: space.large, paddingVertical: space.large * 2 },
  panel: { width: '100%', maxWidth: 440, maxHeight: '100%', borderRadius: radius.sheet, paddingTop: space.panel, overflow: 'hidden' },
  title: { paddingHorizontal: space.panel, paddingBottom: space.small, fontWeight: font.bold },
})
