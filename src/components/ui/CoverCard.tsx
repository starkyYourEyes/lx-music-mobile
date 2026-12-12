import { memo } from 'react'
import { TouchableOpacity } from 'react-native'
import Text from './Text'
import { useTheme } from '@/store/theme/hook'
import { Cover } from './Cover'
import { font, radius, size as sizes, space } from './tokens'

interface Props {
  coverNativeID?: string
  uri?: string
  title: string
  subtitle?: string
  shape: 'square' | 'round'
  size: number
  titleLines?: number
  // false：没有副标题时不留空行（首页横栏按内容排版）；网格里为了等高仍默认保留
  reserveSubtitle?: boolean
  onPress: () => void
  onLongPress?: () => void
}

export const CoverCard = memo(({ coverNativeID, uri, title, subtitle = '', shape, size, titleLines = 2, reserveSubtitle = true, onPress, onLongPress }: Props) => {
  const theme = useTheme()
  return (
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={[title, subtitle].filter(Boolean).join(' · ')} onPress={onPress} onLongPress={onLongPress}
      style={{ width: size, minWidth: sizes.touch, minHeight: sizes.touch, borderRadius: radius.card }}>
      <Cover nativeID={coverNativeID} uri={uri} size={size} round={shape === 'round'} />
      <Text numberOfLines={titleLines} ellipsizeMode="tail" size={font.title} color={theme['c-text']} style={{ marginTop: space.small }}>{title || ' '}</Text>
      {(subtitle || reserveSubtitle) && <Text numberOfLines={1} ellipsizeMode="tail" size={font.secondary} color={theme['c-text-sub']}>{subtitle || ' '}</Text>}
    </TouchableOpacity>
  )
})
