import { memo } from 'react'
import { updateSetting } from '@/core/common'
import { setDesktopLyricColor } from '@/core/desktopLyric'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import ColorSwatches from '../../components/ColorSwatches'

const colors = [
  ['green', '#08e664'], ['yellow', '#fffa12'], ['blue', '#019ce4'],
  ['red', '#ff1222'], ['pink', '#ef6976'], ['purple', '#c851d4'],
  ['orange', '#ffa600'], ['black', '#000000'], ['white', '#ffffff'],
] as const

export default memo(() => {
  const t = useI18n()
  const value = useSettingValue('desktopLyric.style.lyricPlayedColor')
  const change = (color: string) => {
    const shadow = color === '#000000' ? '#ffffff' : 'rgba(0,0,0,0.6)'
    void setDesktopLyricColor(null, color, shadow).then(() => {
      updateSetting({ 'desktopLyric.style.lyricPlayedColor': color, 'desktopLyric.style.lyricShadowColor': shadow })
    })
  }
  return <ColorSwatches title={t('setting_lyric_desktop_theme')} value={value}
    options={colors.map(([name, color]) => ({ color, label: t(`setting_color_${name}`) }))} onChange={change} />
})
