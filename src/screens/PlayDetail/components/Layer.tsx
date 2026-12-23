import { useEffect, useRef, type ReactNode } from 'react'
import { Animated, type StyleProp, type ViewStyle } from 'react-native'
import { PullView, usePullDown } from '@/components/ui'

/**
 * The player and the full lyrics share one page and fade into each other. A hidden layer keeps its state and costs no
 * drawing; a second window for the lyrics would need another set of screen buffers.
 */
export default function Layer({ shown = true, entering = false, onPullDown, style, children }: {
  shown?: boolean
  /** Starts invisible and fades in. */
  entering?: boolean
  onPullDown: () => void
  style: StyleProp<ViewStyle>
  children: ReactNode
}) {
  const opacity = useRef(new Animated.Value(entering ? 0 : 1)).current
  const pulled = useRef(new Animated.Value(0)).current
  // The page behind cannot be shown before this one is closed, so the content resists instead of following all the way.
  const translateY = useRef(pulled.interpolate({ inputRange: [0, 100, 500], outputRange: [0, 64, 160], extrapolate: 'clamp' })).current
  const pull = usePullDown(pulled, onPullDown)
  useEffect(() => {
    Animated.timing(opacity, { toValue: shown ? 1 : 0, duration: 220, useNativeDriver: true, isInteraction: false }).start()
  }, [shown, opacity])
  return <PullView {...pull} style={[style, { opacity, transform: [{ translateY }] }]} pointerEvents={shown ? 'auto' : 'none'}
    importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}>
    {children}
  </PullView>
}
