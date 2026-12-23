import settingState from '@/store/setting/state'
import themeActions from '@/store/theme/action'
import themeState from '@/store/theme/state'
import { resolveMode } from '@/theme/palette'
import { setWindowTheme } from '@/utils/nativeModules/utils'

export const applyTheme = () => {
  const setting = settingState.setting
  const mode = resolveMode(setting['theme.mode'], themeState.shouldUseDarkColors)
  themeActions.setTheme(mode, setting['theme.accent'])
  setWindowTheme(setting['theme.mode'], mode == 'dark')
}

export const setShouldUseDarkColors = (shouldUseDarkColors: boolean) => {
  themeActions.setShouldUseDarkColors(shouldUseDarkColors)
}
