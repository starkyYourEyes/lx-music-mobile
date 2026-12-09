import { memo } from 'react'
import { updateSetting } from '@/core/common'
import { setDesktopLyricWidth } from '@/core/desktopLyric'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import Slider from '../../components/Slider'

export default memo(() => {
  const t = useI18n()
  const value = useSettingValue('desktopLyric.width')
  return <Slider title={t('setting_lyric_desktop_view_width')} value={value} minimumValue={10} maximumValue={100} unit="%"
    onCommit={next => {
      void setDesktopLyricWidth(next).then(() => { updateSetting({ 'desktopLyric.width': next }) })
    }} />
})
