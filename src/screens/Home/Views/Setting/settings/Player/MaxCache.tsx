import { memo } from 'react'
import { View } from 'react-native'
import CheckBox from '@/components/common/CheckBox'
import Text from '@/components/common/Text'
import { updateSetting } from '@/core/common'
import { AUDIO_CACHE_SIZE_TIERS_MB } from '@/core/music/audioCacheSetting'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import SubTitle from '../../components/SubTitle'

export default memo(() => {
  const t = useI18n()
  const enabled = useSettingValue('player.audioCache.enable')
  const size = useSettingValue('player.audioCache.maxSizeMb')
  const onlyMyLists = useSettingValue('player.audioCache.onlyMyLists')

  return (
    <SubTitle title={t('setting__play_audio_cache')}>
      <CheckBox check={enabled} label={t('setting__play_audio_cache_enable')}
        onChange={enable => { updateSetting({ 'player.audioCache.enable': enable }) }} />
      <Text style={{ marginTop: 8 }}>{t('setting__play_audio_cache_max_size')}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {AUDIO_CACHE_SIZE_TIERS_MB.map(tier => (
          <CheckBox key={tier} need disabled={!enabled} check={size == tier} label={`${tier / 1024} GB`}
            onChange={() => { updateSetting({ 'player.audioCache.maxSizeMb': tier }) }} />
        ))}
      </View>
      <Text size={12} style={{ marginBottom: 8 }}>{t('setting__play_audio_cache_max_size_tip')}</Text>
      <CheckBox disabled={!enabled} check={onlyMyLists} label={t('setting__play_audio_cache_only_my_lists')}
        onChange={value => { updateSetting({ 'player.audioCache.onlyMyLists': value }) }} />
    </SubTitle>
  )
})
