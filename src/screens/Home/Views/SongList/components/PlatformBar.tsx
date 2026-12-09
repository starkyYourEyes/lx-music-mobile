import { View } from 'react-native'
import { ActionSheet, ChipBar, IconButton, space } from '@/components/ui'
import { useSourceListI18n } from '@/components/SourceSelector'
import { useI18n } from '@/lang'

interface Props {
  sources: LX.OnlineSource[]
  value: LX.OnlineSource
  onChange: (value: LX.OnlineSource) => void
}

export default function PlatformBar({ sources, value, onChange }: Props) {
  const t = useI18n()
  const items = useSourceListI18n(sources).map(({ label, action }) => ({ label, id: action }))
  const select = (id: string | null) => {
    const source = sources.find(item => item == id)
    if (source && source != value) onChange(source)
  }
  const showPlatforms = () => {
    void ActionSheet.show({
      header: { title: t('ui_choose_platform') },
      items: items.map(item => ({ ...item, icon: item.id == value ? 'checkbox-marked' : 'checkbox-blank-outline' })),
      onSelect: select,
    })
  }
  return <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: space.gutter, paddingRight: space.small }}>
    <View style={{ flex: 1 }}><ChipBar items={items} value={value} onChange={select} /></View>
    <IconButton icon="slider" accessibilityLabel={t('ui_choose_platform')} onPress={showPlatforms} />
  </View>
}
