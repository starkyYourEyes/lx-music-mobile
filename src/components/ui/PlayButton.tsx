import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { size as sizes } from './tokens'

interface Props {
  accessibilityLabel?: string
  /** solid: the one main action of a page. plain: icon only, inside bars and on covers. */
  tone?: 'solid' | 'plain'
  playing: boolean
  size?: number
  onPress: () => void
}

export function PlayButton({ accessibilityLabel, playing, tone = 'solid', size = sizes.play, onPress }: Props) {
  const theme = useTheme()
  const t = useI18n()
  const icon = playing ? 'pause' : 'play'
  const solid = tone == 'solid'
  return (
    <TouchableOpacity onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? t(icon)} style={styles.touch}>
      <View style={[styles.center, { width: size, height: size, borderRadius: size / 2 }, solid && { backgroundColor: theme['c-text'] }]}>
        <Icon name={icon} rawSize={Math.round(size * (solid ? 0.5 : 0.7))} color={theme[solid ? 'c-bg' : 'c-text']} />
      </View>
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  touch: { minWidth: sizes.touch, minHeight: sizes.touch, alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
})
