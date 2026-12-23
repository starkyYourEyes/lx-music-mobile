import { memo } from 'react'

import SettingGroup from '../../components/Section'
import IsShowLyric from './IsShowLyric'
import IsLockLyric from './IsLockLyric'
import IsShowToggleAnima from './IsShowToggleAnima'
import IsSingleLine from './IsSingleLine'
import TextSize from './TextSize'
import ViewWidth from './ViewWidth'
import MaxLineNum from './MaxLineNum'
import TextOpacity from './TextOpacity'
import TextPositionX from './TextPositionX'
import TextPositionY from './TextPositionY'
import { useI18n } from '@/lang'
import Theme from './Theme'

export default memo(() => {
  const t = useI18n()

  return (
    <>
      <SettingGroup title={t('setting_lyric_desktop')}>
        <IsShowLyric />
        <IsLockLyric />
        <IsShowToggleAnima />
        <IsSingleLine />
      </SettingGroup>
      <SettingGroup>
        <Theme />
        <TextSize />
        <TextOpacity />
        <ViewWidth />
        <MaxLineNum />
        <TextPositionX />
        <TextPositionY />
      </SettingGroup>
    </>
  )
})
