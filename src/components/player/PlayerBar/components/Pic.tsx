import { StyleSheet, View } from 'react-native'
import Image from '@/components/common/Image'
import { radius } from '@/components/ui/tokens'
import { NAV_SHEAR_NATIVE_IDS } from '@/config/constant'
import { setLoadErrorPicUrl, setMusicInfo } from '@/core/player/playInfo'
import playerState from '@/store/player/state'
import { useSettingValue } from '@/store/setting/hook'

const onError = (url: string | number) => {
  if (url != playerState.musicInfo.pic) return
  setLoadErrorPicUrl(String(url))
  setMusicInfo({ pic: null })
}
/** Has the shape of the artwork on the play page, because it flies there when the page opens. */
export default function Pic({ url }: { url?: string | null }) {
  const record = useSettingValue('playDetail.style.artwork') == 'record'
  const cover = <Image artwork url={url} nativeID={NAV_SHEAR_NATIVE_IDS.playDetail_pic} style={record ? styles.label : styles.cover} onError={onError} />
  return record ? <View style={styles.record}>{cover}<View style={styles.hole} /></View> : cover
}
const styles = StyleSheet.create({
  cover: { width: 44, height: 44, borderRadius: radius.cover },
  record: { width: 44, height: 44, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.18)', backgroundColor: '#161618', alignItems: 'center', justifyContent: 'center' },
  label: { width: 34, height: 34, borderRadius: 17 },
  hole: { position: 'absolute', width: 5, height: 5, borderRadius: 3, backgroundColor: '#161618' },
})
