import { memo } from 'react'
import { SettingRow } from '@/components/ui'
import { setLanguage } from '@/core/common'
import { langList, useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'

export default memo(() => {
  const t = useI18n()
  const locale = useSettingValue('common.langId')
  return <SettingRow title={t('setting_basic_lang')} control={{
    type: 'select',
    value: locale ?? global.i18n.locale,
    options: langList.map(({ locale: id, name: label }) => ({ id, label })),
    onChange: setLanguage,
  }} />
})
