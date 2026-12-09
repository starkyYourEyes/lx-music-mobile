import { memo } from 'react'
import { updateSetting } from '@/core/common'
import { setDesktopLyricMaxLineNum } from '@/core/desktopLyric'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import Slider from '../../components/Slider'

export default memo(() => {
  const t = useI18n()
  const value = useSettingValue('desktopLyric.maxLineNum')
  return <Slider title={t('setting_lyric_desktop_maxlineNum')} value={value} minimumValue={1} maximumValue={8}
    onCommit={next => {
      void setDesktopLyricMaxLineNum(next).then(() => { updateSetting({ 'desktopLyric.maxLineNum': next }) })
    }} />
})
