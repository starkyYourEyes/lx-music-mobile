import Text, { type TextProps } from '@/components/common/Text'
import { useFontSize } from '@/store/common/hook'

export default function UiText({ size, style, ...props }: TextProps & { size: number }) {
  const fontScale = useFontSize()
  // Match the appearance settings: RN applies Android's font scale to this app-scaled size.
  return <Text {...props} style={[{ fontSize: size * fontScale }, style]} />
}
