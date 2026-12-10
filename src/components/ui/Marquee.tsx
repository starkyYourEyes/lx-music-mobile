import { useEffect, useState } from 'react'
import { AccessibilityInfo, Animated, ScrollView, StyleSheet, View, type StyleProp, type TextStyle } from 'react-native'
import Text from './Text'
import { marqueeGap, marqueePlan } from './marqueePlan'

interface Props {
  children: string
  size: number
  style?: StyleProp<TextStyle>
  center?: boolean
}

const pause = 1500

function ScrollingTitle({ children, size, style, center }: Props) {
  const [textWidth, setTextWidth] = useState(0)
  const [boxWidth, setBoxWidth] = useState(0)
  const [translateX] = useState(() => new Animated.Value(0))
  const { distance, duration } = marqueePlan(textWidth, boxWidth)

  useEffect(() => {
    translateX.setValue(0)
    if (!distance) return
    const cycle = pause + duration
    // Include the pause in the native loop so every pass starts at rest.
    const loop = Animated.loop(Animated.timing(translateX, {
      toValue: -distance,
      duration: cycle,
      easing: t => Math.max(0, (t * cycle - pause) / duration),
      useNativeDriver: true,
      isInteraction: false,
    }))
    loop.start()
    return () => { loop.stop() }
  }, [distance, duration, translateX])

  return <View accessible accessibilityRole="text" accessibilityLabel={children} style={styles.viewport}
    onLayout={({ nativeEvent }) => { setBoxWidth(nativeEvent.layout.width) }}>
    {/* Horizontal scroll content lets the first label report its full single-line width. */}
    <ScrollView horizontal scrollEnabled={false} showsHorizontalScrollIndicator={false} pointerEvents="none"
      importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={styles.scroll}
      contentContainerStyle={center && !distance ? styles.center : undefined}>
      <Animated.View style={[styles.track, { transform: [{ translateX }] }]}>
        <Text numberOfLines={1} size={size} style={style}
          onLayout={({ nativeEvent }) => { setTextWidth(nativeEvent.layout.width) }}>{children}</Text>
        {distance > 0 && <Text numberOfLines={1} size={size} style={style}>{children}</Text>}
      </Animated.View>
    </ScrollView>
  </View>
}

export function Marquee(props: Props) {
  const [reduceMotion, setReduceMotion] = useState(true)
  useEffect(() => {
    let useInitialValue = true
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', enabled => {
      useInitialValue = false
      setReduceMotion(enabled)
    })
    void AccessibilityInfo.isReduceMotionEnabled().then(enabled => {
      if (useInitialValue) setReduceMotion(enabled)
    }).catch(() => {})
    return () => {
      useInitialValue = false
      subscription.remove()
    }
  }, [])

  return reduceMotion
    ? <Text numberOfLines={1} ellipsizeMode="tail" size={props.size} style={[props.style, props.center && styles.centerText]}>{props.children}</Text>
    : <ScrollingTitle key={props.children} {...props} />
}

const styles = StyleSheet.create({
  viewport: { alignSelf: 'stretch', overflow: 'hidden' },
  scroll: { flexGrow: 0 },
  track: { flexDirection: 'row', columnGap: marqueeGap },
  center: { flexGrow: 1, justifyContent: 'center' },
  centerText: { alignSelf: 'stretch', textAlign: 'center' },
})
