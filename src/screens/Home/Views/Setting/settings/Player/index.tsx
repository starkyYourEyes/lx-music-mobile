import { memo } from 'react'

import { useI18n } from '@/lang'
import SettingGroup from '../../components/Section'
import IsStartupAutoPlay from '../Basic/IsStartupAutoPlay'
import IsSavePlayTime from './IsSavePlayTime'
import PlayHighQuality from './PlayHighQuality'
import IsHandleAudioFocus from './IsHandleAudioFocus'
import IsEnableAudioOffload from './IsEnableAudioOffload'
import IsAutoCleanPlayedList from './IsAutoCleanPlayedList'
import IsShowBluetoothLyric from './IsShowBluetoothLyric'
import IsShowNotificationImage from './IsShowNotificationImage'
import MaxCache from './MaxCache'
import PreloadNext from './PreloadNext'

export default memo(() => {
  const t = useI18n()
  return (
    <>
      <SettingGroup>
        <PlayHighQuality />
        <IsStartupAutoPlay />
        <IsSavePlayTime />
        <IsAutoCleanPlayedList />
        <PreloadNext />
      </SettingGroup>
      <SettingGroup title={t('setting_play_group_output')}>
        <IsHandleAudioFocus />
        <IsEnableAudioOffload />
        <IsShowBluetoothLyric />
        <IsShowNotificationImage />
      </SettingGroup>
      <MaxCache />
    </>
  )
})
