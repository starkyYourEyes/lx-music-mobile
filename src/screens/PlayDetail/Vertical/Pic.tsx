import { useMemo } from 'react'
import { PanResponder, StyleSheet, View, useWindowDimensions } from 'react-native'
import { Cover } from '@/components/ui/Cover'
import { radius, space } from '@/components/ui/tokens'
import { NAV_SHEAR_NATIVE_IDS } from '@/config/constant'
import { playNext, playPrev } from '@/core/player/player'
import { resolveSwipeAction } from '@/core/player/resolveSwipeAction'

export default function Pic({ uri, size }: { uri?: string | null, size?: number }) {
  const { width } = useWindowDimensions()
  const coverWidth = size ?? width - space.large * 2
  const responder = useMemo(() => {
    let startX = 0
    let startY = 0
    return PanResponder.create({
      onStartShouldSetPanResponderCapture: event => {
        startX = event.nativeEvent.pageX
        startY = event.nativeEvent.pageY
        return false
      },
      onMoveShouldSetPanResponder: (_, { dx, dy }) => Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.5,
      onPanResponderRelease: (event, { vx }) => {
        const { pageX, pageY } = event.nativeEvent
        const action = resolveSwipeAction({ dx: pageX - startX, dy: pageY - startY, vx, width: coverWidth })
        if (action == 'next') void playNext()
        else if (action == 'prev') void playPrev()
      },
    })
  }, [coverWidth])
  return <View {...responder.panHandlers} style={styles.cover} collapsable={false} nativeID={NAV_SHEAR_NATIVE_IDS.playDetail_pic}>
    <Cover uri={uri ?? undefined} size={coverWidth} />
  </View>
}

const styles = StyleSheet.create({
  cover: { overflow: 'hidden', borderRadius: radius.card, alignSelf: 'center' },
})
