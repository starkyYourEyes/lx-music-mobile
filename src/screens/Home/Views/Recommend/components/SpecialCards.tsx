import { StyleSheet, TouchableOpacity, useWindowDimensions, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { Cover } from '@/components/ui/Cover'
import Text from '@/components/ui/Text'
import { textBlockHeight } from '@/components/ui/cardLayout'
import { IconButton, font, radius, size, space } from '@/components/ui'
import { useI18n } from '@/lang'
import { useFontSize } from '@/store/common/hook'
import { useTheme } from '@/store/theme/hook'
import type { QuickItem } from '../quickGrid'

interface Props {
  items: QuickItem[]
  onOpen: (item: QuickItem) => void
  onToggle: (item: QuickItem) => void
  isPlaying: (item: QuickItem) => boolean
}
const icons = { daily: 'album', fm: 'volume-higt', love: 'love', recent: 'music_time', list: 'album' }

export default function SpecialCards({ items, onOpen, onToggle, isPlaying }: Props) {
  const theme = useTheme()
  const t = useI18n()
  const scale = useFontSize() * useWindowDimensions().fontScale
  const height = Math.max(size.cover, textBlockHeight(font.secondary, 2, scale) + 2 * space.tiny)
  return <View style={styles.grid}>{items.map(item => {
    const playing = isPlaying(item)
    return <View key={item.kind + item.id} style={styles.cell}>
      <View style={[styles.card, { height, backgroundColor: theme['c-surface-1'] }]}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={item.title} onPress={() => { onOpen(item) }} style={styles.body}>
          {item.cover ? <Cover size={size.touch} uri={item.cover} /> : <View style={[styles.icon, { backgroundColor: theme['c-surface-2'] }]}>
            <Icon name={icons[item.kind]} rawSize={size.icon} color={theme['c-accent']} /></View>}
          <Text numberOfLines={2} style={styles.title} size={font.secondary}>{item.title}</Text>
        </TouchableOpacity>
        {(item.kind == 'daily' || item.kind == 'fm') && <IconButton icon={playing ? 'pause' : 'play'}
          accessibilityLabel={t(playing ? 'pause' : 'play') + ' · ' + item.title} onPress={() => { onToggle(item) }} />}
      </View>
    </View>
  })}</View>
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: space.medium, paddingVertical: space.small },
  cell: { width: '50%', padding: space.tiny },
  card: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.card, overflow: 'hidden' },
  body: { flex: 1, height: '100%', flexDirection: 'row', alignItems: 'center' },
  icon: { width: size.touch, height: size.touch, justifyContent: 'center', alignItems: 'center' },
  title: { flex: 1, marginHorizontal: space.tiny, fontWeight: font.bold },
})
