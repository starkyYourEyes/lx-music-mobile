import { memo } from 'react'
import { SettingRow } from '@/components/ui'
import { setFontSize } from '@/core/common'
import { useI18n } from '@/lang'
import { useFontSize } from '@/store/common/hook'

const percentages = [80, 90, 100, 110, 120, 130] as const

export default memo(() => {
  const t = useI18n()
  const scale = useFontSize()
  return <SettingRow title={t('setting_basic_font_size')} description={t('setting_basic_font_size_preview')} control={{
    type: 'select',
    value: String(Math.round(scale * 100)),
    options: percentages.map(percent => ({ id: String(percent), label: t(`setting_basic_font_size_${percent}`) })),
    onChange: id => { setFontSize(Number(id) / 100) },
  }} />
})
