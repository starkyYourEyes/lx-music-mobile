import { FlatList, StyleSheet, TouchableOpacity, useWindowDimensions, View } from 'react-native'
import Text from './Text'
import { useTheme } from '@/store/theme/hook'
import { font, radius, size, space } from './tokens'

interface Props {
  items: Array<{ id: string, label: string }>
  onLongPress?: (id: string) => void
  value: string | null
  onChange: (id: string | null) => void
  wrap?: boolean
}

export function ChipBar({ items, value, onChange, onLongPress, wrap }: Props) {
  const theme = useTheme()
  const maxWidth = Math.max(0, useWindowDimensions().width - 2 * space.gutter)
  const chipStyle = wrap ? styles.wrappedChip : { minWidth: Math.min(size.chip, maxWidth), maxWidth, marginRight: space.small }
  const renderChip = (item: Props['items'][number]) => {
    const selected = value === item.id
    return <TouchableOpacity key={item.id} accessibilityRole="button" accessibilityLabel={item.label} accessibilityState={{ selected }}
      onLongPress={onLongPress && (() => { onLongPress(item.id) })}
      onPress={() => { onChange(selected ? null : item.id) }}
      style={[styles.chip, chipStyle, { backgroundColor: theme[selected ? 'c-accent' : 'c-surface-2'] }]}>
      <Text numberOfLines={1} size={font.secondary} color={theme[selected ? 'c-on-accent' : 'c-text']}>{item.label}</Text>
    </TouchableOpacity>
  }
  if (wrap) return <View style={styles.wrappedBar}>{items.map(renderChip)}</View>
  return <FlatList keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} style={styles.bar}
    data={items} keyExtractor={item => item.id} extraData={value}
    renderItem={({ item }) => renderChip(item)} />
}

const styles = StyleSheet.create({
  bar: { flexGrow: 0 },
  wrappedBar: { flexDirection: 'row', flexWrap: 'wrap', gap: space.small },
  chip: { minHeight: size.touch, paddingHorizontal: space.small, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  wrappedChip: { minWidth: size.chip, maxWidth: '100%' },
})
