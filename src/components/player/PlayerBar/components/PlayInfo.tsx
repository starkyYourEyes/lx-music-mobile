import { StyleSheet, View } from 'react-native'
import { useComponentIds } from '@/store/common/hook'
import { useProgress } from '@/store/player/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import { seek } from '@/core/player/player'
import { seekEdge } from '../miniDrag'

const clamp = (value: number) => Math.min(1, Math.max(0, value))

/** The line on the bottom edge. The bar itself follows the finger; this shows the result and serves screen readers. */
export default function ProgressLine({ componentId, preview }: { componentId?: string, preview: number | null }) {
  const theme = useTheme()
  const t = useI18n()
  const ids = useComponentIds()
  const stack = Object.values(ids)
  const visible = stack[stack.length - 1] == (componentId ?? ids.home)
  const { nowPlayTime, maxPlayTime } = useProgress(visible)
  const progress = maxPlayTime > 0 ? clamp(nowPlayTime / maxPlayTime) : 0
  const enabled = useSettingValue('common.allowProgressBarSeek') && maxPlayTime > 0
  const position = (enabled ? preview : null) ?? progress
  return <View style={styles.edge}
    accessible={enabled} accessibilityRole="adjustable" accessibilityLabel={t('ui_seek')}
    accessibilityValue={{ min: 0, max: 100, now: Math.round(position * 100) }}
    accessibilityActions={enabled ? [{ name: 'increment' }, { name: 'decrement' }] : []}
    onAccessibilityAction={({ nativeEvent }) => {
      if (enabled) seek(clamp(progress + (nativeEvent.actionName == 'increment' ? 0.05 : -0.05)) * maxPlayTime)
    }}>
    <View style={[styles.line, preview != null && styles.dragging, { backgroundColor: theme['c-divider'] }]}>
      <View style={{ width: `${position * 100}%`, height: '100%', backgroundColor: theme['c-accent'] }} />
    </View>
  </View>
}
const styles = StyleSheet.create({
  edge: { position: 'absolute', bottom: 0, left: 0, right: 0, height: seekEdge, justifyContent: 'flex-end' },
  line: { height: 2 },
  dragging: { height: 4 },
})
