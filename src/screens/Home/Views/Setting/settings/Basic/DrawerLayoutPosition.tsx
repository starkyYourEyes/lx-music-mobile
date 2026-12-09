import { memo } from 'react'
import { SettingRow } from '@/components/ui'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'

const options = ['left', 'right'] as const

export default memo(() => {
  const t = useI18n()
  const value = useSettingValue('common.drawerLayoutPosition')
  return <SettingRow title={t('setting_basic_drawer_layout_position')} control={{
    type: 'segmented',
    value,
    options: options.map(id => ({ id, label: t(`setting_basic_drawer_layout_position_${id}`) })),
    onChange: id => { updateSetting({ 'common.drawerLayoutPosition': id }) },
  }} />
})
