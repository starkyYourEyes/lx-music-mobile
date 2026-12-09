import { Platform, Switch, type AccessibilityProps, type SwitchProps } from 'react-native'
import { useTheme } from '@/store/theme/hook'

type Props = AccessibilityProps & Pick<SwitchProps, 'value' | 'onValueChange' | 'disabled'>

export function getSwitchColors(theme: LX.ActiveTheme, value: boolean, platform: typeof Platform.OS) {
  // Leaving the default white iOS thumb untinted preserves its native shadow.
  const whiteThumb = platform === 'ios' ? undefined : '#FFFFFF'
  return {
    thumbColor: !value && theme.isDark ? '#B3B3B3' : whiteThumb,
    trackColor: { false: theme['c-surface-2'], true: theme['c-accent'] },
    ios_backgroundColor: theme['c-surface-2'],
  }
}

export function ToggleSwitch({ value = false, ...props }: Props) {
  const theme = useTheme()
  return <Switch {...props} value={value} {...getSwitchColors(theme, value, Platform.OS)} />
}
