import { forwardRef } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import type { InputType } from '@/components/common/Input'
import { useSourceListI18n } from '@/components/SourceSelector'
import { ActionSheet, font, radius, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { useI18n } from '@/lang'
import type { Source } from '@/store/search/music/state'
import type { SearchType } from '@/store/search/state'
import { useTheme } from '@/store/theme/hook'
import SearchTypeSelector from '../SearchTypeSelector'
import SearchInput, { type SearchInputProps } from './SearchInput'

interface Props extends SearchInputProps {
  filters?: { source: Source, type: SearchType }
  sources: Source[]
  onFiltersChange: (type: SearchType, source: Source) => void
}

export default forwardRef<InputType, Props>(({ filters, sources, onFiltersChange, ...inputProps }, ref) => {
  const theme = useTheme()
  const t = useI18n()
  const platforms = useSourceListI18n(sources)
  const label = platforms.find(item => item.action == filters?.source)?.label
  const choosePlatform = () => {
    if (!filters) return
    void ActionSheet.show({
      header: { title: t('ui_choose_platform') },
      items: platforms.map(({ action, label }) => ({ id: action, label, icon: 'album', disabled: action == filters.source })),
      onSelect: id => {
        const platform = platforms.find(item => item.action == id)
        if (platform) onFiltersChange(filters.type, platform.action)
      },
    })
  }
  return <View style={styles.header}>
    <View style={[styles.field, { backgroundColor: theme['c-surface-2'] }]}>
      <Icon name="search-2" rawSize={size.iconLarge} color={theme['c-text']} />
      <SearchInput ref={ref} {...inputProps} />
    </View>
    {filters && <View style={styles.filters}>
      <View style={styles.types}><SearchTypeSelector type={filters.type} onChange={type => { onFiltersChange(type, filters.source) }} /></View>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('ui_choose_platform') + ' · ' + label}
        onPress={choosePlatform} style={[styles.platform, { borderColor: theme['c-divider'] }]}>
        <Text numberOfLines={1} size={font.secondary} style={styles.platformName}>{label}</Text>
        <Icon name="chevron-right" style={{ transform: [{ rotate: '90deg' }] }} rawSize={size.iconSmall} color={theme['c-text-sub']} />
      </TouchableOpacity>
    </View>}
  </View>
})

const styles = StyleSheet.create({
  header: { paddingVertical: space.small, gap: space.small },
  field: { flexDirection: 'row', alignItems: 'center', minHeight: size.action, borderRadius: radius.card, marginHorizontal: space.gutter, paddingLeft: space.gutter },
  filters: { flexDirection: 'row', alignItems: 'center', paddingRight: space.gutter },
  types: { flex: 1, minWidth: 0 },
  platform: { maxWidth: '40%', minHeight: size.touch, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: space.medium, flexDirection: 'row', gap: space.tiny, alignItems: 'center' },
  platformName: { flexShrink: 1 },
})
