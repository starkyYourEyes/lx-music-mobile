import { useCallback, useMemo, useRef, useState } from 'react'
import { Animated, PanResponder, StyleSheet, TouchableOpacity, View } from 'react-native'
import { useKeyboard, useHorizontalMode } from '@/utils/hooks'
import { useCoverColor } from '@/utils/useCoverColor'
import { usePlayerMusicInfo } from '@/store/player/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import playerState from '@/store/player/state'
import settingState from '@/store/setting/state'
import commonState from '@/store/common/state'
import { LIST_IDS } from '@/config/constant'
import { navigations, popTo, popToRoot } from '@/navigation'
import { useI18n } from '@/lang'
import { size, space } from '@/components/ui/tokens'
import { CrossFade } from '@/components/ui/CrossFade'
import { playNext, playPrev } from '@/core/player/player'
import { resolveSwipeAction } from '@/core/player/resolveSwipeAction'
import Pic from './components/Pic'
import Title from './components/Title'
import ProgressLine from './components/PlayInfo'
import Controls from './components/ControlBtn'
import { resolveMiniDrag } from './miniDrag'

export function MiniPlayer({ componentId }: { componentId?: string }) {
  const t = useI18n()
  const theme = useTheme()
  const { keyboardShown } = useKeyboard()
  const autoHide = useSettingValue('common.autoHidePlayBar')
  const opacity = Math.min(100, Math.max(0, useSettingValue('playBar.backgroundOpacity'))) / 100
  const borderRadius = useSettingValue('playBar.borderRadius')
  const margin = useSettingValue('playBar.marginHorizontal')
  const horizontal = useHorizontalMode()
  const music = usePlayerMusicInfo()
  // Without a cover there is nothing to take a colour from.
  const tint = useCoverColor(music.pic, true, theme['c-surface-1'])
  const card = useRef<View>(null)
  const frame = useRef({ left: 0, bottom: 0, width: 0 })
  const offset = useRef(new Animated.Value(0)).current
  const longPressed = useRef(false)
  // Position while the finger is dragging along the progress line, 0 to 1.
  const [seeking, setSeeking] = useState<number | null>(null)
  const measure = () => {
    card.current?.measure((_x, _y, width, height, pageX, pageY) => {
      if (width) frame.current = { left: pageX, bottom: pageY + height, width }
    })
  }
  const open = useCallback(() => {
    const { home, playDetail } = commonState.componentIds
    const from = componentId ?? home
    if (playDetail) void popTo(playDetail)
    else if (from) navigations.pushPlayDetailScreen(from)
  }, [componentId])
  const pan = useMemo(() => {
    let startX = 0
    let startY = 0
    let drag: ReturnType<typeof resolveMiniDrag> = null
    const position = (pageX: number) => Math.min(1, Math.max(0, (pageX - frame.current.left) / frame.current.width))
    const reset = () => {
      if (drag == 'seek') setSeeking(null)
      else Animated.spring(offset, { toValue: 0, useNativeDriver: true, overshootClamping: true }).start()
      drag = null
    }
    return PanResponder.create({
      onStartShouldSetPanResponderCapture: event => {
        startX = event.nativeEvent.pageX
        startY = event.nativeEvent.pageY
        longPressed.current = false
        measure()
        return false
      },
      onMoveShouldSetPanResponderCapture: (_, { dx, dy }) => {
        if (longPressed.current) return false
        const next = resolveMiniDrag({
          dx,
          dy,
          fromBottom: frame.current.bottom - startY,
          canSeek: settingState.setting['common.allowProgressBarSeek'] && playerState.progress.maxPlayTime > 0 && frame.current.width > 0,
          canSwipe: !horizontal,
        })
        drag = next == 'open' && !playerState.musicInfo.id ? null : next
        return drag != null
      },
      onPanResponderGrant: () => {
        if (drag == 'swipe') offset.stopAnimation()
        if (drag == 'open') open()
      },
      // PanResponder resets dx and dy at grant, after the track's press has been cancelled.
      onPanResponderMove: ({ nativeEvent }) => {
        if (drag == 'seek') setSeeking(position(nativeEvent.pageX))
        else if (drag == 'swipe') offset.setValue(nativeEvent.pageX - startX)
      },
      onPanResponderRelease: ({ nativeEvent: { pageX, pageY } }, { vx }) => {
        if (drag == 'seek') global.app_event.setProgress(position(pageX) * playerState.progress.maxPlayTime)
        else if (drag == 'swipe') {
          const action = resolveSwipeAction({ dx: pageX - startX, dy: pageY - startY, vx, width: frame.current.width })
          if (action == 'next') void playNext()
          if (action == 'prev') void playPrev()
        }
        reset()
      },
      onPanResponderTerminate: reset,
    })
  }, [offset, horizontal, open])

  const locate = async() => {
    longPressed.current = true
    const { listId } = playerState.playMusicInfo
    if (!listId || listId == LIST_IDS.DOWNLOAD) return
    if (componentId) await popToRoot(componentId)
    global.app_event.jumpListPosition()
  }
  if (autoHide && keyboardShown) return null
  // A finger that aims at the line on the bottom edge often lands in the gap below it.
  return <View ref={card} collapsable={false} hitSlop={{ bottom: space.tiny }} onLayout={measure} {...pan.panHandlers} style={[styles.card, { borderColor: theme['c-divider'] }, horizontal
    ? styles.docked
    : { marginVertical: space.tiny, marginHorizontal: `${Math.min(20, Math.max(0, margin))}%`, borderRadius: Math.max(0, borderRadius) }]}>
    {/* A neutral panel with a tint of the cover: the cover itself stays the strongest colour. */}
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity, backgroundColor: theme['c-surface-1'] }]}>
      <CrossFade value={tint}>{backgroundColor => <View style={[StyleSheet.absoluteFill, styles.tint, { backgroundColor }]} />}</CrossFade>
    </View>
    <ProgressLine key={music.id} componentId={componentId} preview={seeking} />
    <View pointerEvents="box-none" style={styles.row}>
      {/* The song slides away below the buttons, which stay where they are. */}
      <View style={styles.window}>
        <Animated.View style={!horizontal && { transform: [{ translateX: offset }] }}>
          <TouchableOpacity activeOpacity={0.6} style={styles.track} accessibilityRole="button" accessibilityLabel={t('ui_open_player')}
            disabled={!music.id} onPress={open} onLongPress={() => { void locate() }}>
            <Pic url={music.pic} />
            <Title music={music} preview={seeking} />
          </TouchableOpacity>
        </Animated.View>
      </View>
      <Controls horizontal={horizontal} />
    </View>
  </View>
}
export default MiniPlayer

const styles = StyleSheet.create({
  card: { overflow: 'hidden', paddingBottom: 2, borderWidth: StyleSheet.hairlineWidth },
  docked: { borderLeftWidth: 0, borderRightWidth: 0, borderBottomWidth: 0 },
  tint: { opacity: 0.55 },
  row: { height: 56, flexDirection: 'row', alignItems: 'center', paddingRight: space.tiny },
  window: { flex: 1, minWidth: 0, overflow: 'hidden' },
  track: { height: size.touch, paddingLeft: 6, flexDirection: 'row', alignItems: 'center', gap: 10 },
})
