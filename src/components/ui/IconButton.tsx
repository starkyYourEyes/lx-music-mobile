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
}

export function IconButton({ icon, accessibilityLabel, onPress, disabled, selected, small }: Props) {
  const theme = useTheme()
  return (
    <TouchableOpacity style={[styles.button, small && styles.small]} accessibilityRole="button" accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress}>
      <Icon name={icon} rawSize={small ? size.iconSmall : size.icon} color={theme[disabled ? 'c-text-sub' : selected ? 'c-accent' : 'c-text']} />
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  button: { width: size.touch, height: size.touch, alignItems: 'center', justifyContent: 'center' },
  small: { alignItems: 'flex-start', paddingStart: space.tiny },
})
