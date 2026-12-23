import { useEffect, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import PageContent from '@/components/PageContent'
import Text from '@/components/ui/Text'
import StatusBar from '@/components/common/StatusBar'
import { IconButton } from '@/components/ui/IconButton'
import { font, size, space } from '@/components/ui/tokens'
import MiniPlayer from '@/components/player/PlayerBar'
import { useStatusbarHeight } from '@/store/common/hook'
import { setComponentId } from '@/core/common'
import { type COMPONENT_IDS } from '@/config/constant'
import { useI18n } from '@/lang'
import { pop } from '@/navigation/utils'

export default function StackPage({ componentId, name, title, right, children, onBack }: {
  componentId: string
  name: COMPONENT_IDS
  title: string
  onBack?: () => void
  right?: ReactNode
  children: ReactNode
}) {
  const t = useI18n()
  const inset = useStatusbarHeight()
  useEffect(() => { setComponentId(name, componentId) }, [name, componentId])
  return <PageContent>
    <StatusBar />
    <View style={[styles.bar, { height: size.header + inset, paddingTop: inset }]}>
      <IconButton icon="chevron-left" accessibilityLabel={t('back')} onPress={onBack ?? (() => { void pop(componentId) })} />
      <Text accessibilityRole="header" numberOfLines={1} size={font.sectionTitle} style={styles.title}>{title}</Text>
      {right}
    </View>
    <View style={styles.page}>{children}</View>
    <MiniPlayer componentId={componentId} />
  </PageContent>
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.tiny, paddingLeft: space.small, paddingRight: space.gutter - (size.touch - size.icon) / 2 },
  title: { flex: 1, fontWeight: font.bold },
  page: { flex: 1 },
})
