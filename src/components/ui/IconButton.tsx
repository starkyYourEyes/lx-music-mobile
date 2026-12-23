import { TouchableOpacity, StyleSheet } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { useTheme } from '@/store/theme/hook'
import { size, space } from './tokens'

interface Props {
  icon: string
  accessibilityLabel: string
  onPress: () => void
  selected?: boolean
  disabled?: boolean
  small?: boolean
  large?: boolean
  /** Secondary action: greyer than the content next to it. */
  quiet?: boolean
  /** On a coloured surface, where the theme colours do not fit. */
  color?: string
}

export function IconButton({ icon, accessibilityLabel, onPress, disabled, selected, small, large, quiet, color }: Props) {
  const theme = useTheme()
  return (
    <TouchableOpacity style={[styles.button, small && styles.small, large && styles.large, disabled && styles.disabled]} accessibilityRole="button" accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress}>
      <Icon name={icon} rawSize={small ? size.iconSmall : large ? size.iconTransport : size.icon} color={color ?? theme[selected ? 'c-accent' : !!disabled || quiet ? 'c-text-sub' : 'c-text']} />
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  button: { width: size.touch, height: size.touch, alignItems: 'center', justifyContent: 'center' },
  small: { alignItems: 'flex-start', paddingStart: space.tiny },
  large: { width: size.transport, height: size.transport },
  disabled: { opacity: 0.5 },
})
