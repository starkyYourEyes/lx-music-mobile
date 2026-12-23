import { useEffect, useRef, type ReactNode } from 'react'
import { Animated, type StyleProp, type ViewStyle } from 'react-native'

/**
 * The player and the full lyrics share one page and fade into each other. A hidden layer keeps its state and costs no
 * drawing; a second window for the lyrics would need another set of screen buffers.
 */
export default function Layer({ shown = true, entering = false, style, children }: {
  shown?: boolean
  /** Starts invisible and fades in. */
  entering?: boolean
  style: StyleProp<ViewStyle>
  children: ReactNode
}) {
  const opacity = useRef(new Animated.Value(entering ? 0 : 1)).current
  useEffect(() => {
    Animated.timing(opacity, { toValue: shown ? 1 : 0, duration: 220, useNativeDriver: true, isInteraction: false }).start()
  }, [shown, opacity])
  return <Animated.View style={[style, { opacity }]} pointerEvents={shown ? 'auto' : 'none'}
    importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}>
    {children}
  </Animated.View>
}
