import { forwardRef } from 'react'
import { StyleSheet, View } from 'react-native'
import type { InputType } from '@/components/common/Input'
import PlatformPicker from '@/components/PlatformPicker'
import { ChipBar, IconButton, SearchField, size, space } from '@/components/ui'
import { useI18n } from '@/lang'
import type { Source } from '@/store/search/music/state'
import type { SearchType } from '@/store/search/state'
import { AccountButton } from '../../Vertical/DrawerAccount'

interface Props {
  landscape: boolean
  value: string
  onChangeText: (text: string) => void
  onSubmit: (text: string) => void
  onFocus: () => void
  onBlur: () => void
  /** Set while there is something to go back from. */
  onBack?: () => void
  filters?: { source: Source, type: SearchType }
  sources: Source[]
  onFiltersChange: (type: SearchType, source: Source) => void
}

export default forwardRef<InputType, Props>(({ landscape, value, onChangeText, onSubmit, onFocus, onBlur, onBack, filters, sources, onFiltersChange }, ref) => {
  const t = useI18n()
  return <View>
    <View style={[styles.bar, landscape && styles.wide]}>
      {landscape ? null : onBack ? <IconButton icon="chevron-left" accessibilityLabel={t('back')} onPress={onBack} /> : <AccountButton />}
      <SearchField ref={ref} value={value} placeholder={t('ui_search_placeholder')} accessibilityLabel={t('ui_search_placeholder')}
        onChangeText={text => { onChangeText(text); onFocus() }} onFocus={onFocus} onPressIn={onFocus} onBlur={onBlur}
        onSubmitEditing={({ nativeEvent }) => { onSubmit(nativeEvent.text) }} />
    </View>
    {filters && <View style={styles.filters}>
      <View style={styles.types}><ChipBar endPadding={space.small} value={filters.type} items={[
        { id: 'music', label: t('search_type_music') },
        { id: 'songlist', label: t('search_type_songlist') },
      ]} onChange={id => { if (id == 'music' || id == 'songlist') onFiltersChange(id, filters.source) }} /></View>
      <PlatformPicker sources={sources} value={filters.source} onChange={source => { onFiltersChange(filters.type, source) }} />
    </View>}
  </View>
})

const styles = StyleSheet.create({
  bar: { minHeight: size.header, paddingLeft: space.medium, paddingRight: space.gutter, flexDirection: 'row', alignItems: 'center', gap: space.small },
  wide: { paddingLeft: space.gutter },
  filters: { minHeight: size.touch, flexDirection: 'row', alignItems: 'center', paddingRight: space.gutter },
  types: { flex: 1, minWidth: 0 },
})
