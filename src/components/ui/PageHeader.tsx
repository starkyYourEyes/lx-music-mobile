import type { ReactNode } from 'react'
import { Animated, StyleSheet, TouchableOpacity, View } from 'react-native'
import Text from './Text'
import { useTheme } from '@/store/theme/hook'
import { font, size, space } from './tokens'

interface Props {
  title: string
  scrollY: Animated.Value
  left?: ReactNode
  right?: ReactNode
  onTitleLongPress?: () => void
  showAfter?: number
}

export function PageHeader({ title, scrollY, left, right, onTitleLongPress, showAfter = size.headerThreshold }: Props) {
  const theme = useTheme()
  const opacity = scrollY.interpolate({
    inputRange: [showAfter, showAfter + size.touch],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  })
  const label = <Text accessibilityRole="header" numberOfLines={1} size={font.pageTitle} color={theme['c-text']} style={styles.text}>{title}</Text>
  return (
    <View style={styles.header} pointerEvents="box-none">
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity, backgroundColor: theme['c-bg'] }]} />
      {left}
      <Animated.View pointerEvents={onTitleLongPress ? 'auto' : 'none'} style={[styles.title, { opacity }]}>
        {onTitleLongPress ? <TouchableOpacity accessibilityRole="button" style={styles.touch} onLongPress={onTitleLongPress}>{label}</TouchableOpacity> : label}
      </Animated.View>
      {right}
    </View>
  )
}

const styles = StyleSheet.create({
  header: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 1, height: size.header, paddingLeft: space.small, paddingRight: space.gutter, flexDirection: 'row', alignItems: 'center' },
  touch: { minHeight: size.touch, justifyContent: 'center' },
  title: { flex: 1, marginHorizontal: space.small },
  text: { fontWeight: font.bold },
})
