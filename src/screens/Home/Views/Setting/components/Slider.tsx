import { useState } from 'react'
import { StyleSheet } from 'react-native'
import NativeSlider from '@react-native-community/slider'
import { SettingRow, size, space } from '@/components/ui'
import { useTheme } from '@/store/theme/hook'

interface Props {
  title: string
  value: number
  minimumValue: number
  maximumValue: number
  step?: number
  unit?: string
  onCommit: (value: number) => void
}

export default function Slider({ title, value, minimumValue, maximumValue, step = 1, unit = '', onCommit }: Props) {
  const theme = useTheme()
  const [preview, setPreview] = useState<number | null>(null)
  const displayed = preview ?? value
  const detail = String(displayed) + unit

  return <SettingRow title={title} control={{
    type: 'custom',
    detail,
    content: <NativeSlider accessibilityLabel={title} accessibilityRole="adjustable"
      accessibilityValue={{ min: minimumValue, max: maximumValue, now: displayed, text: detail }}
      style={styles.slider} minimumValue={minimumValue} maximumValue={maximumValue} step={step} value={value}
      minimumTrackTintColor={theme['c-accent']} maximumTrackTintColor={theme['c-text-sub']} thumbTintColor={theme['c-accent']}
      onValueChange={setPreview} onSlidingComplete={next => {
        setPreview(null)
        if (next !== value) onCommit(next)
      }} />,
  }} />
}

const styles = StyleSheet.create({
  // Android keeps room for the thumb at both ends; without it the track lines up with the text.
  slider: { height: size.touch - space.small, marginHorizontal: -space.medium },
})
