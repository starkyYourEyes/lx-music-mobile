import { buildActiveThemeColors } from '@/theme/themes'
import state from './state'

export default {
  setTheme(mode: 'dark' | 'light', accent: string) {
    state.theme = buildActiveThemeColors(mode, accent)
    global.state_event.themeUpdated(state.theme)
  },
  setShouldUseDarkColors(shouldUseDarkColors: boolean) {
    state.shouldUseDarkColors = shouldUseDarkColors
  },
}
