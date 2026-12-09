import { useEffect, type ReactNode } from 'react'
import { View } from 'react-native'
import PageContent from '@/components/PageContent'
import Text from '@/components/ui/Text'
import StatusBar from '@/components/common/StatusBar'
import { IconButton } from '@/components/ui/IconButton'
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
    <View style={{ paddingTop: inset, flexDirection: 'row', alignItems: 'center', paddingRight: 16 }}>
      <IconButton icon="chevron-left" accessibilityLabel={t('back')} onPress={onBack ?? (() => { void pop(componentId) })} />
      <Text size={22} style={{ flex: 1, fontWeight: '700' }} numberOfLines={1}>{title}</Text>
      {right}
    </View>
    <View style={{ flex: 1 }}>{children}</View>
    <MiniPlayer componentId={componentId} />
  </PageContent>
}
