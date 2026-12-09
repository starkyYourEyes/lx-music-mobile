import { memo } from 'react'
import { SettingRow } from '@/components/ui'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import Theme from './Theme'

const modes = ['dark', 'light', 'system'] as const

export default memo(() => {
  const t = useI18n()
  const value = useSettingValue('theme.mode')
  return <>
    <SettingRow title={t('setting_theme_mode')} control={{
      type: 'segmented',
      value,
      options: modes.map(id => ({ id, label: t(`setting_theme_mode_${id}`) })),
      onChange: id => { updateSetting({ 'theme.mode': id }) },
    }} />
    <Theme />
  </>
})
