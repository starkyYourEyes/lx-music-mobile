import type { ReactNode } from 'react'
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import Text from './Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { IconButton } from './IconButton'
import { font, size, space } from './tokens'

interface Props {
  title: string
  /** The title itself opens the full list. */
  onShowAll?: () => void
  onRefresh?: () => void
  loading?: boolean
  children?: ReactNode
}

export function SectionHeader({ title, onShowAll, onRefresh, loading, children }: Props) {
  const theme = useTheme()
  const t = useI18n()
  const heading = <Text accessibilityRole="header" numberOfLines={1} size={font.sectionTitle} color={theme['c-text']} style={styles.title}>{title}</Text>
  return (
    <View style={styles.row}>
      {onShowAll
        ? <TouchableOpacity accessibilityRole="button" accessibilityLabel={title + ' · ' + t('phase1_view_all')} style={styles.link} onPress={onShowAll}>
            {heading}
            <Icon name="chevron-right" rawSize={size.icon} color={theme['c-text-sub']} />
          </TouchableOpacity>
        : <View style={styles.link}>{heading}</View>}
      {loading
        ? <ActivityIndicator accessibilityLabel={t('loading')} style={styles.action} color={theme['c-text-sub']} />
        : onRefresh && <IconButton quiet icon="available_updates" accessibilityLabel={t('ui_refresh_section', { title })} onPress={onRefresh} />}
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  // The icons end on the page margin although their touch area reaches further.
  row: { flexDirection: 'row', alignItems: 'center', minHeight: size.touch, paddingLeft: space.gutter, paddingRight: space.gutter - (size.touch - size.icon) / 2 },
  link: { flex: 1, minHeight: size.touch, flexDirection: 'row', alignItems: 'center', gap: 2 },
  title: { flexShrink: 1, fontWeight: font.bold },
  action: { minHeight: size.touch, minWidth: size.touch, justifyContent: 'center', alignItems: 'center' },
})
