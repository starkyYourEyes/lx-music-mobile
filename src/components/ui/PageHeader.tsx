import type { ReactNode } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import Text from './Text'
import { useTheme } from '@/store/theme/hook'
import { font, size, space } from './tokens'

interface Props {
  title: string
  scrollY: Animated.Value
  left?: ReactNode
  right?: ReactNode
  showAfter?: number
}

export function PageHeader({ title, scrollY, left, right, showAfter = size.headerThreshold }: Props) {
  const theme = useTheme()
  const opacity = scrollY.interpolate({
    inputRange: [showAfter, showAfter + size.touch],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  })
  return (
    <View style={styles.header} pointerEvents="box-none">
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity, backgroundColor: theme['c-bg'] }]} />
      {left}
      <Animated.View pointerEvents="none" style={[styles.title, { opacity }]}>
        <Text accessibilityRole="header" numberOfLines={1} size={font.pageTitle} color={theme['c-text']} style={styles.text}>{title}</Text>
      </Animated.View>
      {right}
    </View>
  )
}

const styles = StyleSheet.create({
  header: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 1, height: size.header, paddingHorizontal: space.small, flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1, marginHorizontal: space.small },
  text: { fontWeight: font.bold },
})
