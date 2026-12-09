import { AppState, NativeModules, ToastAndroid } from 'react-native'
import themeState from '@/store/theme/state'

export function toast(message: string, duration: 'short' | 'long' = 'short', position: 'top' | 'center' | 'bottom' = 'bottom') {
  const length = duration == 'long' ? ToastAndroid.LONG : ToastAndroid.SHORT
  if (AppState.currentState != 'active') {
    ToastAndroid.show(message, length)
    return
  }
  const theme = themeState.theme
  NativeModules.UtilsModule.showThemedToast(message, length, position, theme['c-text'], theme['c-surface-2'], 13 * (global.lx?.fontSize ?? 1))
}
