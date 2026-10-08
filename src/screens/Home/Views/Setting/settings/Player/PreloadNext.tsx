import { memo } from 'react'
import { View } from 'react-native'
import { updateSetting } from '@/core/common'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import Text from '@/components/common/Text'
import CheckBoxItem from '../../components/CheckBoxItem'

export default memo(() => {
  const t = useI18n()
  const enabled = useSettingValue('player.preloadNext')
  const autoSkip = useSettingValue('player.autoSkipOnError')
  return <View style={{ marginTop: 5 }}>
    <CheckBoxItem check={enabled} label={t('setting__play_preload_next')} onChange={value => { updateSetting({ 'player.preloadNext': value }) }} />
    <Text style={{ paddingHorizontal: 25 }} size={12}>{t('setting__play_preload_next_tip')}</Text>
    <CheckBoxItem check={autoSkip} label={t('setting__play_auto_skip_on_error')} onChange={value => { updateSetting({ 'player.autoSkipOnError': value }) }} />
  </View>
})
