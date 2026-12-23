import { StyleSheet, TouchableOpacity } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { useTheme } from '@/store/theme/hook'
import Text from './Text'
import { font, radius, size, space } from './tokens'

interface Props {
  icon?: string
  label: string
  /** The one main action of the group. */
  primary?: boolean
  /** It removes something. */
  danger?: boolean
  disabled?: boolean
  accessibilityLabel?: string
  onPress: () => void
}

export function PillButton({ icon, label, primary, danger, disabled, accessibilityLabel, onPress }: Props) {
  const theme = useTheme()
  const filled = !!primary || !!danger
  const color = theme[filled ? 'c-bg' : 'c-text']
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ disabled }}
    disabled={disabled} onPress={onPress}
    style={[styles.pill, filled ? { backgroundColor: theme[danger ? 'c-danger' : 'c-text'] } : { borderWidth: 1, borderColor: theme['c-divider'], backgroundColor: theme['c-surface-1'] }, disabled && styles.disabled]}>
    {icon ? <Icon name={icon} rawSize={18} color={color} /> : null}
    <Text numberOfLines={1} size={14} color={color} style={styles.label}>{label}</Text>
  </TouchableOpacity>
}

const styles = StyleSheet.create({
  pill: { flexShrink: 1, minHeight: size.touch, minWidth: size.touch, paddingHorizontal: 18, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.small - 2 },
  label: { flexShrink: 1, fontWeight: font.medium, includeFontPadding: false },
  disabled: { opacity: 0.45 },
})
