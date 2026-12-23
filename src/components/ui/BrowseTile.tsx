import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import Text from './Text'
import { IconButton } from './IconButton'
import { font, radius, size, space } from './tokens'

interface Props {
  title: string
  color: string
  /** The symbol on the label of the record. */
  icon?: string
  onPress: () => void
  onLongPress?: () => void
  more?: { label: string, onPress: () => void }
}

/** A plain coloured sleeve; its record looks out at the corner. */
export function BrowseTile({ title, color, icon = 'note', onPress, onLongPress, more }: Props) {
  return (
    <View style={[styles.tile, { backgroundColor: color }]}>
      <View style={styles.record}><View style={styles.groove}><View style={styles.label}>
        <Icon name={icon} rawSize={size.iconSmall} color="#FFFFFF" />
      </View></View></View>
      <TouchableOpacity style={styles.body} accessibilityRole="button" accessibilityLabel={title} onPress={onPress} onLongPress={onLongPress}>
        <Text numberOfLines={2} size={font.card + 1} color="#FFFFFF" style={[styles.title, more && styles.beside]}>{title}</Text>
      </TouchableOpacity>
      {more && <View style={styles.more}><IconButton icon="dots-vertical" color="#FFFFFF" accessibilityLabel={more.label} onPress={more.onPress} /></View>}
    </View>
  )
}

const styles = StyleSheet.create({
  tile: { flex: 1, minWidth: size.touch, overflow: 'hidden', borderRadius: radius.coverLarge },
  body: { flex: 1, padding: space.medium },
  title: { fontWeight: font.bold },
  beside: { marginRight: space.large },
  record: { position: 'absolute', right: -18, bottom: -26, width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.2)' },
  groove: { width: 62, height: 62, borderRadius: 31, borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  label: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.22)' },
  more: { position: 'absolute', top: 0, right: -space.tiny },
})
