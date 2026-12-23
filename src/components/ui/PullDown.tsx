import { useMemo, useRef } from 'react'
import { Animated, requireNativeComponent, type NativeSyntheticEvent, type ViewProps } from 'react-native'
import { space } from './tokens'

type PullEvent = NativeSyntheticEvent<{ y: number, velocity: number }>

/** Reports a finger that pulls downwards, also on a list that is already at its top. */
export const PullView = Animated.createAnimatedComponent(requireNativeComponent<ViewProps & {
  onPull: (event: PullEvent) => void
  onPullEnd: (event: PullEvent) => void
}>('LXPullView'))

/** Handlers for a `PullView`: `offset` follows the finger, and `onClose` is called after a long pull or a short quick one. */
export function usePullDown(offset: Animated.Value, onClose: () => void) {
  const close = useRef(onClose)
  close.current = onClose
  return useMemo(() => ({
    onPull: Animated.event([{ nativeEvent: { y: offset } }], { useNativeDriver: true }),
    onPullEnd: ({ nativeEvent: { y, velocity } }: PullEvent) => {
      const closes = y > 96 ? velocity > -0.5 : y > space.large && velocity > 0.5
      if (closes) close.current()
      // While it closes it stays where the finger left it. If its owner refuses, such as during an import, it comes back.
      Animated.spring(offset, { toValue: 0, delay: closes ? 500 : 0, overshootClamping: true, useNativeDriver: true }).start()
    },
  }), [offset])
}
