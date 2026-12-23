import defaultSetting from '@/config/defaultSetting'
import { hslToRgb, parseRgb, rgbToHsl, type Rgb } from '@/utils/color'
import themes from './themes/themes'
import { createThemeColors } from './themes/utils'

type Mode = 'dark' | 'light'
type AccentOption = Pick<typeof themes[number], 'id' | 'name'> & { color: string }

export const ACCENT_OPTIONS: readonly AccentOption[] = themes.reduce<AccentOption[]>((options, { id, name, config }) => {
  const color = config.themeColors['c-primary']
  if (!options.some(option => option.color == color)) options.push({ id, name, color })
  return options
}, [])

const neutrals = {
  dark: {
    'c-bg': '#121212',
    'c-surface-1': '#1E1E1E',
    'c-surface-2': '#2A2A2A',
    'c-text': '#FFFFFF',
    'c-text-sub': '#B3B3B3',
    'c-divider': 'rgba(255,255,255,0.10)',
    'c-panel': 'rgba(255,255,255,0.08)',
    'c-danger': '#FF6B70',
    'c-scrim': 'rgba(0,0,0,0.6)',
  },
  light: {
    'c-bg': '#FFFFFF',
    'c-surface-1': '#F2F2F2',
    'c-surface-2': '#E8E8E8',
    'c-text': '#121212',
    'c-text-sub': '#6A6A6A',
    'c-divider': 'rgba(0,0,0,0.08)',
    'c-panel': 'rgba(0,0,0,0.05)',
    'c-danger': '#D32F3C',
    'c-scrim': 'rgba(0,0,0,0.45)',
  },
} as const

export const resolveMode = (mode: LX.AppSetting['theme.mode'], systemIsDark: boolean): Mode => {
  if (mode == 'system') return systemIsDark ? 'dark' : 'light'
  return mode == 'light' ? 'light' : 'dark'
}

const luminance = (rgb: Rgb) => {
  const [red, green, blue] = rgb.map(channel => {
    const srgb = channel / 255
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

const adjustContrast = (rgb: Rgb, mode: Mode) => {
  const background = luminance(parseRgb(neutrals[mode]['c-bg'])!)
  const meetsContrast = (value: number) =>
    (Math.max(value, background) + 0.05) / (Math.min(value, background) + 0.05) >= 3
  if (meetsContrast(luminance(rgb))) return rgb
  let [h, s, l] = rgbToHsl(...rgb)
  const step = (mode == 'dark' ? 1 : -1) / 255
  do {
    l = Math.min(1, Math.max(0, l + step))
    rgb = hslToRgb(h, s, l)
  } while (!meetsContrast(luminance(rgb)))
  return rgb
}

export const buildPalette = (mode: Mode, accent: string): LX.ActiveTheme => {
  let rgb = parseRgb(accent)
  if (!rgb) {
    accent = defaultSetting['theme.accent']
    rgb = parseRgb(accent)!
  }
  const base = neutrals[mode]
  const isDark = mode == 'dark'
  const option = ACCENT_OPTIONS.find(option => option.color == accent)
  const adjusted = adjustContrast(rgb, mode)
  const rgbString = `rgb(${adjusted.join(', ')})`
  const displayAccent = adjusted == rgb ? accent : rgbString
  const lum = luminance(adjusted)
  // The legacy shade generator takes rgb()/rgba(), including for hex accent settings.
  const colors = createThemeColors(displayAccent.startsWith('#') ? rgbString : displayAccent,
    isDark ? 'rgb(255, 255, 255)' : 'rgb(18, 18, 18)', isDark) as LX.ThemeColors
  return {
    ...colors,
    ...base,
    id: option?.id ?? accent,
    name: option?.name ?? accent,
    isDark,
    'c-accent': displayAccent,
    'c-on-accent': (lum + 0.05) / 0.05 >= 1.05 / (lum + 0.05) ? '#000000' : '#FFFFFF',
    'c-primary': displayAccent,
    'c-app-background': base['c-bg'],
    'c-content-background': base['c-bg'],
    'c-main-background': base['c-surface-1'],
    'c-font': base['c-text'],
    'c-font-label': base['c-text-sub'],
    'c-border-background': base['c-divider'],
    'c-primary-font': colors['c-primary-dark-500'],
    'c-primary-font-hover': colors['c-primary-alpha-300'],
    'c-primary-font-active': colors['c-primary-dark-100-alpha-200'],
    'c-primary-background': colors['c-primary-light-400-alpha-700'],
    'c-primary-background-hover': colors['c-primary-light-300-alpha-800'],
    'c-primary-background-active': colors['c-primary-light-100-alpha-800'],
    'c-primary-input-background': colors['c-primary-light-400-alpha-700'],
    'c-button-font': colors['c-primary-dark-500'],
    'c-button-font-selected': colors['c-primary-dark-100-alpha-100'],
    'c-button-background': colors['c-primary-light-400-alpha-700'],
    'c-button-background-selected': colors['c-primary-alpha-600'],
    'c-button-background-hover': colors['c-primary-light-300-alpha-600'],
    'c-button-background-active': colors['c-primary-light-100-alpha-600'],
    'c-list-header-border-bottom': colors['c-primary-alpha-900'],
    'c-badge-primary': displayAccent,
    'c-badge-secondary': '#4baed5',
    'c-badge-tertiary': '#e7aa36',
    'bg-image': undefined,
    'bg-image-position': 'center',
    'bg-image-size': 'cover',
  }
}

export const migrateThemeSetting = (old: Partial<LX.AppSetting>): Pick<LX.AppSetting, 'theme.mode' | 'theme.accent'> => {
  const auto = old['common.isAutoTheme']
  const id = old[auto ? 'theme.lightId' : 'theme.id']
  const theme = themes.find(theme => theme.id == id)
  return {
    'theme.mode': auto ? 'system' : 'dark',
    'theme.accent': theme?.config.themeColors['c-primary'] ?? defaultSetting['theme.accent'],
  }
}

export const migrateNavId = (old: string): 'nav_home' | 'nav_search' | 'nav_library' => {
  switch (old) {
    case 'nav_search':
    case 'nav_songlist':
    case 'nav_top': return 'nav_search'
    case 'nav_love':
    case 'nav_library': return 'nav_library'
    default: return 'nav_home'
  }
}
