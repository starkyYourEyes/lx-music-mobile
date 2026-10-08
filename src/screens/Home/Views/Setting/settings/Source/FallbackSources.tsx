import { memo } from 'react'
import { View } from 'react-native'
import SubTitle from '../../components/SubTitle'
import Button from '../../components/Button'
import CheckBox from '@/components/common/CheckBox'
import DorpDownMenu from '@/components/common/DorpDownMenu'
import Text from '@/components/common/Text'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { useSources } from './useSources'

export default memo(() => {
  const t = useI18n()
  const sources = useSources()
  const ids = useSettingValue('player.fallbackSources')
  const disabled = useSettingValue('player.disabledFallbackSources')
  const move = (index: number, offset: number) => {
    const next = [...ids]
    ;[next[index], next[index + offset]] = [next[index + offset], next[index]]
    updateSetting({ 'player.fallbackSources': next })
  }
  const menus = sources.filter(source => !ids.includes(source.id)).map(source => ({ action: source.id, label: source.name }))
  return <SubTitle title={t('source_sync_fallbacks')}>
    <Text size={12}>{t('source_sync_fallback_tip')}</Text>
    {ids.map((id, index) => <View key={id} style={{ marginTop: 12 }}>
      <CheckBox check={!disabled.includes(id)} label={`${index + 1}. ${sources.find(source => source.id == id)?.name ?? id}`} onChange={() => {
        updateSetting({ 'player.disabledFallbackSources': disabled.includes(id) ? disabled.filter(item => item != id) : [...disabled, id] })
      }} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 5 }}>
        <Button disabled={index == 0} onPress={() => { move(index, -1) }}>{t('source_sync_up')}</Button>
        <Button disabled={index == ids.length - 1} onPress={() => { move(index, 1) }}>{t('source_sync_down')}</Button>
        <Button onPress={() => { updateSetting({ 'player.fallbackSources': ids.filter(item => item != id), 'player.disabledFallbackSources': disabled.filter(item => item != id) }) }}>{t('source_sync_remove')}</Button>
      </View>
    </View>)}
    {menus.length ? <DorpDownMenu menus={menus} btnStyle={{ paddingVertical: 12 }} onPress={({ action }) => {
      updateSetting({ 'player.fallbackSources': [...ids, action], 'player.disabledFallbackSources': disabled.filter(item => item != action) })
    }}><Text>{t('source_sync_add')} ▾</Text></DorpDownMenu> : null}
  </SubTitle>
})
