import { useEffect, useState, type ReactNode } from 'react'
import { Animated, StyleSheet, View } from 'react-native'

interface Props {
  value: string
  children: (value: string) => ReactNode
}

/** Fades a background to its next value on the native side: one render per change instead of one per frame. */
export function CrossFade({ value, children }: Props) {
  const [state, setState] = useState(() => ({ value, previous: null as string | null, opacity: new Animated.Value(1) }))
  let current = state
  if (state.value != value) {
    current = { value, previous: state.value, opacity: new Animated.Value(0) }
    setState(current)
  }
  useEffect(() => {
    if (current.previous == null) return
    const fade = Animated.timing(current.opacity, { toValue: 1, duration: 260, useNativeDriver: true, isInteraction: false })
    // The layer below is not needed any more once it is covered.
    fade.start(({ finished }) => { if (finished) setState(latest => latest == current ? { ...latest, previous: null } : latest) })
    return () => { fade.stop() }
  }, [current])
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    {current.previous != null && <View style={StyleSheet.absoluteFill}>{children(current.previous)}</View>}
    <Animated.View key={current.value} style={[StyleSheet.absoluteFill, { opacity: current.opacity }]}>{children(current.value)}</Animated.View>
  </View>
}
