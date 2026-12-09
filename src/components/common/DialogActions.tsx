import { StyleSheet, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import Text from '@/components/ui/Text'
import { font, radius, size, space } from '@/components/ui/tokens'
import Button from './Button'

interface Action { label: string, onPress: () => void, primary?: boolean, disabled?: boolean }

export default function DialogActions({ actions, reverse }: { actions: Action[], reverse?: boolean }) {
  const theme = useTheme()
  return <View style={[styles.actions, reverse && styles.reverse]}>
    {actions.map(({ label, onPress, primary, disabled }, index) => <Button key={index} onPress={onPress} disabled={disabled}
      style={[styles.button, { borderColor: theme['c-accent'], backgroundColor: theme[primary ? 'c-accent' : 'c-surface-1'] }]}>
      <Text size={font.secondary} style={styles.text} color={theme[primary ? 'c-on-accent' : 'c-text']}>{label}</Text>
    </Button>)}
  </View>
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.small, paddingHorizontal: space.gutter, paddingBottom: space.gutter },
  reverse: { flexDirection: 'row-reverse' },
  button: { flexGrow: 1, flexShrink: 1, minHeight: size.touch, borderRadius: radius.card, borderWidth: 1, paddingHorizontal: space.small, alignItems: 'center', justifyContent: 'center' },
  text: { textAlign: 'center' },
})
