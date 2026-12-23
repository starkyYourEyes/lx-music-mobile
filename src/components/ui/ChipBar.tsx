import { FlatList, StyleSheet, TouchableOpacity, useWindowDimensions, View } from 'react-native'
import Text from './Text'
import { useTheme } from '@/store/theme/hook'
import { font, radius, size, space } from './tokens'

interface Props {
  items: Array<{ id: string, label: string }>
  onLongPress?: (id: string) => void
  /** One chip, or with a list any number of them. */
  value: string | null | readonly string[]
  onChange: (id: string | null) => void
  wrap?: boolean
  endPadding?: number
  /** On a panel, which has the colour of the chips itself. */
  raised?: boolean
}

const ChipSeparator = () => <View style={styles.separator} />

export function ChipBar({ items, value, onChange, onLongPress, wrap, raised, endPadding = space.gutter }: Props) {
  const theme = useTheme()
  const maxWidth = Math.max(0, useWindowDimensions().width - 2 * space.gutter)
  const renderChip = (item: Props['items'][number]) => {
    const several = typeof value == 'object' && value != null
    const selected = several ? value.includes(item.id) : value === item.id
    return <TouchableOpacity key={item.id} accessibilityRole={several ? 'checkbox' : 'button'} accessibilityLabel={item.label}
      accessibilityState={several ? { checked: selected } : { selected }}
      onLongPress={onLongPress && (() => { onLongPress(item.id) })}
      onPress={() => { onChange(selected && !several ? null : item.id) }}
      style={[styles.touch, { maxWidth: wrap ? '100%' : maxWidth }]}>
      <View style={[styles.chip, { backgroundColor: theme[selected ? 'c-text' : raised ? 'c-surface-2' : 'c-surface-1'] }]}>
        <Text numberOfLines={1} size={font.secondary} color={theme[selected ? 'c-bg' : 'c-text']} style={selected && styles.selected}>{item.label}</Text>
      </View>
    </TouchableOpacity>
  }
  if (wrap) return <View style={styles.wrappedBar}>{items.map(renderChip)}</View>
  return <FlatList keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} style={styles.bar}
    contentContainerStyle={{ paddingLeft: space.gutter, paddingRight: endPadding }} ItemSeparatorComponent={ChipSeparator}
    data={items} keyExtractor={item => item.id} extraData={value}
    renderItem={({ item }) => renderChip(item)} />
}

const styles = StyleSheet.create({
  bar: { flexGrow: 0 },
  separator: { width: space.small },
  wrappedBar: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.small },
  touch: { minWidth: size.touch, minHeight: size.touch, justifyContent: 'center' },
  chip: { minHeight: size.chip, paddingHorizontal: 14, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  selected: { fontWeight: font.medium },
})
