import { memo } from 'react'
import SubTitle from '../../components/SubTitle'
import DorpDownMenu from '@/components/common/DorpDownMenu'
import Text from '@/components/common/Text'
import { useSettingValue } from '@/store/setting/hook'
import { useStatus } from '@/store/userApi'
import { setApiSource } from '@/core/apiSource'
import { useI18n } from '@/lang'
import { useSources } from './useSources'

export default memo(() => {
  const t = useI18n()
  const sources = useSources()
  const selected = useSettingValue('common.apiSource')
  const status = useStatus()
  const current = sources.find(source => source.id == selected)
  return <SubTitle title={t('source_sync_primary')}>
    <DorpDownMenu menus={sources.map(source => ({ action: source.id, label: source.name }))} activeId={selected}
      onPress={({ action }) => { setApiSource(action) }} btnStyle={{ paddingVertical: 12, paddingHorizontal: 8 }}>
      <Text>{current?.name ?? t('source_sync_choose')} ▾</Text>
    </DorpDownMenu>
    <Text size={12}>{current?.builtin ? t('source_sync_gd_support') : t('source_sync_script_support')}</Text>
    {current && !current.builtin ? <Text size={12}>{t(status.status ? 'setting_basic_source_status_success' : status.message == 'initing' ? 'setting_basic_source_status_initing' : 'setting_basic_source_status_failed')}</Text> : null}
  </SubTitle>
})
