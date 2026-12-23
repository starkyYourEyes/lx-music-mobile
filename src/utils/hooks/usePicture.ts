import { useEffect, useState } from 'react'
import { PixelRatio } from 'react-native'
import { scaledUri } from '../imageUri'

const none: string[] = []

/** Width of the artwork on the play page. The mini player loads the same picture, so it is there when the page opens. */
export const artworkWidth = 380

/**
 * What to load for a picture that is `width` wide on the screen: the small version if its server has one, then the original,
 * which may still be stored on the phone when there is no network. `picture` is undefined once both have failed.
 */
export function usePicture(uri: string | undefined, width?: number) {
  const [failed, setFailed] = useState(none)
  useEffect(() => { setFailed(none) }, [uri])
  const small = uri && width ? scaledUri(uri, PixelRatio.getPixelSizeForLayoutSize(width)) : uri
  const picture = [small, uri].find(item => item && !failed.includes(item))
  /** Goes on to the next address; true if there is none. */
  const fail = () => {
    if (picture) setFailed([...failed, picture])
    return picture == uri
  }
  return { picture, fail }
}
