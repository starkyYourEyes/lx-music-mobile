import { SettingRow } from '@/components/ui'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'

export default function SettingArtwork() {
  const t = useI18n()
  const value = useSettingValue('playDetail.style.artwork')
  return <SettingRow title={t('play_detail_setting_artwork')} control={{
    type: 'segmented',
    value,
    options: [{ id: 'record', label: t('play_detail_setting_artwork_record') }, { id: 'cover', label: t('play_detail_setting_artwork_cover') }],
    onChange: style => { updateSetting({ 'playDetail.style.artwork': style }) },
  }} />
}
