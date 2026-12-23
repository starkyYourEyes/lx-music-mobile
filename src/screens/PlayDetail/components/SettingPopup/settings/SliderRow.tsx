import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import Slider, { type SliderProps } from '@/components/common/Slider'
import { font, space } from '@/components/ui/tokens'
import Text from '@/components/ui/Text'
import { useTheme } from '@/store/theme/hook'

export default function SliderRow({ label, value, action, ...slider }: Omit<SliderProps, 'value'> & {
  label: string
  value: { shown: string, position: number }
  action?: ReactNode
}) {
  const theme = useTheme()
  return <View style={styles.row}>
    <View style={styles.header}>
      <Text size={font.title} style={styles.label}>{label}</Text>
      {action}
      <Text size={font.secondary} color={theme['c-text-sub']}>{value.shown}</Text>
    </View>
    <Slider {...slider} value={value.position} />
  </View>
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: space.gutter, paddingTop: space.small },
  header: { minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: space.medium },
  label: { flex: 1 },
})
