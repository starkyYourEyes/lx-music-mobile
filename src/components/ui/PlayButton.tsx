import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { size as sizes } from './tokens'

interface Props {
  accessibilityLabel?: string
  tone?: 'accent' | 'light'
  playing: boolean
  size?: 56 | 40
  onPress: () => void
}

export function PlayButton({ accessibilityLabel, playing, tone = 'accent', size = sizes.play, onPress }: Props) {
  const theme = useTheme()
  const t = useI18n()
  const icon = playing ? 'pause' : 'play'
  const lightStyle = tone == 'light' ? {
    backgroundColor: theme[theme.isDark ? 'c-text' : 'c-bg'],
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme['c-divider'],
  } : { backgroundColor: theme['c-accent'] }
  return (
    <TouchableOpacity onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? t(icon)}
      style={{ minWidth: sizes.touch, minHeight: sizes.touch, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: size, height: size, borderRadius: size / 2, ...lightStyle, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} rawSize={size === sizes.play ? sizes.iconLarge : sizes.icon} color={tone == 'light' ? theme[theme.isDark ? 'c-bg' : 'c-text'] : theme['c-on-accent']} />
      </View>
    </TouchableOpacity>
  )
}
