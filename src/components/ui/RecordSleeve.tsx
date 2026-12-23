import { useEffect, useRef } from 'react'
import { Animated, Easing, View } from 'react-native'
import { Cover } from './Cover'
import { GradientView } from './GradientView'
import { Record, labelShare } from './Turntable'
import { useReduceMotion } from './useReduceMotion'

/** Room that the record takes beside its sleeve, as a share of the sleeve. */
export const recordRoom = 0.3
// How far it is moved in its sleeve, where only its edge looks out, and out of it.
const inside = 0.084
const outside = 0.31

interface Props {
  uri?: string
  size: number
  /** The record is out of its sleeve: this is what the player has on. */
  out: boolean
}

/**
 * A playlist cover as the sleeve of a record.
 * The room beside it is there from the start, so nothing moves when the record comes out.
 */
export function RecordSleeve({ uri, size, out }: Props) {
  const reduceMotion = useReduceMotion()
  const slide = useRef(new Animated.Value(out ? 1 : 0)).current
  useEffect(() => {
    const animation = Animated.timing(slide, { toValue: out ? 1 : 0, duration: reduceMotion ? 0 : 420, easing: Easing.bezier(0.2, 0.75, 0.2, 1), useNativeDriver: true })
    animation.start()
    return () => { animation.stop() }
  }, [out, reduceMotion, slide])
  const record = size * 0.946
  return <View style={{ width: size * (1 + recordRoom), height: size }}>
    <Animated.View style={{
      position: 'absolute',
      top: size * 0.027,
      left: size * 0.04,
      transform: [
        { translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [size * inside, size * outside] }) },
        { rotate: slide.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '24deg'] }) },
      ],
    }}>
      <Record size={record}><Cover round uri={uri} size={record * labelShare} /></Record>
    </Animated.View>
    <Cover uri={uri} size={size} />
    {/* The opening of the sleeve */}
    <GradientView colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.2)']} angle={90} style={{ position: 'absolute', top: 0, bottom: 0, left: size - 7, width: 7 }} />
  </View>
}
