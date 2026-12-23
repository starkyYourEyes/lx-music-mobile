import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import Text from '@/components/ui/Text'
import { font, radius, size, space } from '@/components/ui/tokens'

interface Action {
  label: string
  onPress: () => void
  /** The one that goes on; the others lead back. */
  primary?: boolean
  /** It removes something for good. */
  danger?: boolean
  disabled?: boolean
}

/** Two side by side, more of them below each other with the main one on top. */
export default function DialogActions({ actions, reverse }: { actions: Action[], reverse?: boolean }) {
  const theme = useTheme()
  const stacked = actions.length > 2
  return <View style={[styles.actions, stacked ? styles.stacked : reverse && styles.reverse]}>
    {actions.map(({ label, onPress, primary, danger, disabled }, index) => <TouchableOpacity key={index} accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={[styles.button, !stacked && styles.equal, disabled && styles.disabled, { backgroundColor: theme[danger ? 'c-danger' : primary ? 'c-text' : 'c-surface-2'] }]}>
      <Text size={font.title - 1} style={styles.text} color={theme[!!danger || primary ? 'c-bg' : 'c-text']}>{label}</Text>
    </TouchableOpacity>)}
  </View>
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: space.medium - 2, padding: space.panel },
  reverse: { flexDirection: 'row-reverse' },
  stacked: { flexDirection: 'column-reverse' },
  button: { minHeight: size.touch, borderRadius: radius.pill, paddingHorizontal: space.gutter, paddingVertical: space.small, alignItems: 'center', justifyContent: 'center' },
  equal: { flex: 1 },
  disabled: { opacity: 0.45 },
  text: { textAlign: 'center', fontWeight: font.medium, includeFontPadding: false },
})
