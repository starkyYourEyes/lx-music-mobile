import { useTheme } from '@/store/theme/hook'
import { BorderRadius } from '@/theme'
import { artworkWidth, usePicture } from '@/utils/hooks/usePicture'
import { createStyle } from '@/utils/tools'
import { type ComponentProps, memo } from 'react'
import { View, type ViewProps, StyleSheet, Image as FastImage } from 'react-native'
// import FastImage, { type FastImageProps } from 'react-native-fast-image'
import { Icon } from './Icon'
// export type { OnLoadEvent } from 'react-native-fast-image'

export interface ImageProps extends ViewProps {
  style: ComponentProps<typeof FastImage>['style']
  url?: string | number | null
  cache?: boolean
  resizeMode?: ComponentProps<typeof FastImage>['resizeMode']
  /** The artwork of the play page: decoded in full, once for all its places. Other pictures take no more memory than they show. */
  artwork?: boolean
  onError?: (url: string | number) => void
}


export const defaultHeaders = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; WOW64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/69.0.3497.100 Safari/537.36',
}

const EmptyPic = memo(({ style, nativeID }: { style: ImageProps['style'], nativeID: ImageProps['nativeID'] }) => {
  const theme = useTheme()
  const { width } = StyleSheet.flatten(style) ?? {}
  return (
    <View style={StyleSheet.compose(styles.emptyPic, style)} nativeID={nativeID}>
      <Icon name="album" rawSize={typeof width == 'number' ? Math.min(width / 2, 72) : 24} color={theme['c-text-sub']} />
    </View>
  )
})

const Image = memo(({ url, cache, resizeMode = 'cover', artwork, style, onError, nativeID }: ImageProps) => {
  const theme = useTheme()
  const { width } = StyleSheet.flatten(style) ?? {}
  // The place of the picture is visible while it loads.
  const box: ImageProps['style'] = [{ backgroundColor: theme['c-surface-2'] }, style]
  const uri = typeof url == 'number'
    ? FastImage.resolveAssetSource(url).uri
    : url?.startsWith('/')
      ? 'file://' + url
      : url
  const { picture, fail } = usePicture(uri ?? undefined, artwork ? artworkWidth : typeof width == 'number' ? width : undefined)
  return (
    !picture ? <EmptyPic style={box} nativeID={nativeID} />
      : (
          <FastImage
            style={box}
            source={{
              uri: picture,
              headers: defaultHeaders,
              cache: cache === false ? 'reload' : 'force-cache',
              // priority: FastImage.priority.normal,
              // cache: cache === false ? 'web' : 'immutable',
            }}
            onError={() => { if (fail()) onError?.(url!) }}
            resizeMode={resizeMode}
            resizeMethod={artwork ? 'auto' : 'resize'}
            nativeID={nativeID}
          />
        )
  )
}, (prevProps, nextProps) => {
  return prevProps.url == nextProps.url &&
    prevProps.style == nextProps.style &&
    prevProps.nativeID == nextProps.nativeID
})

export const getSize = (uri: string, success: (width: number, height: number) => void, failure?: (error: any) => void) => {
  FastImage.getSize(uri, success, failure)
}
export const clearMemoryCache = async() => {
  // return Promise.all([FastImage.clearMemoryCache(), FastImage.clearDiskCache()])
}
export default Image

const styles = createStyle({
  emptyPic: {
    borderRadius: BorderRadius.normal,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
