import { memo } from 'react'
import { SettingRow } from '@/components/ui'
import { updateSetting } from '@/core/common'
import { TRY_QUALITYS_LIST } from '@/core/music/utils'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'

const qualities: LX.Quality[] = ['128k', ...[...TRY_QUALITYS_LIST].reverse()]

export default memo(() => {
  const t = useI18n()
  const value = useSettingValue('player.playQuality')
  return <SettingRow title={t('setting_play_play_quality')} description={t('setting_play_play_quality_tip')} control={{
    type: 'select',
    value,
    options: qualities.map(id => ({ id, label: id })),
    onChange: id => { updateSetting({ 'player.playQuality': id }) },
  }} />
})
