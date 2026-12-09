import { useState } from 'react'
import NativeSlider from '@react-native-community/slider'
import { SettingRow, size } from '@/components/ui'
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
  const description = String(displayed) + unit

  return <SettingRow title={title} description={description} control={{
    type: 'custom',
    content: <NativeSlider accessibilityLabel={title} accessibilityRole="adjustable"
      accessibilityValue={{ min: minimumValue, max: maximumValue, now: displayed, text: description }}
      style={{ height: size.touch }} minimumValue={minimumValue} maximumValue={maximumValue} step={step} value={value}
      minimumTrackTintColor={theme['c-accent']} maximumTrackTintColor={theme['c-surface-2']} thumbTintColor={theme['c-accent']}
      onValueChange={setPreview} onSlidingComplete={next => {
        setPreview(null)
        if (next !== value) onCommit(next)
      }} />,
  }} />
}
