import { memo } from 'react'

import SettingGroup from '../../components/Section'
import IsShowLyricTranslation from './IsShowLyricTranslation'
import IsShowLyricRoma from './IsShowLyricRoma'
import IsS2T from './IsS2T'

export default memo(() => (
  <SettingGroup>
    <IsShowLyricTranslation />
    <IsShowLyricRoma />
    <IsS2T />
  </SettingGroup>
))
