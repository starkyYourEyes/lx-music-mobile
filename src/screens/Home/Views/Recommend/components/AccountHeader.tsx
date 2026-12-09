import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { ChipBar, size, space } from '@/components/ui'
import { useI18n } from '@/lang'
import { providers, type Provider } from '@/core/platform'
import { useTheme } from '@/store/theme/hook'
import { AccountAvatar } from '../../../Vertical/DrawerAccount'

const platformLabels = { netease: 'home_netease', qq_music: 'ui_qq_music', kugou: 'home_kugou' } as const

export function PlatformSwitcher({ value, onChange }: { value: Provider, onChange: (provider: Provider) => void }) {
  const t = useI18n()
  return <ChipBar value={value} items={providers.map(({ id }) => ({ id, label: t(platformLabels[id]) }))}
    onChange={id => { if (id) onChange(id as Provider) }} />
}

export default function AccountHeader({ value, onChange }: { value: Provider, onChange: (provider: Provider) => void }) {
  const t = useI18n()
  const theme = useTheme()
  return <View style={[styles.header, { backgroundColor: theme['c-bg'] }]}>
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('ui_open_menu')}
      style={{ width: size.touch, height: size.touch, justifyContent: 'center', alignItems: 'center' }}
      onPress={() => { global.app_event.changeMenuVisible(true) }}><AccountAvatar /></TouchableOpacity>
    <View style={{ flex: 1 }}><PlatformSwitcher value={value} onChange={onChange} /></View>
  </View>
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.medium,
    gap: space.small,
    minHeight: size.header,
    zIndex: 1,
  },
})
