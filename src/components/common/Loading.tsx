import { memo } from 'react'

import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import { ActivityIndicator, StyleSheet, type ActivityIndicatorProps } from 'react-native'
import { setSpText } from '@/utils/pixelRatio'
import UiText from '@/components/ui/Text'

export interface LoadingProps extends Omit<ActivityIndicatorProps, 'size'> {
  size?: number
  label?: string
}

export default memo(({ size = 15, label, color, style, ...props }: LoadingProps) => {
  const theme = useTheme()
  return <>
    <ActivityIndicator accessibilityRole="progressbar" accessibilityLabel={label} color={color ?? theme['c-accent']}
      style={StyleSheet.compose(label ? styles.loadingLabel : undefined, style)} size={setSpText(size)} {...props} />
    {label && <UiText color={theme['c-text-sub']} size={size * 0.8}>{label}</UiText>}
  </>
})

const styles = createStyle({
  loadingLabel: {
    marginRight: 6,
  },
})
