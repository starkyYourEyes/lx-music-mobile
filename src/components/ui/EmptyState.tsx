import { StyleSheet, TouchableOpacity, View } from 'react-native'
import Text from './Text'
import { Icon } from '@/components/common/Icon'
import { useTheme } from '@/store/theme/hook'
import { font, radius, size, space } from './tokens'

interface Props {
  icon: string
  title: string
  action?: { label: string, onPress: () => void }
}

export function EmptyState({ icon, title, action }: Props) {
  const theme = useTheme()
  return <View style={styles.container}>
    <Icon name={icon} rawSize={size.cover} color={theme['c-text-sub']} />
    <Text size={font.sectionTitle} color={theme['c-text']} style={styles.title}>{title}</Text>
    {action && <TouchableOpacity accessibilityRole="button" onPress={action.onPress} style={[styles.button, { backgroundColor: theme['c-accent'] }]}>
      <Text size={font.title} color={theme['c-on-accent']}>{action.label}</Text>
    </TouchableOpacity>}
  </View>
}

const styles = StyleSheet.create({
  container: { padding: space.large, alignItems: 'center', justifyContent: 'center', gap: space.medium },
  title: { fontWeight: font.bold, textAlign: 'center' },
  button: { minWidth: size.touch, minHeight: size.touch, paddingHorizontal: space.gutter, borderRadius: radius.card, alignItems: 'center', justifyContent: 'center' },
})
