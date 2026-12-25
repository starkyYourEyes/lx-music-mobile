import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Slider from '@react-native-community/slider'
import Text from '@/components/ui/Text'
import { font, size, space } from '@/components/ui/tokens'
import { seek } from '@/core/player/player'
import { useI18n } from '@/lang'
import { useProgress, useStatusText } from '@/store/player/hook'
import { useTheme } from '@/store/theme/hook'
import { formatPlayTime2 } from '@/utils'

export default function PlayInfo({ visible }: { visible: boolean }) {
  const { nowPlayTime, maxPlayTime, maxPlayTimeStr } = useProgress(visible)
  const [preview, setPreview] = useState<number | null>(null)
  const status = useStatusText()
  const theme = useTheme()
  const t = useI18n()
  return <>
    <Slider accessibilityLabel={t('player_seek')} style={styles.slider} minimumValue={0} maximumValue={maxPlayTime || 1}
      disabled={!maxPlayTime} value={preview ?? nowPlayTime} onSlidingStart={setPreview} onValueChange={setPreview}
      onSlidingComplete={time => {
        setPreview(null)
        seek(time)
      }}
      minimumTrackTintColor={theme['c-text']} maximumTrackTintColor={theme['c-text-sub']} thumbTintColor={theme['c-text']} />
    <View style={styles.times}>
      <Text size={font.caption} color={theme['c-text-sub']}>{formatPlayTime2(preview ?? nowPlayTime)}</Text>
      <Text size={font.caption} numberOfLines={1} color={theme['c-text-sub']} style={styles.status}>{status}</Text>
      <Text size={font.caption} color={theme['c-text-sub']}>{maxPlayTimeStr}</Text>
    </View>
  </>
}

const styles = StyleSheet.create({
  slider: { height: size.touch, marginHorizontal: -14 },
  times: { flexDirection: 'row', alignItems: 'center', columnGap: space.small, marginTop: -space.small },
  status: { flex: 1, textAlign: 'center' },
})
