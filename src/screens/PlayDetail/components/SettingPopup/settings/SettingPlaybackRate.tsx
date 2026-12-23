import { useState } from 'react'

import { TouchableOpacity } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import Text from '@/components/ui/Text'
import { font } from '@/components/ui/tokens'
import { useSettingValue } from '@/store/setting/hook'
import { type SliderProps } from '@/components/common/Slider'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import SliderRow from './SliderRow'
import { setPlaybackRate, updateMetaData } from '@/plugins/player'
import { setPlaybackRate as setLyricPlaybackRate } from '@/core/lyric'
import playerState from '@/store/player/state'
import settingState from '@/store/setting/state'

const MIN_VALUE = 60
const MAX_VALUE = 200

export default () => {
  const theme = useTheme()
  const playbackRate = Math.trunc(useSettingValue('player.playbackRate') * 100)
  const [sliderSize, setSliderSize] = useState(playbackRate)
  const [isSliding, setSliding] = useState(false)
  const t = useI18n()

  const handleSlidingStart: SliderProps['onSlidingStart'] = value => {
    setSliding(true)
  }
  const handleValueChange: SliderProps['onValueChange'] = value => {
    value = Math.trunc(value)
    setSliderSize(value)
    void setPlaybackRate(parseFloat((value / 100).toFixed(2)))
  }
  const handleSlidingComplete: SliderProps['onSlidingComplete'] = value => {
    setSliding(false)
    value = Math.trunc(value)
    const rate = value / 100
    void setLyricPlaybackRate(rate)
    void updateMetaData(playerState.musicInfo, playerState.isPlay, playerState.lastLyric, true) // 更新通知栏的播放速率
    if (playbackRate == value) return
    updateSetting({ 'player.playbackRate': rate })
  }
  const handleReset = () => {
    if (settingState.setting['player.playbackRate'] == 1) return
    setSliderSize(100)
    void setPlaybackRate(1).then(() => {
      void updateMetaData(playerState.musicInfo, playerState.isPlay, playerState.lastLyric, true) // 更新通知栏的播放速率
      void setLyricPlaybackRate(1)
    })
    updateSetting({ 'player.playbackRate': 1 })
  }

  const shown = isSliding ? sliderSize : playbackRate
  return <SliderRow label={t('play_detail_setting_playback_rate')} value={{ shown: `${(shown / 100).toFixed(2)}x`, position: playbackRate }}
    action={shown == 100 ? null : <TouchableOpacity accessibilityRole="button" hitSlop={12} onPress={handleReset}>
      <Text size={font.secondary} color={theme['c-accent']}>{t('play_detail_setting_playback_rate_reset')}</Text>
    </TouchableOpacity>}
    minimumValue={MIN_VALUE}
    maximumValue={MAX_VALUE}
    onSlidingComplete={handleSlidingComplete}
    onValueChange={handleValueChange}
    onSlidingStart={handleSlidingStart}
    step={1}
  />
}
