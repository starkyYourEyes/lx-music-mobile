import { forwardRef } from 'react'
import { StyleSheet, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import Input, { type InputProps, type InputType } from '@/components/common/Input'
import { useTheme } from '@/store/theme/hook'
import { font, radius, size, space } from './tokens'

/** The one search box: a rounded field with the magnifier inside. */
export const SearchField = forwardRef<InputType, Omit<InputProps, 'style' | 'size'> & {
  /** On a panel, which has the colour of the field itself. */
  raised?: boolean
}>(({ raised, ...props }, ref) => {
  const theme = useTheme()
  // In landscape the keyboard would cover the results with an editor of its own. Dialogs leave it on: they have no room beside the keyboard.
  return <View style={[styles.field, !props.value && styles.empty, { backgroundColor: theme[raised ? 'c-surface-2' : 'c-surface-1'] }]}>
    <Icon name="search-2" rawSize={18} color={theme['c-text-sub']} />
    <Input ref={ref} size={font.title - 1} style={styles.input} returnKeyType="search" disableFullscreenUI clearBtn={!!props.value} {...props} />
  </View>
})

const styles = StyleSheet.create({
  field: { flex: 1, height: size.touch, borderRadius: radius.pill, paddingLeft: 14, flexDirection: 'row', alignItems: 'center', gap: space.tiny },
  // Filled, the button that clears the field ends it.
  empty: { paddingRight: 14 },
  input: { height: size.touch },
})
