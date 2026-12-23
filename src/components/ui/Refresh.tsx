import { RefreshControl, type RefreshControlProps } from 'react-native'
import { useTheme } from '@/store/theme/hook'

/** Pull to refresh in the colours of the theme. A list hands itself over as a child, so every prop goes on. */
export function Refresh(props: RefreshControlProps) {
  const theme = useTheme()
  return <RefreshControl {...props} colors={[theme['c-text']]} tintColor={theme['c-text']} progressBackgroundColor={theme['c-surface-2']} />
}
