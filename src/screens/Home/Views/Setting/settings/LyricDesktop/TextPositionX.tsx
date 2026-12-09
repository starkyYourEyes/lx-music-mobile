import { memo } from 'react'
import { SettingRow } from '@/components/ui'
import { updateSetting } from '@/core/common'
import { setDesktopLyricTextPosition } from '@/core/desktopLyric'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'

const options = ['left', 'center', 'right'] as const

export default memo(() => {
  const t = useI18n()
  const value = useSettingValue('desktopLyric.textPosition.x')
  return <SettingRow title={t('setting_lyric_desktop_text_x')} control={{
    type: 'segmented',
    value,
    options: options.map(id => ({ id, label: t(`setting_lyric_desktop_text_x_${id}`) })),
    onChange: id => {
      void setDesktopLyricTextPosition(id, null).then(() => { updateSetting({ 'desktopLyric.textPosition.x': id }) })
    },
  }} />
})
