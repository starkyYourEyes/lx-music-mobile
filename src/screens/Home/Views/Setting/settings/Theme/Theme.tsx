import { memo } from 'react'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import { ACCENT_OPTIONS } from '@/theme/palette'
import ColorSwatches from '../../components/ColorSwatches'

export default memo(() => {
  const t = useI18n()
  const accent = useSettingValue('theme.accent')
  return <ColorSwatches title={t('setting_theme_accent')} value={accent}
    options={ACCENT_OPTIONS.map(({ id, color }) => ({ color, label: t(`theme_${id}`) }))}
    onChange={color => { updateSetting({ 'theme.accent': color }) }} />
})
