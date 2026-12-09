import { memo } from 'react'
import { updateSetting } from '@/core/common'
import { useSettingValue } from '@/store/setting/hook'
import Slider from '../../components/Slider'

type PlayBarSettingKey = 'playBar.backgroundOpacity' | 'playBar.borderRadius' | 'playBar.marginHorizontal'

export default memo(({ settingKey, ...props }: {
  title: string
  settingKey: PlayBarSettingKey
  minimumValue: number
  maximumValue: number
  unit?: string
}) => {
  const value = useSettingValue(settingKey)
  return <Slider {...props} value={value} onCommit={next => { updateSetting({ [settingKey]: next }) }} />
})
