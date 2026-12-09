import { memo, useRef, useState } from 'react'
import { FlatList, View } from 'react-native'
import SubTitle from '../../components/SubTitle'
import Button from '../../components/Button'
import CheckBox from '@/components/common/CheckBox'
import Dialog, { type DialogType } from '@/components/common/Dialog'
import Input from '@/components/common/Input'
import Text from '@/components/common/Text'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { getFallbackPickerItems, useSources } from './useSources'

export default memo(() => {
  const t = useI18n()
  const sources = useSources()
  const ids = useSettingValue('player.fallbackSources')
  const disabled = useSettingValue('player.disabledFallbackSources')
  const picker = useRef<DialogType>(null)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const { visible, selectedIds } = getFallbackPickerItems(sources, ids, query, selected)
  const openPicker = () => {
    setQuery('')
    setSelected([])
    picker.current?.setVisible(true)
  }
  const addSelected = () => {
    if (!selectedIds.length) return
    updateSetting({
      'player.fallbackSources': [...ids, ...selectedIds],
      'player.disabledFallbackSources': disabled.filter(id => !selectedIds.includes(id)),
    })
    picker.current?.setVisible(false)
  }
  const move = (index: number, offset: number) => {
    const next = [...ids]
    ;[next[index], next[index + offset]] = [next[index + offset], next[index]]
    updateSetting({ 'player.fallbackSources': next })
  }
  return <SubTitle title={t('source_sync_fallbacks')}>
    <Text size={12}>{t('source_sync_fallback_tip')}</Text>
    {ids.map((id, index) => <View key={id} style={{ marginTop: 12 }}>
      <CheckBox check={!disabled.includes(id)} label={`${index + 1}. ${sources.find(source => source.id == id)?.label ?? id}`} onChange={() => {
        updateSetting({ 'player.disabledFallbackSources': disabled.includes(id) ? disabled.filter(item => item != id) : [...disabled, id] })
      }} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 5 }}>
        <Button disabled={index == 0} onPress={() => { move(index, -1) }}>{t('source_sync_up')}</Button>
        <Button disabled={index == ids.length - 1} onPress={() => { move(index, 1) }}>{t('source_sync_down')}</Button>
        <Button onPress={() => { updateSetting({ 'player.fallbackSources': ids.filter(item => item != id), 'player.disabledFallbackSources': disabled.filter(item => item != id) }) }}>{t('source_sync_remove')}</Button>
      </View>
    </View>)}
    <Button style={{ alignSelf: 'flex-start', marginTop: 8 }} onPress={openPicker}>{t('source_sync_add')}</Button>
    <Dialog ref={picker} title={t('source_sync_add')} height="72%">
      <View style={{ flex: 1, padding: 12 }}>
        <View><Input clearBtn value={query} onChangeText={setQuery} placeholder={t('setting_basic_source_fallback_search')} /></View>
        <FlatList data={visible} keyExtractor={item => item.id} keyboardShouldPersistTaps="handled"
          ListEmptyComponent={<Text size={13}>{t('setting_basic_source_fallback_no_match')}</Text>}
          renderItem={({ item }) => <CheckBox check={selected.includes(item.id)} label={item.label} marginBottom={6}
            onChange={() => { setSelected(previous => previous.includes(item.id) ? previous.filter(id => id != item.id) : [...previous, item.id]) }} />} />
        <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 8 }}>
          <Button onPress={() => picker.current?.setVisible(false)}>{t('setting_basic_source_fallback_cancel')}</Button>
          <Button disabled={!selectedIds.length} onPress={addSelected}>{t('setting_basic_source_fallback_confirm', { count: selectedIds.length })}</Button>
        </View>
      </View>
    </Dialog>
  </SubTitle>
})
