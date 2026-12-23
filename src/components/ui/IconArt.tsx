import { View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { useTheme } from '@/store/theme/hook'
import { GradientView } from './GradientView'
import { radius, symbolSize } from './tokens'

interface Props {
  icon: string
  size: number
  /** The favourites: the one tile in the accent colour. */
  accent?: boolean
  corner?: number
}

/** Artwork of the lists that have no cover: a symbol on a plain tile. */
export function IconArt({ icon, size, accent, corner = radius.cover }: Props) {
  const theme = useTheme()
  const style = { width: size, height: size, borderRadius: corner, alignItems: 'center', justifyContent: 'center' } as const
  const symbol = <Icon name={icon} rawSize={symbolSize(size)} color={accent ? '#FFFFFF' : theme['c-text-sub']} />
  return accent
    ? <GradientView colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.42)']} angle={45} style={[style, { backgroundColor: theme['c-accent'] }]}>{symbol}</GradientView>
    : <View style={[style, { backgroundColor: theme['c-surface-2'] }]}>{symbol}</View>
}
