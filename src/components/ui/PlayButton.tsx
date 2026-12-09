import { TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { size as sizes } from './tokens'

interface Props {
  playing: boolean
  size?: 56 | 40
  onPress: () => void
}

export function PlayButton({ playing, size = sizes.play, onPress }: Props) {
  const theme = useTheme()
  const t = useI18n()
  const icon = playing ? 'pause' : 'play'
  return (
    <TouchableOpacity onPress={onPress} accessibilityRole="button" accessibilityLabel={t(icon)}
      style={{ minWidth: sizes.touch, minHeight: sizes.touch, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: theme['c-accent'], alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} rawSize={size === sizes.play ? sizes.iconLarge : sizes.icon} color={theme['c-on-accent']} />
      </View>
    </TouchableOpacity>
  )
}
