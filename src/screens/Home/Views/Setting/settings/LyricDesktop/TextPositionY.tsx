import { memo } from 'react'
import { SettingRow } from '@/components/ui'
import { updateSetting } from '@/core/common'
import { setDesktopLyricTextPosition } from '@/core/desktopLyric'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'

const options = ['top', 'center', 'bottom'] as const

export default memo(() => {
  const t = useI18n()
  const value = useSettingValue('desktopLyric.textPosition.y')
  return <SettingRow title={t('setting_lyric_desktop_text_y')} control={{
    type: 'segmented',
    value,
    options: options.map(id => ({ id, label: t(`setting_lyric_desktop_text_y_${id}`) })),
    onChange: id => {
      void setDesktopLyricTextPosition(null, id).then(() => { updateSetting({ 'desktopLyric.textPosition.y': id }) })
    },
  }} />
})
