import { useState } from 'react'

import { TouchableOpacity } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import Text from '@/components/ui/Text'
import { font } from '@/components/ui/tokens'
import { usePlayRate } from '@/store/player/hook'
import { type SliderProps } from '@/components/common/Slider'
import { changePlaybackRate } from '@/core/player/playbackRate'
import { useI18n } from '@/lang'
import SliderRow from './SliderRow'
import { setPlaybackRate } from '@/plugins/player'

const MIN_VALUE = 60
const MAX_VALUE = 200

export default () => {
  const theme = useTheme()
  const playbackRate = Math.round(usePlayRate() * 100)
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
    changePlaybackRate(value / 100)
  }
  const handleReset = () => {
    setSliderSize(100)
    changePlaybackRate(1)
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
