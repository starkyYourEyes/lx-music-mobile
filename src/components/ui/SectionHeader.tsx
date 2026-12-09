import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native'
import Text from './Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { IconButton } from './IconButton'
import { font, size, space } from './tokens'

interface Props {
  title: string
  onShowAll?: () => void
  onRefresh?: () => void
  loading?: boolean
}

export function SectionHeader({ title, onShowAll, onRefresh, loading }: Props) {
  const theme = useTheme()
  const t = useI18n()
  return (
    <View style={styles.row}>
      <Text accessibilityRole="header" numberOfLines={1} size={font.sectionTitle} color={theme['c-text']} style={styles.title}>{title}</Text>
      {loading
        ? <ActivityIndicator accessibilityLabel={t('loading')} style={styles.action} color={theme['c-accent']} />
        : onRefresh && <IconButton icon="available_updates" accessibilityLabel={t('ui_refresh_section', { title })} onPress={onRefresh} />}
      {onShowAll && <TouchableOpacity accessibilityRole="button" style={styles.action} onPress={onShowAll}>
        <Text size={font.secondary} color={theme['c-text-sub']}>{t('phase1_view_all')}</Text>
      </TouchableOpacity>}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: size.touch, paddingHorizontal: space.gutter },
  title: { flex: 1, fontWeight: font.bold, marginRight: space.small },
  action: { minHeight: size.touch, minWidth: size.touch, justifyContent: 'center', alignItems: 'center' },
})
