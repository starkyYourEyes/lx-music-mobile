import { createContext } from 'react'
import defaultSetting from '@/config/defaultSetting'
import { buildPalette, resolveMode } from '@/theme/palette'

const state = {
  shouldUseDarkColors: false,
  theme: buildPalette(resolveMode(defaultSetting['theme.mode'], false), defaultSetting['theme.accent']),
}

export const ThemeContext = createContext(state.theme)

export default state
