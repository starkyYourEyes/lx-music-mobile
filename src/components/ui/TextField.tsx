import { forwardRef } from 'react'
import { StyleSheet, View } from 'react-native'
import Input, { type InputProps, type InputType } from '@/components/common/Input'
import { useTheme } from '@/store/theme/hook'
import Text from './Text'
import { font, radius, size, space } from './tokens'

interface Props extends Omit<InputProps, 'size'> {
  /** Name above the field. A dialog about one single value has it in its title. */
  label?: string
}

/** The text field of dialogs and panels. */
export const TextField = forwardRef<InputType, Props>(({ label, style, ...props }, ref) => {
  const theme = useTheme()
  const field = <View style={[styles.box, { backgroundColor: theme['c-surface-2'] }]}>
    <Input ref={ref} size={font.title - 1} accessibilityLabel={label ?? props.placeholder}
      textAlignVertical={props.multiline ? 'top' : 'center'} {...props} style={[styles.input, props.multiline && styles.area, style]} />
  </View>
  return label
    ? <View style={styles.labelled}><Text size={font.secondary} color={theme['c-text-sub']}>{label}</Text>{field}</View>
    : field
})

const styles = StyleSheet.create({
  labelled: { gap: space.small - 2 },
  box: { flexDirection: 'row', borderRadius: radius.card, overflow: 'hidden' },
  input: { height: size.touch + 4, paddingLeft: 14, paddingRight: 14 },
  area: { height: 'auto', minHeight: 96, paddingTop: space.medium, paddingBottom: space.medium },
})
