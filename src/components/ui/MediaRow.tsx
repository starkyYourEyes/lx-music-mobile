import type { ReactNode } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { IconButton } from './IconButton'
import { size, space } from './tokens'

interface Props {
  leading: ReactNode
  label: string
  selected?: boolean
  onPress: () => void
  onLongPress: () => void
  onMore?: () => void
  moreLabel: string
  children: ReactNode
}

export function MediaRow({ leading, label, selected, onPress, onLongPress, onMore, moreLabel, children }: Props) {
  return (
    <View style={styles.row}>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} style={styles.body} onPress={onPress} onLongPress={onLongPress}>
        {leading}
        <View style={styles.details}>{children}</View>
      </TouchableOpacity>
      {onMore && <IconButton icon="dots-vertical" accessibilityLabel={moreLabel} onPress={onMore} />}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { height: size.row, flexDirection: 'row', alignItems: 'center', paddingLeft: space.gutter, paddingRight: space.small },
  body: { flex: 1, height: '100%', flexDirection: 'row', alignItems: 'center' },
  details: { flex: 1, marginHorizontal: space.medium, overflow: 'hidden' },
})
