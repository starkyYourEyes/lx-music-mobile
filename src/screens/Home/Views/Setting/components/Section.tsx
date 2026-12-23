import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import Text from '@/components/ui/Text'
import { font, radius, space } from '@/components/ui/tokens'
import { useTheme } from '@/store/theme/hook'

/** One card of related settings. Every block of a settings page brings its own. */
export default function SettingGroup({ title, description, children }: { title?: string, description?: string, children: ReactNode }) {
  const theme = useTheme()
  return <View style={styles.group}>
    {title ? <Text accessibilityRole="header" size={font.secondary} color={theme['c-text-sub']} style={styles.title}>{title}</Text> : null}
    {description ? <Text size={font.caption} color={theme['c-text-sub']} style={styles.description}>{description}</Text> : null}
    <View style={[styles.card, { backgroundColor: theme['c-surface-1'] }]}>{children}</View>
  </View>
}

const styles = StyleSheet.create({
  group: { paddingHorizontal: space.gutter },
  title: { paddingHorizontal: space.gutter, paddingBottom: space.small, fontWeight: font.medium },
  description: { paddingHorizontal: space.gutter, paddingBottom: space.small },
  card: { borderRadius: radius.card, paddingVertical: space.tiny },
})
