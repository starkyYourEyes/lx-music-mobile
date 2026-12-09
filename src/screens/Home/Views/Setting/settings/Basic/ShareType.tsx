import { memo } from 'react'
import { SettingRow } from '@/components/ui'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'

const options = ['system', 'clipboard'] as const

export default memo(() => {
  const t = useI18n()
  const value = useSettingValue('common.shareType')
  return <SettingRow title={t('setting_basic_share_type')} control={{
    type: 'segmented',
    value,
    options: options.map(id => ({ id, label: t(`setting_basic_share_type_${id}`) })),
    onChange: id => { updateSetting({ 'common.shareType': id }) },
  }} />
})
