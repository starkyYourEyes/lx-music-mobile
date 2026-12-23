import { SettingRow } from '@/components/ui'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'

export default function SettingLyricProgress() {
  const t = useI18n()
  const value = useSettingValue('playDetail.isShowLyricProgressSetting')
  return <SettingRow title={t('play_detail_setting_show_lyric_progress_setting')} control={{
    type: 'switch',
    value,
    onChange: enabled => { updateSetting({ 'playDetail.isShowLyricProgressSetting': enabled }) },
  }} />
}
