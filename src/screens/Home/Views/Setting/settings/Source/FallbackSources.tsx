import { memo, useState } from 'react'
import { FlatList, StyleSheet, TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { ActionSheet } from '@/components/ui/ActionSheet'
import { EmptyState } from '@/components/ui/EmptyState'
import { IconButton } from '@/components/ui/IconButton'
import { PillButton } from '@/components/ui/PillButton'
import { SearchField } from '@/components/ui/SearchField'
import { SettingRow } from '@/components/ui/SettingRow'
import { Sheet } from '@/components/ui/Sheet'
import Text from '@/components/ui/Text'
import { ToggleSwitch } from '@/components/ui/ToggleSwitch'
import { font, size, space } from '@/components/ui/tokens'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import settingState from '@/store/setting/state'
import { useTheme } from '@/store/theme/hook'
import { getFallbackEdit, getFallbackPickerItems, useSources } from './useSources'

export default memo(() => {
  const t = useI18n()
  const theme = useTheme()
  const sources = useSources()
  const ids = useSettingValue('player.fallbackSources')
  const disabled = useSettingValue('player.disabledFallbackSources')
  const [mode, setMode] = useState<'manage' | 'add' | null>(null)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const { visible, selectedIds } = getFallbackPickerItems(sources, ids, query, selected)
  const openPicker = () => {
    setQuery('')
    setSelected([])
    setMode('add')
  }

  const addSelected = () => {
    const current = settingState.setting
    const order = current['player.fallbackSources']
    const additions = selectedIds.filter(id => !order.includes(id))
    if (additions.length) {
      updateSetting({
        'player.fallbackSources': [...order, ...additions],
        'player.disabledFallbackSources': current['player.disabledFallbackSources'].filter(id => !additions.includes(id)),
      })
    }
    setMode('manage')
  }

  const openMenu = (id: string, label: string, index: number) => {
    void ActionSheet.show({
      header: { title: label },
      items: [
        { id: 'up', icon: 'chevron-up', label: t('source_sync_up'), disabled: index === 0 },
        { id: 'down', icon: 'chevron-down', label: t('source_sync_down'), disabled: index === ids.length - 1 },
        { id: 'remove', icon: 'remove', label: t('source_sync_remove'), danger: true, group: true },
      ],
      onSelect: action => {
        const patch = getFallbackEdit(settingState.setting, id, action)
        if (patch) updateSetting(patch)
      },
    })
  }

  const adding = mode === 'add'
  const close = () => { setMode(adding ? 'manage' : null) }
  const names = new Map(sources.map(source => [source.id, source.label]))
  const configured = ids.map(id => ({ id, label: names.get(id) ?? id }))
  return <>
    <SettingRow title={t('source_sync_fallbacks')} description={t('source_sync_fallback_tip')}
      control={{ type: 'link', detail: String(ids.length), onPress: () => { setMode('manage') } }} />
    {mode && <Sheet height={0.85} title={t(adding ? 'source_sync_add' : 'source_sync_fallbacks')} onClose={close}>
      {adding && <View style={styles.search}>
        <SearchField raised value={query} onChangeText={setQuery} placeholder={t('setting_basic_source_fallback_search')}
          accessibilityLabel={t('setting_basic_source_fallback_search')} />
      </View>}
      <FlatList key={mode} style={styles.grow} data={adding ? visible : configured} keyExtractor={item => item.id}
        keyboardShouldPersistTaps="handled" getItemLayout={(_, index) => ({ length: size.action, offset: size.action * index, index })}
        ListEmptyComponent={<EmptyState icon={adding ? 'search-2' : 'waveform'} title={t(adding ? 'setting_basic_source_fallback_no_match' : 'source_sync_fallback_empty')} />}
        renderItem={({ item, index }) => {
          const checked = adding ? selected.includes(item.id) : !disabled.includes(item.id)
          const label = adding ? item.label : `${index + 1}. ${item.label}`
          const toggle = () => {
            if (adding) {
              setSelected(previous => previous.includes(item.id) ? previous.filter(id => id !== item.id) : [...previous, item.id])
              return
            }
            const previous = settingState.setting['player.disabledFallbackSources']
            updateSetting({ 'player.disabledFallbackSources': previous.includes(item.id) ? previous.filter(id => id !== item.id) : [...previous, item.id] })
          }
          return <View style={styles.entry}>
            <TouchableOpacity style={styles.option} accessibilityRole={adding ? 'checkbox' : 'switch'} accessibilityState={{ checked }}
              accessibilityLabel={label} onPress={toggle}>
              {adding && <Icon name={checked ? 'checkbox-marked' : 'checkbox-blank-outline'} rawSize={size.icon} color={theme[checked ? 'c-accent' : 'c-text-sub']} />}
              <Text size={font.title} numberOfLines={1} ellipsizeMode="middle" style={styles.grow} color={theme['c-text']}>{label}</Text>
              {!adding && <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
                <ToggleSwitch value={checked} />
              </View>}
            </TouchableOpacity>
            {!adding && <IconButton quiet icon="dots-vertical" accessibilityLabel={label + ' · ' + t('ui_open_menu')}
              onPress={() => { openMenu(item.id, item.label, index) }} />}
          </View>
        }} />
      <View style={styles.footer}>
        {adding
          ? <>
              <PillButton label={t('setting_basic_source_fallback_cancel')} onPress={close} />
              <PillButton primary disabled={!selectedIds.length} label={t('setting_basic_source_fallback_confirm', { count: selectedIds.length })} onPress={addSelected} />
            </>
          : <PillButton primary icon="plus" label={t('source_sync_add')} onPress={openPicker} />}
      </View>
    </Sheet>}
  </>
})

const styles = StyleSheet.create({
  entry: { height: size.action, flexDirection: 'row', alignItems: 'center', paddingRight: space.small },
  grow: { flex: 1 },
  search: { flexDirection: 'row', paddingHorizontal: space.gutter, paddingBottom: space.small },
  option: { height: size.action, flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.medium, paddingHorizontal: space.gutter },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', gap: space.small, paddingHorizontal: space.gutter, paddingVertical: space.medium },
})
