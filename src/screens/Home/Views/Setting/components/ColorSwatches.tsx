import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { SettingRow, radius, size, space } from '@/components/ui'
import { useTheme } from '@/store/theme/hook'
import { parseRgb } from '@/utils/color'

interface ColorOption {
  color: string
  label: string
}

const isLight = (color: string) => {
  const [r, g, b] = parseRgb(color) ?? [0, 0, 0]
  return r * 0.299 + g * 0.587 + b * 0.114 > 150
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
    detail: options.find(({ color }) => color === value)?.label,
    content: <View style={styles.list}>
      {options.map(({ color, label }) => {
        const checked = color === value
        return <TouchableOpacity key={color} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked }}
          onPress={() => { onChange(color) }} style={styles.item}>
          <View style={[styles.ring, checked && { borderColor: theme['c-text'] }]}>
            <View style={[styles.swatch, { backgroundColor: color, borderColor: theme['c-divider'] }]}>
              {checked ? <Icon name="check" rawSize={size.iconSmall} color={isLight(color) ? '#121212' : '#FFFFFF'} /> : null}
            </View>
          </View>
        </TouchableOpacity>
      })}
    </View>,
  }} />
}

const styles = StyleSheet.create({
  // The first swatch lines up with the title although its touch area reaches further.
  list: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.tiny, marginHorizontal: -space.tiny },
  item: { width: size.touch, height: size.touch, alignItems: 'center', justifyContent: 'center' },
  ring: { width: 38, height: 38, borderRadius: radius.pill, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 30, height: 30, borderRadius: radius.pill, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
})
