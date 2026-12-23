import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { Animated, PanResponder, Pressable, StyleSheet, useWindowDimensions } from 'react-native'
import { labelShare, radius, size as sizes, space, Turntable } from '@/components/ui'
import { Cover } from '@/components/ui/Cover'
import { NAV_SHEAR_NATIVE_IDS } from '@/config/constant'
import { useI18n } from '@/lang'
import { playNext, playPrev } from '@/core/player/player'
import { resolveSwipeAction } from '@/core/player/resolveSwipeAction'
import { useIsPlay } from '@/store/player/hook'
import { useSettingValue } from '@/store/setting/hook'
import { artworkSize } from './artwork'

/** The square cover steps back a little while nothing plays. */
function Sleeve({ playing, children }: { playing: boolean, children: ReactNode }) {
  const scale = useRef(new Animated.Value(playing ? 1 : 0.92)).current
  useEffect(() => {
    Animated.spring(scale, { toValue: playing ? 1 : 0.92, useNativeDriver: true, overshootClamping: true }).start()
  }, [playing, scale])
  return <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>
}

export default function Pic({ uri, size, visible, onPress }: {
  uri?: string | null
  size?: number
  visible: boolean
  /** Opens the full lyrics; in landscape they are already on the page. */
  onPress?: () => void
}) {
  const t = useI18n()
  const { width, height } = useWindowDimensions()
  const style = useSettingValue('playDetail.style.artwork')
  const playing = useIsPlay()
  const side = size ?? artworkSize(style, width, height)
  const offset = useRef(new Animated.Value(0)).current
  const responder = useMemo(() => {
    let startX = 0
    let startY = 0
    const back = () => { Animated.spring(offset, { toValue: 0, useNativeDriver: true, overshootClamping: true }).start() }
    return PanResponder.create({
      onStartShouldSetPanResponderCapture: event => {
        startX = event.nativeEvent.pageX
        startY = event.nativeEvent.pageY
        return false
      },
      onMoveShouldSetPanResponder: (_, { dx, dy }) => Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.5,
      onPanResponderMove: event => { offset.setValue((event.nativeEvent.pageX - startX) * 0.6) },
      onPanResponderRelease: (event, { vx }) => {
        const { pageX, pageY } = event.nativeEvent
        const action = resolveSwipeAction({ dx: pageX - startX, dy: pageY - startY, vx, width: side })
        if (action == 'next') void playNext()
        else if (action == 'prev') void playPrev()
        back()
      },
      onPanResponderTerminate: back,
    })
  }, [side, offset])
  const cover = { uri: uri ?? undefined, artwork: true, nativeID: NAV_SHEAR_NATIVE_IDS.playDetail_pic }
  return <Animated.View {...responder.panHandlers} style={[styles.artwork, !size && (style == 'record' ? styles.record : styles.cover), { transform: [{ translateX: offset }] }]}>
    <Pressable disabled={!onPress} accessible={onPress != null} accessibilityRole="button" accessibilityLabel={t('player_full_lyrics')} onPress={onPress}>
      {style == 'record'
        ? <Turntable size={side} playing={playing} visible={visible} arm={!size}><Cover {...cover} size={side * labelShare} round /></Turntable>
        : <Sleeve playing={playing}><Cover {...cover} size={side} corner={size ? radius.coverLarge : radius.card} /></Sleeve>}
    </Pressable>
  </Animated.View>
}

const styles = StyleSheet.create({
  artwork: { alignSelf: 'center', minWidth: sizes.touch },
  record: { marginTop: space.large, marginBottom: space.gutter },
  // Larger than the record, which leaves the controls and the lyrics in the same place.
  cover: { marginTop: space.small, marginBottom: space.tiny },
})
