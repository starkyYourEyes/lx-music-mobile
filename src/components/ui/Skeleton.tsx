import { View, StyleSheet } from 'react-native'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { font, radius, size, space } from './tokens'

export function Skeleton({ variant, width = size.shelfCard }: { variant: 'row' | 'card' | 'shelf', width?: number }) {
  const theme = useTheme()
  const t = useI18n()
  const fill = { backgroundColor: theme['c-surface-2'], borderRadius: radius.cover }
  const lines = <View style={styles.lines}>
    <View style={[fill, styles.title]} />
    <View style={[fill, styles.subtitle]} />
  </View>
  const card = <View style={[styles.card, { width }]}>
    <View style={[fill, { height: width }]} />
    {lines}
  </View>
  return <View accessible accessibilityLabel={t('loading')} accessibilityState={{ busy: true }}>
    {variant === 'row'
      ? <View style={styles.row}><View style={[fill, styles.cover]} />{lines}</View>
      : variant === 'card' ? card : <View style={styles.shelf}>{card}{card}{card}</View>}
  </View>
}

const styles = StyleSheet.create({
  row: { height: size.row, paddingHorizontal: space.gutter, flexDirection: 'row', alignItems: 'center', gap: space.medium },
  cover: { height: size.cover, width: size.cover },
  lines: { flexGrow: 1, justifyContent: 'center', gap: space.tiny },
  title: { height: font.title, width: '70%' },
  subtitle: { height: font.caption, width: '45%' },
  card: { gap: space.small },
  shelf: { flexDirection: 'row', gap: space.medium, overflow: 'hidden' },
})
