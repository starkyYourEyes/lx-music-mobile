import { getAppearance, getIsSupportedAutoTheme, onAppearanceChange } from '@/utils/tools'
import { setShouldUseDarkColors, applyTheme } from '@/core/theme'
import { updateScreenTheme } from '@/navigation/utils'
import commonState from '@/store/common/state'
import settingState from '@/store/setting/state'
import StatusBar from '@/components/common/StatusBar'

export default () => {
  if (getIsSupportedAutoTheme()) {
    setShouldUseDarkColors(getAppearance() == 'dark')
    onAppearanceChange(color => {
      setShouldUseDarkColors(color == 'dark')
      if (settingState.setting['theme.mode'] == 'system') applyTheme()
    })
  }

  global.state_event.on('themeUpdated', theme => {
    StatusBar.setBarStyle(theme.isDark ? 'light-content' : 'dark-content')
    updateScreenTheme(Object.values(commonState.componentIds), theme)
  })
  global.state_event.on('configUpdated', keys => {
    if (keys.includes('theme.mode') || keys.includes('theme.accent')) applyTheme()
  })
  applyTheme()
}
