import { memo } from 'react'
import { updateSetting } from '@/core/common'
import { setDesktopLyricAlpha } from '@/core/desktopLyric'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import Slider from '../../components/Slider'

export default memo(() => {
  const t = useI18n()
  const value = useSettingValue('desktopLyric.style.opacity')
  return <Slider title={t('setting_lyric_desktop_text_opacity')} value={value} minimumValue={10} maximumValue={100} step={2} unit="%"
    onCommit={next => {
      void setDesktopLyricAlpha(next).then(() => { updateSetting({ 'desktopLyric.style.opacity': next }) })
    }} />
})
