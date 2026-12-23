import { StyleSheet } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { CrossFade } from './CrossFade'
import { GradientView } from './GradientView'

/** The page takes its colour from the cover and ends in the plain background. */
export function Backdrop({ color }: { color: string }) {
  const theme = useTheme()
  return <CrossFade value={color}>{value => <GradientView colors={[value, theme['c-bg']]} style={StyleSheet.absoluteFill} />}</CrossFade>
}
