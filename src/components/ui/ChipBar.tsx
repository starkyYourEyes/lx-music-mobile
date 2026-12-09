import { FlatList, StyleSheet, TouchableOpacity } from 'react-native'
import Text from './Text'
import { useTheme } from '@/store/theme/hook'
import { font, radius, size, space } from './tokens'

interface Props {
  items: Array<{ id: string, label: string }>
  onLongPress?: (id: string) => void
  value: string | null
  onChange: (id: string | null) => void
}

const stride = size.chip + space.small

export function ChipBar({ items, value, onChange, onLongPress }: Props) {
  const theme = useTheme()
  return <FlatList keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} style={styles.bar}
    data={items} keyExtractor={item => item.id} extraData={value}
    getItemLayout={(_, index) => ({ length: stride, offset: stride * index, index })}
    renderItem={({ item }) => {
      const selected = value === item.id
      return <TouchableOpacity accessibilityRole="button" accessibilityLabel={item.label} accessibilityState={{ selected }}
        onLongPress={onLongPress && (() => { onLongPress(item.id) })}
        onPress={() => { onChange(selected ? null : item.id) }}
        style={[styles.chip, { backgroundColor: theme[selected ? 'c-accent' : 'c-surface-2'] }]}>
        <Text numberOfLines={1} size={font.secondary} color={theme[selected ? 'c-on-accent' : 'c-text']}>{item.label}</Text>
      </TouchableOpacity>
    }} />
}

const styles = StyleSheet.create({
  bar: { flexGrow: 0 },
  chip: { width: size.chip, minHeight: size.touch, paddingHorizontal: space.small, marginRight: space.small, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
})
