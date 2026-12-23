import { View } from 'react-native'
import { Icon } from '@/components/common/Icon'

const marks = {
  netease: ['logo-wy', '#D43C33'],
  qq_music: ['logo-tx', '#31C27C'],
  kugou: ['logo-kg', '#1695F1'],
} as const

export function PlatformMark({ provider, size = 24 }: { provider: keyof typeof marks, size?: number }) {
  const [icon, color] = marks[provider]
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
    <Icon name={icon} rawSize={Math.round(size * 0.94)} color="#FFFFFF" />
  </View>
}
