import { StyleSheet, View } from 'react-native'
import Text from './Text'
import { Icon } from '@/components/common/Icon'
import { useTheme } from '@/store/theme/hook'
import { PillButton } from './PillButton'
import { font, size, space } from './tokens'

interface Props {
  icon: string
  title: string
  action?: { label: string, onPress: () => void }
}

export function EmptyState({ icon, title, action }: Props) {
  const theme = useTheme()
  return <View style={styles.container}>
    <Icon name={icon} rawSize={size.touch} color={theme['c-text-sub']} />
    <Text size={font.title} color={theme['c-text-sub']} style={styles.title}>{title}</Text>
    {action && <PillButton primary label={action.label} onPress={action.onPress} />}
  </View>
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: space.large, paddingVertical: space.large * 2, alignItems: 'center', justifyContent: 'center', gap: space.gutter },
  title: { textAlign: 'center' },
})
