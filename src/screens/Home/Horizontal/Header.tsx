import { View } from 'react-native'
import StatusBar from '@/components/common/StatusBar'
import { useStatusbarHeight } from '@/store/common/hook'

export default function Header() {
  const statusBarHeight = useStatusbarHeight()
  return <View style={{ height: statusBarHeight }}><StatusBar /></View>
}
