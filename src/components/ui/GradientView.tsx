import { requireNativeComponent, StyleSheet, View, type ViewProps } from 'react-native'

interface GradientProps {
  colors: string[]
  locations?: number[]
  angle?: number
}

const NativeGradient = requireNativeComponent<GradientProps & ViewProps>('LXGradientView')
const styles = StyleSheet.create({ container: { overflow: 'hidden' } })

export const GradientView = ({ colors, locations, angle, style, children, ...props }: GradientProps & ViewProps) => (
  <View {...props} style={[styles.container, style]}>
    <NativeGradient colors={colors} locations={locations} angle={angle} style={StyleSheet.absoluteFill} />
    {children}
  </View>
)

export default GradientView
