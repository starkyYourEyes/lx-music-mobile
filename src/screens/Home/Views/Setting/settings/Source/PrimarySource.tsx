import { memo, useEffect, useState } from 'react'
import { SettingRow } from '@/components/ui/SettingRow'
import { useSettingValue } from '@/store/setting/hook'
import { useStatus } from '@/store/userApi'
import { setApiSource } from '@/core/apiSource'
import { useI18n } from '@/lang'
import { groupSourcesByRepository, resolvePrimaryGroup, toSourceMenuItem, useSources, type SourceGroupKey } from './useSources'

export default memo(() => {
  const t = useI18n()
  const sources = useSources()
  const selected = useSettingValue('common.apiSource')
  const status = useStatus()
  const current = sources.find(source => source.id === selected)
  const groups = groupSourcesByRepository(sources)
  const [chosenGroup, setChosenGroup] = useState<SourceGroupKey | null>(null)
  const activeGroup = resolvePrimaryGroup(chosenGroup, selected, groups)
  const primaryIsAvailable = current != null
  useEffect(() => {
    // Bind the tab once the saved source loads, even if a later update removes the source.
    if (chosenGroup == null && primaryIsAvailable) setChosenGroup(activeGroup)
  }, [chosenGroup, primaryIsAvailable, activeGroup])

  const items = groups.find(group => group.key === activeGroup)!.items
  const details: string[] = []
  if (current) {
    if (!items.includes(current)) details.push(current.label)
    details.push(t(current.builtin ? 'source_sync_gd_support' : 'source_sync_script_support'))
    if (!current.builtin) details.push(t(status.status ? 'setting_basic_source_status_success' : status.message === 'initing' ? 'setting_basic_source_status_initing' : 'setting_basic_source_status_failed'))
  }
  if (!items.length) details.push(t('setting_basic_source_group_empty'))

  return <>
    <SettingRow title={t('setting_source_repository')} control={{
      type: 'segmented',
      value: activeGroup,
      options: groups.map(({ key }) => ({
        id: key, label: key === 'other' ? t('setting_basic_source_group_other') : key,
      })),
      onChange: id => { setChosenGroup(id as SourceGroupKey) },
    }} />
    <SettingRow title={t('source_sync_primary')} description={details.join('\n')} disabled={!items.length}
      control={{ type: 'select', value: selected, detailLines: 2, allowReselect: true, options: items.map(toSourceMenuItem), onChange: setApiSource }} />
  </>
})
