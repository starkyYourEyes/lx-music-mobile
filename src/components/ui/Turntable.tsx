import { useEffect, useRef, type ReactNode } from 'react'
import { Animated, Easing, requireNativeComponent, StyleSheet, View, type ViewProps } from 'react-native'
import { useProgress } from '@/store/player/hook'
import { useTheme } from '@/store/theme/hook'
import { armAngle } from './turntableArm'
import { useReduceMotion } from './useReduceMotion'

const NativeTurntable = requireNativeComponent<ViewProps & { part: 'record' | 'arm', tint?: string }>('LXTurntableView')

/** Share of the record that its label, the cover, takes. */
export const labelShare = 0.62
const turnMs = 18000
// 30 pictures per second are enough for this speed and halve the drawing work.
const turnSteps = turnMs / 1000 * 30
const stepped = (progress: number) => Math.floor(progress * turnSteps) / turnSteps

function Label({ size, spinning, children }: { size: number, spinning: boolean, children: ReactNode }) {
  const turn = useRef(new Animated.Value(0)).current
  const from = useRef(0)
  useEffect(() => {
    if (!spinning) return
    turn.setValue(from.current)
    const loop = Animated.loop(Animated.timing(turn, { toValue: from.current + 1, duration: turnMs, easing: stepped, useNativeDriver: true, isInteraction: false }))
    loop.start()
    // The next start goes on from the angle where the record stopped.
    return () => { turn.stopAnimation(value => { from.current = value % 1 }) }
  }, [spinning, turn])
  return <Animated.View style={[styles.center, { width: size, height: size, transform: [{ rotate: turn.interpolate({ inputRange: [0, 2], outputRange: ['0deg', '720deg'] }) }] }]}>
    {children}
  </Animated.View>
}

function Arm({ radius, playing, visible }: { radius: number, playing: boolean, visible: boolean }) {
  const theme = useTheme()
  const reduceMotion = useReduceMotion()
  const { nowPlayTime, maxPlayTime } = useProgress(visible)
  const angle = armAngle(playing, nowPlayTime, maxPlayTime)
  const rotation = useRef(new Animated.Value(angle)).current
  useEffect(() => {
    if (reduceMotion) rotation.setValue(angle)
    else Animated.timing(rotation, { toValue: angle, duration: 480, easing: Easing.inOut(Easing.cubic), useNativeDriver: true, isInteraction: false }).start()
  }, [angle, reduceMotion, rotation])
  const mount = radius * 0.26
  return <Animated.View pointerEvents="none" style={{
    position: 'absolute',
    width: mount,
    height: mount,
    left: radius * 1.93 - mount / 2,
    top: radius * 0.14 - mount / 2,
    transform: [{ rotate: rotation.interpolate({ inputRange: [-90, 90], outputRange: ['-90deg', '90deg'] }) }],
  }}>
    <NativeTurntable part="arm" tint={theme['c-accent']} style={StyleSheet.absoluteFill} />
  </Animated.View>
}

/** A record that lies still. The label is a round picture of `size * labelShare`. */
export const Record = ({ size, children }: { size: number, children: ReactNode }) => (
  <View style={{ width: size, height: size }}>
    <NativeTurntable part="record" style={StyleSheet.absoluteFill} />
    <View style={[StyleSheet.absoluteFill, styles.center]}>
      {children}
      <View style={[styles.spindle, { width: size * 0.034, height: size * 0.034, borderRadius: size }]} />
    </View>
  </View>
)

interface Props {
  size: number
  playing: boolean
  /** Nothing moves while the page is covered or in the background. */
  visible: boolean
  arm?: boolean
  /** The label: a round picture of `size * labelShare`. */
  children: ReactNode
}

export function Turntable({ size, playing, visible, arm = true, children }: Props) {
  const reduceMotion = useReduceMotion()
  const label = size * labelShare
  return <View style={{ width: size, height: size }}>
    <View style={[styles.platter, { borderRadius: size }]} />
    <Record size={size}><Label size={label} spinning={playing && visible && !reduceMotion}>{children}</Label></Record>
    {arm && <Arm radius={size / 2} playing={playing} visible={visible} />}
  </View>
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  platter: { position: 'absolute', top: -10, left: -10, right: -10, bottom: -10, backgroundColor: 'rgba(127,127,127,0.16)' },
  spindle: { position: 'absolute', backgroundColor: '#C4C8CC', borderWidth: 1.5, borderColor: '#17181A' },
})
