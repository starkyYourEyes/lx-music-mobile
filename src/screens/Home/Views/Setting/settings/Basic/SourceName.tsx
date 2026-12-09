import { memo } from 'react'
import { SettingRow } from '@/components/ui/SettingRow'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { updateSetting } from '@/core/common'

export default memo(() => {
  const t = useI18n()
  const value = useSettingValue('common.sourceNameType')
  return <SettingRow title={t('setting_basic_sourcename')} control={{
    type: 'segmented',
    value,
    options: [
      { id: 'real', label: t('setting_basic_sourcename_real') },
      { id: 'alias', label: t('setting_basic_sourcename_alias') },
    ],
    onChange: id => { updateSetting({ 'common.sourceNameType': id as LX.AppSetting['common.sourceNameType'] }) },
  }} />
})
