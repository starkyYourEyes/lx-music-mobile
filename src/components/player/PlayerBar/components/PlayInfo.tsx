import { useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useComponentIds } from '@/store/common/hook'
import { useProgress } from '@/store/player/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import Text from '@/components/common/Text'
import { formatPlayTime2 } from '@/utils/common'

const clamp = (value: number) => Math.min(1, Math.max(0, value))

export default function ProgressLine({ componentId }: { componentId?: string }) {
  const theme = useTheme()
  const t = useI18n()
  const ids = useComponentIds()
  const stack = Object.values(ids)
  const visible = stack[stack.length - 1] == (componentId ?? ids.home)
  const { nowPlayTime, maxPlayTime } = useProgress(visible)
  const progress = maxPlayTime > 0 ? clamp(nowPlayTime / maxPlayTime) : 0
  const allowSeek = useSettingValue('common.allowProgressBarSeek')
  const width = useRef(0)
  const left = useRef(0)
  const [preview, setPreview] = useState<number | null>(null)
  const fraction = (pageX: number) => clamp((pageX - left.current) / width.current)
  const seek = (fraction: number) => { global.app_event.setProgress(clamp(fraction) * maxPlayTime) }
  const enabled = allowSeek && maxPlayTime > 0
  const position = (enabled ? preview : null) ?? progress
  return <View style={[styles.touch, enabled && styles.seekTarget]} onLayout={event => { width.current = event.nativeEvent.layout.width }}
    accessible={enabled} accessibilityRole="adjustable" accessibilityLabel={t('ui_seek')}
    accessibilityValue={{ min: 0, max: 100, now: Math.round(position * 100) }}
    accessibilityActions={enabled ? [{ name: 'increment' }, { name: 'decrement' }] : []}
    onAccessibilityAction={({ nativeEvent }) => { if (enabled) seek(progress + (nativeEvent.actionName == 'increment' ? 0.05 : -0.05)) }}
    onStartShouldSetResponder={() => enabled && width.current > 0}
    onResponderGrant={({ nativeEvent }) => {
      left.current = nativeEvent.pageX - nativeEvent.locationX
      setPreview(fraction(nativeEvent.pageX))
    }}
    onResponderMove={({ nativeEvent }) => { setPreview(fraction(nativeEvent.pageX)) }}
    onResponderRelease={({ nativeEvent }) => {
      if (enabled) seek(fraction(nativeEvent.pageX))
      setPreview(null)
    }}
    onResponderTerminate={() => { setPreview(null) }}>
    {enabled && <View pointerEvents="none" style={styles.times}>
      <Text size={12} color={theme['c-text-sub']}>{formatPlayTime2(position * maxPlayTime)}</Text>
      <Text size={12} color={theme['c-text-sub']}>{formatPlayTime2(maxPlayTime)}</Text>
    </View>}
    <View pointerEvents="none" style={[styles.line, { backgroundColor: theme['c-divider'] }]}>
      <View style={{ width: `${position * 100}%`, height: 2, backgroundColor: theme['c-accent'] }} />
    </View>
  </View>
}
const styles = StyleSheet.create({
  touch: { height: 6, justifyContent: 'flex-end' },
  seekTarget: { height: 44 },
  times: { flex: 1, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  line: { height: 2 },
})
