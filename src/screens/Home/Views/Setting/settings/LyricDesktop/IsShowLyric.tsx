import { memo, useRef } from 'react'

import CheckBoxItem from '../../components/CheckBoxItem'

import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import DesktopLyricEnable, { type DesktopLyricEnableType } from '@/components/DesktopLyricEnable'

export default memo(() => {
  const t = useI18n()
  const isEnable = useSettingValue('desktopLyric.enable')
  const desktopLyricEnableRef = useRef<DesktopLyricEnableType>(null)

  return (
    <>
      <CheckBoxItem check={isEnable} onChange={(enable) => { desktopLyricEnableRef.current?.setEnabled(enable) }} label={t('setting_lyric_desktop_enable')} />
      <DesktopLyricEnable ref={desktopLyricEnableRef} />
    </>
  )
})
