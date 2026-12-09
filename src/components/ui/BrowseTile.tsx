import { StyleSheet, TouchableOpacity, View } from 'react-native'
import Text from './Text'
import { useTheme } from '@/store/theme/hook'
import { Cover } from './Cover'
import { GradientView } from './GradientView'
import { font, radius, size, space } from './tokens'

interface Props {
  title: string
  color: string
  cover?: string
  onPress: () => void
}

export function BrowseTile({ title, color, cover, onPress }: Props) {
  const theme = useTheme()
  return (
    <TouchableOpacity style={styles.tile} accessibilityRole="button" accessibilityLabel={title} onPress={onPress}>
      <GradientView colors={[theme['c-surface-1'], color]} angle={90} style={styles.content}>
        {cover && <View style={styles.art}><Cover uri={cover} size={size.tileCover} /></View>}
        <Text numberOfLines={2} ellipsizeMode="tail" size={font.secondary} color={theme['c-text']} style={styles.title}>{title}</Text>
      </GradientView>
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  tile: { flex: 1, minWidth: size.touch, height: size.tile, overflow: 'hidden', borderRadius: radius.card },
  content: { flex: 1, padding: space.small },
  title: { fontWeight: font.bold },
  art: { position: 'absolute', right: -space.medium, bottom: -space.small, transform: [{ rotate: '18deg' }] },
})
