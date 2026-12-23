import { memo } from 'react'
import { useTheme } from '@/store/theme/hook'
import Text from './Text'
import { font, radius } from './tokens'

// Same outline colours as the desktop tags; [dark, light].
const tones = {
  master: ['#F0A3A8', '#A33C4A'],
  lossless: ['#E8A08F', '#A8483A'],
  high: ['#8CCF9E', '#2F7D4A'],
  source: ['#C9BC93', '#7C6C38'],
} as const

export const badgeTone = (label: string): keyof typeof tones => {
  switch (label) {
    case '24bit':
    case 'Hi-Res': return 'master'
    case 'SQ': return 'lossless'
    case 'HQ': return 'high'
    default: return 'source'
  }
}

export const Badge = memo(({ label }: { label: string }) => {
  const theme = useTheme()
  const color = tones[badgeTone(label)][theme.isDark ? 0 : 1]
  return <Text numberOfLines={1} size={font.badge} color={color} style={{
    flexShrink: 0,
    borderWidth: 1,
    borderColor: color + '80',
    borderRadius: radius.badge,
    paddingHorizontal: 3,
    fontWeight: font.medium,
    includeFontPadding: false,
  }}>{label}</Text>
})
