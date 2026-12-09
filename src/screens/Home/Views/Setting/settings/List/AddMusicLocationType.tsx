import { memo } from 'react'
import { SettingRow } from '@/components/ui'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'

const options = ['top', 'bottom'] as const

export default memo(() => {
  const t = useI18n()
  const value = useSettingValue('list.addMusicLocationType')
  return <SettingRow title={t('setting_list_add_music_location_type')} control={{
    type: 'segmented',
    value,
    options: options.map(id => ({ id, label: t(`setting_list_add_music_location_type_${id}`) })),
    onChange: id => { updateSetting({ 'list.addMusicLocationType': id }) },
  }} />
})
