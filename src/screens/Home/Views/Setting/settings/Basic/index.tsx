import { memo } from 'react'

import SettingGroup from '../../components/Section'
import ShareType from './ShareType'
import IsStartupPushPlayDetailScreen from './IsStartupPushPlayDetailScreen'
import IsHomePageScroll from './IsHomePageScroll'
import IsUseSystemFileSelector from './IsUseSystemFileSelector'
import IsAlwaysKeepStatusbarHeight from './IsAlwaysKeepStatusbarHeight'
import IsShowBackBtn from './IsShowBackBtn'
import IsShowExitBtn from './IsShowExitBtn'
import DrawerLayoutPosition from './DrawerLayoutPosition'

export default memo(() => {
  return (
    <>
      <SettingGroup>
        <IsStartupPushPlayDetailScreen />
        <IsHomePageScroll />
        <DrawerLayoutPosition />
        <IsShowBackBtn />
        <IsShowExitBtn />
      </SettingGroup>
      <SettingGroup>
        <ShareType />
        <IsUseSystemFileSelector />
        <IsAlwaysKeepStatusbarHeight />
      </SettingGroup>
    </>
  )
})
