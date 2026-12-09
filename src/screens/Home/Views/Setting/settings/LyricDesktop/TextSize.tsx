import { memo } from 'react'
import { updateSetting } from '@/core/common'
import { setDesktopLyricTextSize } from '@/core/desktopLyric'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import Slider from '../../components/Slider'

export default memo(() => {
  const t = useI18n()
  const value = useSettingValue('desktopLyric.style.fontSize')
  return <Slider title={t('setting_lyric_desktop_text_size')} value={value} minimumValue={100} maximumValue={500} step={2}
    onCommit={next => {
      void setDesktopLyricTextSize(next).then(() => { updateSetting({ 'desktopLyric.style.fontSize': next }) })
    }} />
})
