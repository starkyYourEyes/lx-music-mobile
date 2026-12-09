import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { SettingRow, radius, size, space } from '@/components/ui'
import { useTheme } from '@/store/theme/hook'

interface ColorOption {
  color: string
  label: string
}

export default function ColorSwatches({ title, options, value, onChange }: {
  title: string
  options: ColorOption[]
  value: string
  onChange: (color: string) => void
}) {
  const theme = useTheme()
  return <SettingRow title={title} control={{
    type: 'custom',
    content: <View style={styles.list}>
      {options.map(({ color, label }) => {
        const checked = color === value
        return <TouchableOpacity key={color} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked }}
          onPress={() => { onChange(color) }}
          style={[styles.item, { borderWidth: checked ? 2 : StyleSheet.hairlineWidth, borderColor: theme[checked ? 'c-text' : 'c-divider'] }]}>
          <View style={[styles.swatch, { backgroundColor: color }]} />
        </TouchableOpacity>
      })}
    </View>,
  }} />
}

const styles = StyleSheet.create({
  list: { flexDirection: 'row', flexWrap: 'wrap', gap: space.small },
  item: { width: size.touch, height: size.touch, borderRadius: radius.card, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 32, height: 32, borderRadius: radius.cover },
})
