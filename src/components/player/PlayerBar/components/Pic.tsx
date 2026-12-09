import { StyleSheet } from 'react-native'
import Image from '@/components/common/Image'
import { NAV_SHEAR_NATIVE_IDS } from '@/config/constant'
import { setLoadErrorPicUrl, setMusicInfo } from '@/core/player/playInfo'
import playerState from '@/store/player/state'

const onError = (url: string | number) => {
  if (url != playerState.musicInfo.pic) return
  setLoadErrorPicUrl(String(url))
  setMusicInfo({ pic: null })
}
export default function Pic({ url }: { url?: string | null }) {
  return <Image url={url} nativeID={NAV_SHEAR_NATIVE_IDS.playDetail_pic} style={styles.cover} onError={onError} />
}
const styles = StyleSheet.create({ cover: { width: 40, height: 40, borderRadius: 4 } })
