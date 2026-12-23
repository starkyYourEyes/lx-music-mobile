import type { ReactNode } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { IconButton } from './IconButton'
import { radius, size, space } from './tokens'

interface Props {
  leading: ReactNode
  label: string
  selected?: boolean
  active?: boolean
  onPress: () => void
  onLongPress: () => void
  onMore?: () => void
  moreLabel: string
  children: ReactNode
}

export function MediaRow({ leading, label, selected, active, onPress, onLongPress, onMore, moreLabel, children }: Props) {
  const theme = useTheme()
  return (
    <View style={styles.row}>
      {active && <View style={[styles.highlight, { backgroundColor: theme['c-surface-1'] }]} />}
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} style={styles.body} onPress={onPress} onLongPress={onLongPress}>
        {leading}
        <View style={styles.details}>{children}</View>
      </TouchableOpacity>
      {onMore && <IconButton icon="dots-vertical" quiet accessibilityLabel={moreLabel} onPress={onMore} />}
    </View>
  )
}

const styles = StyleSheet.create({
  highlight: { position: 'absolute', top: 2, bottom: 2, left: space.small, right: space.small, borderRadius: radius.card },
  row: { height: size.row, flexDirection: 'row', alignItems: 'center', paddingLeft: space.gutter, paddingRight: space.small },
  body: { flex: 1, height: '100%', flexDirection: 'row', alignItems: 'center' },
  details: { flex: 1, marginHorizontal: space.medium, overflow: 'hidden' },
})
