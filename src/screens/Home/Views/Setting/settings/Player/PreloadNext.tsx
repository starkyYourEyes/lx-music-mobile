import { memo } from 'react'
import { SettingRow } from '@/components/ui'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'

export default memo(() => {
  const t = useI18n()
  const preload = useSettingValue('player.preloadNext')
  const autoSkip = useSettingValue('player.autoSkipOnError')
  return <>
    <SettingRow title={t('setting__play_preload_next')} description={t('setting__play_preload_next_tip')} control={{
      type: 'switch', value: preload, onChange: value => { updateSetting({ 'player.preloadNext': value }) },
    }} />
    <SettingRow title={t('setting__play_auto_skip_on_error')} control={{
      type: 'switch', value: autoSkip, onChange: value => { updateSetting({ 'player.autoSkipOnError': value }) },
    }} />
  </>
})
