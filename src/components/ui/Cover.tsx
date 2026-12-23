import { createContext, memo, useContext } from 'react'
import { Image, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { defaultHeaders } from '@/components/common/Image'
import { useTheme } from '@/store/theme/hook'
import { artworkWidth, usePicture } from '@/utils/hooks/usePicture'
import { imageUri } from '@/utils/imageUri'
import { radius, symbolSize } from './tokens'

export const CoverVisible = createContext(true)

interface Props {
  uri?: string
  size: number
  round?: boolean
  corner?: number
  nativeID?: string
  /** The artwork of the play page: the very picture that the mini player shows, so it does not load again. */
  artwork?: boolean
}

export const Cover = memo(({ uri, size, round, corner = radius.cover, nativeID, artwork }: Props) => {
  const theme = useTheme()
  const visible = useContext(CoverVisible)
  const { picture, fail } = usePicture(imageUri(uri), artwork ? artworkWidth : size)
  const dimensions = { width: size, height: size, borderRadius: round ? size / 2 : corner, backgroundColor: theme['c-surface-2'] }
  if (visible && picture) {
    const source = { uri: picture.startsWith('/') ? 'file://' + picture : picture, headers: defaultHeaders, cache: 'force-cache' } as const
    return <Image nativeID={nativeID} accessible={false} resizeMode="cover" resizeMethod={artwork ? 'auto' : 'resize'} style={dimensions} source={source} onError={fail} />
  }
  return <View nativeID={nativeID} style={{ ...dimensions, alignItems: 'center', justifyContent: 'center' }}>
    <Icon name="album" rawSize={symbolSize(size)} color={theme['c-text-sub']} />
  </View>
})
