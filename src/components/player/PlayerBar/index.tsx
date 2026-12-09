import { useMemo, useRef } from 'react'
import { Animated, PanResponder, StyleSheet, TouchableOpacity, View } from 'react-native'
import { useKeyboard, useHorizontalMode } from '@/utils/hooks'
import { useCoverColor } from '@/utils/useCoverColor'
import { usePlayerMusicInfo } from '@/store/player/hook'
import { useSettingValue } from '@/store/setting/hook'
import playerState from '@/store/player/state'
import commonState from '@/store/common/state'
import { LIST_IDS } from '@/config/constant'
import { navigations, popTo, popToRoot } from '@/navigation'
import { useI18n } from '@/lang'
import { size } from '@/components/ui/tokens'
import { playNext, playPrev } from '@/core/player/player'
import { resolveSwipeAction } from '@/core/player/resolveSwipeAction'
import Pic from './components/Pic'
import Title from './components/Title'
import ProgressLine from './components/PlayInfo'
import Controls from './components/ControlBtn'

export function MiniPlayer({ componentId }: { componentId?: string }) {
  const t = useI18n()
  const { keyboardShown } = useKeyboard()
  const autoHide = useSettingValue('common.autoHidePlayBar')
  const opacity = useSettingValue('playBar.backgroundOpacity')
  const borderRadius = useSettingValue('playBar.borderRadius')
  const margin = useSettingValue('playBar.marginHorizontal')
  const horizontal = useHorizontalMode()
  const music = usePlayerMusicInfo()
  const backgroundColor = useCoverColor(music.pic)
  const width = useRef(0)
  const offset = useRef(new Animated.Value(0)).current
  const longPressed = useRef(false)
  const swipe = useMemo(() => {
    let startX = 0
    let startY = 0
    const reset = () => {
      Animated.spring(offset, { toValue: 0, useNativeDriver: true, overshootClamping: true }).start()
    }
    return PanResponder.create({
      onStartShouldSetPanResponderCapture: event => {
        startX = event.nativeEvent.pageX
        startY = event.nativeEvent.pageY
        longPressed.current = false
        return false
      },
      onMoveShouldSetPanResponderCapture: (_, { dx, dy }) => !longPressed.current && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.5,
      onPanResponderGrant: () => { offset.stopAnimation() },
      // PanResponder resets dx and dy at grant, after the track's press has been cancelled.
      onPanResponderMove: event => { offset.setValue(event.nativeEvent.pageX - startX) },
      onPanResponderRelease: (event, { vx }) => {
        const { pageX, pageY } = event.nativeEvent
        const action = resolveSwipeAction({ dx: pageX - startX, dy: pageY - startY, vx, width: width.current })
        if (action == 'next') void playNext()
        if (action == 'prev') void playPrev()
        reset()
      },
      onPanResponderTerminate: reset,
    })
  }, [offset])

  const open = () => {
    const { home, playDetail } = commonState.componentIds
    const from = componentId ?? home
    if (playDetail) void popTo(playDetail)
    else if (from) navigations.pushPlayDetailScreen(from)
  }
  const locate = async() => {
    longPressed.current = true
    const { listId } = playerState.playMusicInfo
    if (!listId || listId == LIST_IDS.DOWNLOAD) return
    if (componentId) await popToRoot(componentId)
    global.app_event.jumpListPosition()
  }
  if (autoHide && keyboardShown) return null
  return <View onLayout={event => { width.current = event.nativeEvent.layout.width }}
    style={[styles.card, !horizontal && {
      marginVertical: 4,
      marginHorizontal: `${Math.min(20, Math.max(0, margin))}%`,
      borderRadius: Math.max(0, borderRadius),
    }]}>
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, {
      backgroundColor,
      opacity: Math.min(100, Math.max(0, opacity)) / 100,
    }]} />
    <ProgressLine key={music.id} componentId={componentId} />
    <View pointerEvents="box-none" {...(horizontal ? {} : swipe.panHandlers)}>
      <Animated.View pointerEvents="box-none" style={[styles.row, !horizontal && { transform: [{ translateX: offset }] }]}>
        <TouchableOpacity style={styles.track} accessibilityRole="button" accessibilityLabel={t('ui_open_player')}
          disabled={!music.id} onPress={open} onLongPress={() => { void locate() }}>
          <Pic url={music.pic} />
          <Title music={music} />
        </TouchableOpacity>
        <Controls horizontal={horizontal} />
      </Animated.View>
    </View>
  </View>
}
export default MiniPlayer

const styles = StyleSheet.create({
  card: { overflow: 'hidden', paddingVertical: 4 },
  row: { height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 },
  // Leave a full touch target for scrubbing between the track and transport buttons.
  track: { flex: 1, minWidth: 0, height: size.touch, marginRight: size.touch, flexDirection: 'row', alignItems: 'center', gap: 8 },
})
