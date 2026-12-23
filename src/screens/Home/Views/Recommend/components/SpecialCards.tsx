import { StyleSheet, TouchableOpacity, useWindowDimensions, View } from 'react-native'
import { Cover } from '@/components/ui/Cover'
import Text from '@/components/ui/Text'
import { textBlockHeight } from '@/components/ui/cardLayout'
import { IconArt, IconButton, font, radius, size, space } from '@/components/ui'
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
const icons = { daily: 'note', fm: 'waveform', love: 'love-fill', recent: 'music_time' }

export default function SpecialCards({ items, onOpen, onToggle, isPlaying }: Props) {
  const theme = useTheme()
  const t = useI18n()
  const scale = useFontSize() * useWindowDimensions().fontScale
  const height = Math.max(size.quickCard, textBlockHeight(font.card, 2, scale) + 2 * space.tiny)
  return <View style={styles.grid}>{items.map(item => {
    const playing = isPlaying(item)
    return <View key={item.kind + item.id} style={styles.cell}>
      <View style={[styles.card, { height, backgroundColor: theme['c-surface-1'] }]}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={item.title} onPress={() => { onOpen(item) }} style={styles.body}>
          {item.cover ? <Cover corner={0} size={height} uri={item.cover} /> : <IconArt corner={0} size={height} icon={icons[item.kind]} accent={item.kind == 'love'} />}
          <Text numberOfLines={2} style={styles.title} size={font.card}>{item.title}</Text>
        </TouchableOpacity>
        {(item.kind == 'daily' || item.kind == 'fm') && <IconButton icon={playing ? 'pause' : 'play'}
          accessibilityLabel={t(playing ? 'pause' : 'play') + ' · ' + item.title} onPress={() => { onToggle(item) }} />}
      </View>
    </View>
  })}</View>
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: space.medium, paddingTop: space.tiny, paddingBottom: space.small },
  cell: { width: '50%', padding: space.tiny },
  card: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.coverLarge, overflow: 'hidden' },
  body: { flex: 1, height: '100%', flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1, marginLeft: space.medium, marginRight: space.tiny, fontWeight: font.medium },
})
