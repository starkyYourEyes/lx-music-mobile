import type { ReactNode } from 'react'
import { Animated, StyleSheet, TouchableOpacity, View } from 'react-native'
import Text from './Text'
import { useTheme } from '@/store/theme/hook'
import { font, size, space } from './tokens'

interface Props {
  title: string
  scrollY: Animated.Value
  left?: ReactNode
  /** Comes and goes with the title. It stands in front of the buttons on the right, so they keep their place. */
  action?: ReactNode
  right?: ReactNode
  onTitleLongPress?: () => void
  showAfter?: number
  /** Status bar above the bar, when the page reaches the top of the screen. */
  inset?: number
}

export function PageHeader({ title, scrollY, left, action, right, onTitleLongPress, showAfter = size.headerThreshold, inset = 0 }: Props) {
  const theme = useTheme()
  const opacity = scrollY.interpolate({
    inputRange: [showAfter, showAfter + size.touch],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  })
  const label = <Text accessibilityRole="header" numberOfLines={1} size={font.sectionTitle} color={theme['c-text']} style={styles.text}>{title}</Text>
  return (
    <View style={[styles.header, { height: size.header + inset, paddingTop: inset }]} pointerEvents="box-none">
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity, backgroundColor: theme['c-bg'] }]} />
      {left}
      <Animated.View pointerEvents={onTitleLongPress ? 'auto' : 'none'} style={[styles.title, { opacity }]}>
        {onTitleLongPress ? <TouchableOpacity accessibilityRole="button" style={styles.touch} onLongPress={onTitleLongPress}>{label}</TouchableOpacity> : label}
      </Animated.View>
      {action && <Animated.View style={{ opacity }}>{action}</Animated.View>}
      {right}
    </View>
  )
}

const styles = StyleSheet.create({
  header: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 1, paddingLeft: space.small, paddingRight: space.gutter, flexDirection: 'row', alignItems: 'center' },
  touch: { minHeight: size.touch, justifyContent: 'center' },
  title: { flex: 1, marginHorizontal: space.tiny },
  text: { fontWeight: font.bold },
})
