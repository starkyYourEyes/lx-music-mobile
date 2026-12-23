import { StyleSheet, TouchableOpacity, useWindowDimensions, View } from 'react-native'
import { useFontSize } from '@/store/common/hook'
import { useTheme } from '@/store/theme/hook'
import Text from './Text'
import { font, radius, size, space } from './tokens'

interface Props {
  title: string
  description?: string
  disabled: boolean
  options: ReadonlyArray<{ id: string, label: string }>
  value: string
  onSelect: (id: string) => void
}

/** Rough width of a line of text: CJK characters are as wide as they are high, the others about half. */
export const lineWidth = (text: string, fontSize: number) => [...text].reduce((width, char) => width + (char > '\u2E80' ? 1 : 0.56), 0) * fontSize

/** Title and choices share a line when both fit; otherwise the choices take the whole line below. */
export function fitsOneLine(title: string, labels: string[], width: number, fontScale: number) {
  const segments = labels.reduce((sum, label) => sum + Math.max(size.touch, lineWidth(label, font.secondary * fontScale) + 2 * styles.thumb.paddingHorizontal + 2 * styles.segment.paddingHorizontal), 0)
  return lineWidth(title, font.title * fontScale) + space.medium + segments <= width
}

export function SegmentedRow({ title, description, disabled, options, value, onSelect }: Props) {
  const theme = useTheme()
  const window = useWindowDimensions()
  const appScale = useFontSize()
  const oneLine = fitsOneLine(title, options.map(option => option.label), Math.min(window.width, 640) - 4 * space.gutter, appScale * window.fontScale)
  return <View style={[styles.row, oneLine && styles.oneLine, disabled && styles.disabled]}>
    <View style={oneLine && styles.copy}>
      <Text size={font.title} color={theme['c-text']}>{title}</Text>
      {description ? <Text size={font.secondary} color={theme['c-text-sub']}>{description}</Text> : null}
    </View>
    <View style={styles.segments}>
      <View style={[styles.track, { backgroundColor: theme['c-surface-2'] }]} />
      {options.map(option => {
        const selected = value === option.id
        return <TouchableOpacity key={option.id} accessibilityRole="radio" disabled={disabled} accessibilityState={{ checked: selected, disabled }}
          accessibilityLabel={title + ' · ' + option.label} onPress={() => { onSelect(option.id) }} style={[styles.segment, !oneLine && styles.share]}>
          {/* A view that only gets a background later on would lose its round corners. */}
          <View collapsable={false} style={[styles.thumb, selected && { backgroundColor: theme['c-text'] }]}>
            <Text size={font.secondary} color={theme[selected ? 'c-bg' : 'c-text']} style={[styles.option, selected && styles.chosen]}>{option.label}</Text>
          </View>
        </TouchableOpacity>
      })}
    </View>
  </View>
}

const styles = StyleSheet.create({
  row: { minHeight: size.setting, justifyContent: 'center', paddingVertical: space.tiny + 2, paddingHorizontal: space.gutter },
  oneLine: { flexDirection: 'row', alignItems: 'center', gap: space.medium },
  copy: { flex: 1 },
  disabled: { opacity: 0.5 },
  segments: { flexDirection: 'row' },
  // The segments are as high as a finger needs; the track behind them is slimmer.
  track: { position: 'absolute', top: space.tiny, bottom: space.tiny, left: 0, right: 0, borderRadius: radius.pill },
  segment: { minWidth: size.touch, minHeight: size.touch, justifyContent: 'center', paddingVertical: 7, paddingHorizontal: 3 },
  share: { flex: 1 },
  thumb: { minHeight: 30, paddingHorizontal: 13, borderRadius: radius.pill, justifyContent: 'center' },
  option: { textAlign: 'center' },
  chosen: { fontWeight: font.medium },
})
