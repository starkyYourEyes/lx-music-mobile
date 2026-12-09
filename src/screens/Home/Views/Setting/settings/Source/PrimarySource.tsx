import { memo, useEffect, useState } from 'react'
import { View } from 'react-native'
import SubTitle from '../../components/SubTitle'
import DorpDownMenu from '@/components/common/DorpDownMenu'
import Text from '@/components/common/Text'
import Button from '@/components/common/Button'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useStatus } from '@/store/userApi'
import { setApiSource } from '@/core/apiSource'
import { useI18n } from '@/lang'
import { groupSourcesByRepository, resolvePrimaryGroup, toSourceMenuItem, useSources, type SourceGroupKey } from './useSources'

export default memo(() => {
  const t = useI18n()
  const theme = useTheme()
  const sources = useSources()
  const selected = useSettingValue('common.apiSource')
  const status = useStatus()
  const current = sources.find(source => source.id == selected)
  const groups = groupSourcesByRepository(sources)
  const [chosenGroup, setChosenGroup] = useState<SourceGroupKey | null>(null)
  const activeGroup = resolvePrimaryGroup(chosenGroup, selected, groups)
  const primaryIsAvailable = current != null
  useEffect(() => {
    // Wait for the saved source to load, then keep the tab even if an update removes it.
    if (chosenGroup == null && primaryIsAvailable) setChosenGroup(activeGroup)
  }, [chosenGroup, primaryIsAvailable, activeGroup])
  const items = groups.find(group => group.key == activeGroup)!.items
  return <SubTitle title={t('source_sync_primary')}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 2 }}>
      {groups.map(({ key }) => <Button key={key} accessibilityRole="tab" accessibilityState={{ selected: key == activeGroup }}
        style={{
          flexGrow: 1,
          minHeight: 44,
          borderRadius: 4,
          paddingHorizontal: 6,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: theme[key == activeGroup ? 'c-primary-background-active' : 'c-button-background'],
        }}
        onPress={() => { setChosenGroup(key) }}>
        <Text size={13} color={theme[key == activeGroup ? 'c-primary-font-active' : 'c-button-font']}>
          {key == 'other' ? t('setting_basic_source_group_other') : key}
        </Text>
      </Button>)}
    </View>
    {items.length ? <DorpDownMenu menus={items.map(toSourceMenuItem)} activeId={selected}
      onPress={({ action }) => { setApiSource(action) }} btnStyle={{ paddingVertical: 12, paddingHorizontal: 8 }}>
      <Text>{items.find(item => item.id == selected)?.label ?? t('source_sync_choose')} ▾</Text>
    </DorpDownMenu> : <Text size={13} style={{ marginVertical: 10 }}>{t('setting_basic_source_group_empty')}</Text>}
    {current && !items.includes(current) ? <Text>{current.label}</Text> : null}
    <Text size={12}>{current?.builtin ? t('source_sync_gd_support') : t('source_sync_script_support')}</Text>
    {current && !current.builtin ? <Text size={12}>{t(status.status ? 'setting_basic_source_status_success' : status.message == 'initing' ? 'setting_basic_source_status_initing' : 'setting_basic_source_status_failed')}</Text> : null}
  </SubTitle>
})
