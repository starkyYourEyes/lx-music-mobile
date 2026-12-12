import { createContext, memo, useContext, useState } from 'react'
import { Image, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { defaultHeaders } from '@/components/common/Image'
import { useTheme } from '@/store/theme/hook'
import { imageUri } from '@/utils/imageUri'
import { radius, size as sizes } from './tokens'

export const CoverVisible = createContext(true)

export const Cover = memo(({ uri, size, round, nativeID }: { uri?: string, size: number, round?: boolean, nativeID?: string }) => {
  const theme = useTheme()
  const visible = useContext(CoverVisible)
  const [failedUri, setFailedUri] = useState<string>()
  const dimensions = { width: size, height: size, borderRadius: round ? size / 2 : radius.cover, backgroundColor: theme['c-surface-2'] }
  const valid = imageUri(uri)
  if (visible && valid && valid !== failedUri) {
    const source = { uri: valid.startsWith('/') ? 'file://' + valid : valid, headers: defaultHeaders, cache: 'force-cache' } as const
    return <Image nativeID={nativeID} accessible={false} resizeMode="cover" style={dimensions} source={source} onError={() => { setFailedUri(valid) }} />
  }
  return <View nativeID={nativeID} style={{ ...dimensions, alignItems: 'center', justifyContent: 'center' }}>
    <Icon name="album" rawSize={Math.min(size / 2, sizes.iconLarge)} color={theme['c-text-sub']} />
  </View>
})
