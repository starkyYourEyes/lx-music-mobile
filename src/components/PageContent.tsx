import { View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import SizeView from './SizeView'

export default ({ children }: { children: React.ReactNode }) => {
  const theme = useTheme()
  return (
    <>
      <SizeView />
      <View style={{ flex: 1, overflow: 'hidden', backgroundColor: theme['c-bg'] }}>{children}</View>
    </>
  )
}
