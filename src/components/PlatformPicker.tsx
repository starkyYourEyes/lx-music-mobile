import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { useSourceListI18n } from '@/components/SourceSelector'
import { ActionSheet, font, radius, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'

type Source = LX.OnlineSource | 'all'

const icons: Partial<Record<Source, string>> = { wy: 'logo-wy', tx: 'logo-tx', kg: 'logo-kg' }
export const platformIcon = (source: Source) => icons[source] ?? 'compass'

interface Props<S extends Source> {
  sources: S[]
  value: S
  onChange: (source: S) => void
}

/** Names the platform in use; a tap lists the others. */
export default function PlatformPicker<S extends Source>({ sources, value, onChange }: Props<S>) {
  const t = useI18n()
  const theme = useTheme()
  const platforms = useSourceListI18n(sources)
  const label = platforms.find(item => item.action == value)?.label ?? ''
  const choose = () => {
    void ActionSheet.show({
      header: { title: t('ui_choose_platform') },
      items: platforms.map(({ action, label }) => ({ id: action, label, icon: platformIcon(action), selected: action == value })),
      onSelect: id => {
        const source = sources.find(item => item == id)
        if (source && source != value) onChange(source)
      },
    })
  }
  return <TouchableOpacity style={styles.touch} accessibilityRole="button" accessibilityLabel={t('ui_choose_platform') + ' · ' + label} onPress={choose}>
    <View style={[styles.pill, { backgroundColor: theme['c-surface-1'] }]}>
      <Icon name={platformIcon(value)} rawSize={18} color={theme['c-text']} />
      <Text numberOfLines={1} size={font.secondary} color={theme['c-text']} style={styles.label}>{label}</Text>
      <Icon name="chevron-down" rawSize={size.iconSmall} color={theme['c-text-sub']} />
    </View>
  </TouchableOpacity>
}

const styles = StyleSheet.create({
  touch: { maxWidth: '50%', minHeight: size.touch, justifyContent: 'center' },
  pill: { minHeight: size.chip, paddingLeft: space.medium, paddingRight: space.small + 2, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', gap: space.tiny + 2 },
  label: { flexShrink: 1 },
})
