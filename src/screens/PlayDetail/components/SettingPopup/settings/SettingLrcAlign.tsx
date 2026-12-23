import { SettingRow } from '@/components/ui'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'

const options = ['left', 'center', 'right'] as const

export default function SettingLrcAlign() {
  const t = useI18n()
  const value = useSettingValue('playDetail.style.align')
  return <SettingRow title={t('play_detail_setting_lrc_align')} control={{
    type: 'segmented',
    value,
    options: options.map(id => ({ id, label: t(`play_detail_setting_lrc_align_${id}`) })),
    onChange: align => { updateSetting({ 'playDetail.style.align': align }) },
  }} />
}
