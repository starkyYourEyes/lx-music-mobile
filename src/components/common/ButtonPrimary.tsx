import { memo } from 'react'

import Button, { type BtnProps } from '@/components/common/Button'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'

export interface ButtonProps extends BtnProps {
  size?: number
}

export default memo(({ disabled, size = 14, onPress, children, style, ...props }: ButtonProps) => {
  const theme = useTheme()

  return (
    <Button {...props} style={[styles.button, { backgroundColor: theme['c-button-background'] }, style]} onPress={onPress} disabled={disabled}>
      <Text size={size} style={{ fontWeight: '500', textAlign: 'center' }} color={theme['c-button-font']}>{children}</Text>
    </Button>
  )
})

const styles = createStyle({
  button: {
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    marginRight: 8,
  },
})
