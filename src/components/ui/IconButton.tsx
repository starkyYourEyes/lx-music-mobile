import { TouchableOpacity, StyleSheet } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { useTheme } from '@/store/theme/hook'
import { size } from './tokens'

interface Props {
  icon: string
  accessibilityLabel: string
  onPress: () => void
  selected?: boolean
  disabled?: boolean
}

export function IconButton({ icon, accessibilityLabel, onPress, disabled, selected }: Props) {
  const theme = useTheme()
  return (
    <TouchableOpacity style={styles.button} accessibilityRole="button" accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress}>
      <Icon name={icon} rawSize={size.icon} color={theme[disabled ? 'c-text-sub' : selected ? 'c-accent' : 'c-text']} />
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  button: { width: size.touch, height: size.touch, alignItems: 'center', justifyContent: 'center' },
})
