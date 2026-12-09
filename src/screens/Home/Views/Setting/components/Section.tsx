import type { ReactNode } from 'react'
import { StyleSheet } from 'react-native'
import { SectionHeader } from '@/components/ui/SectionHeader'
import Text from '@/components/ui/Text'
import { font, space } from '@/components/ui/tokens'
import { useTheme } from '@/store/theme/hook'

export default function SettingGroup({ title, description, children }: { title: string, description?: string, children: ReactNode }) {
  const theme = useTheme()
  return <>
    <SectionHeader title={title} />
    {description && <Text size={font.secondary} color={theme['c-text-sub']} style={styles.description}>{description}</Text>}
    {children}
  </>
}

const styles = StyleSheet.create({
  description: { paddingHorizontal: space.gutter, paddingBottom: space.small },
})
