import { StyleSheet, View } from 'react-native'
import { ChipBar, size, space } from '@/components/ui'
import { useI18n } from '@/lang'
import { providers, type Provider } from '@/core/platform'
import { useTheme } from '@/store/theme/hook'
import { useHorizontalMode } from '@/utils/hooks'
import { AccountButton } from '../../../Vertical/DrawerAccount'

const platformLabels = { netease: 'home_netease', qq_music: 'ui_qq_music', kugou: 'home_kugou' } as const

export function PlatformSwitcher({ value, onChange }: { value: Provider, onChange: (provider: Provider) => void }) {
  const t = useI18n()
  return <ChipBar value={value} items={providers.map(({ id }) => ({ id, label: t(platformLabels[id]) }))}
    onChange={id => { if (id) onChange(id as Provider) }} />
}

export default function AccountHeader({ value, onChange }: { value: Provider, onChange: (provider: Provider) => void }) {
  const theme = useTheme()
  // The rail beside the page has the avatar in landscape.
  const landscape = useHorizontalMode()
  return <View style={[styles.header, landscape && styles.wide, { backgroundColor: theme['c-bg'] }]}>
    {landscape ? null : <AccountButton />}
    <View style={{ flex: 1 }}><PlatformSwitcher value={value} onChange={onChange} /></View>
  </View>
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: space.medium,
    minHeight: size.header,
    zIndex: 1,
  },
  wide: { paddingLeft: 0 },
})
