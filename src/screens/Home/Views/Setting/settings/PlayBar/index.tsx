import { memo } from 'react'

import { useI18n } from '@/lang'
import SettingGroup from '../../components/Section'
import IsAllowProgressBarSeek from '../Basic/IsAllowProgressBarSeek'
import IsAutoHidePlayBar from '../Basic/IsAutoHidePlayBar'
import SliderItem from './SliderItem'

export default memo(() => {
  const t = useI18n()

  return (
    <SettingGroup title={t('setting_play_bar')}>
      <SliderItem
        title={t('setting_play_bar_bg_opacity')}
        settingKey="playBar.backgroundOpacity"
        minimumValue={0}
        maximumValue={100}
        unit="%"
      />
      <SliderItem
        title={t('setting_play_bar_border_radius')}
        settingKey="playBar.borderRadius"
        minimumValue={0}
        maximumValue={40}
      />
      <SliderItem
        title={t('setting_play_bar_margin_horizontal')}
        settingKey="playBar.marginHorizontal"
        minimumValue={0}
        maximumValue={20}
        unit="%"
      />
      <IsAllowProgressBarSeek />
      <IsAutoHidePlayBar />
    </SettingGroup>
  )
})
