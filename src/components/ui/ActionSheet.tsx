import { FlatList, StyleSheet, TouchableOpacity, View } from 'react-native'
import { presentDialog, type HostedDialog } from '@/navigation/dialogHost'
import { Icon } from '@/components/common/Icon'
import Text from './Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { Cover } from './Cover'
import { Sheet } from './Sheet'
import type { ActionItem } from './musicActionItems'
import { font, size, space } from './tokens'

export { buildMusicActionItems, type ActionItem } from './musicActionItems'

export interface SheetOptions {
  header?: { cover?: string, title: string, subtitle?: string }
  items: ActionItem[]
  onSelect: (id: string) => void
}

export function ActionSheetDialog({ header, items, onSelect, dismiss }: SheetOptions & Pick<HostedDialog, 'dismiss'>) {
  const theme = useTheme()
  const t = useI18n()
  const close = (id?: string) => {
    dismiss(id === undefined ? undefined : () => { onSelect(id) })
  }

  return (
    <Sheet onClose={() => { close() }} header={header && <View style={[styles.header, { borderBottomColor: theme['c-divider'] }]}>
      {header.cover ? <Cover uri={header.cover} size={size.cover} /> : null}
      <View style={styles.label}>
        <Text numberOfLines={1} size={font.title} color={theme['c-text']} style={styles.bold}>{header.title}</Text>
        {header.subtitle ? <Text numberOfLines={1} size={font.secondary} color={theme['c-text-sub']}>{header.subtitle}</Text> : null}
      </View>
    </View>}>
      <FlatList data={items} keyExtractor={item => item.id} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.list}
        getItemLayout={(_, index) => ({ length: size.action, offset: size.action * index + space.tiny, index })}
        renderItem={({ item, index }) => {
          const label = item.translateLabel ? t(item.label) : item.label
          const color = theme[item.danger ? 'c-danger' : 'c-text']
          return <TouchableOpacity style={[styles.item, item.disabled && styles.disabled]} accessibilityRole="button" accessibilityLabel={label}
            accessibilityState={{ disabled: item.disabled, selected: item.selected }} disabled={item.disabled} onPress={() => { close(item.id) }}>
            {item.group && index > 0 ? <View style={[styles.divider, { backgroundColor: theme['c-divider'] }]} /> : null}
            {item.icon ? <Icon name={item.icon} rawSize={size.icon} color={color} /> : null}
            <Text numberOfLines={1} ellipsizeMode={item.ellipsizeMode} size={font.title} color={color} style={styles.label}>{label}</Text>
            {item.selected ? <Icon name="check" rawSize={size.icon} color={theme['c-accent']} /> : null}
          </TouchableOpacity>
        }} />
    </Sheet>
  )
}

export const ActionSheet = {
  async show(options: SheetOptions) {
    return presentDialog({ type: 'sheet', options })
  },
}

const styles = StyleSheet.create({
  header: { height: size.row, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.gutter, paddingBottom: space.small, gap: space.medium, borderBottomWidth: StyleSheet.hairlineWidth },
  list: { paddingTop: space.tiny, paddingBottom: space.small },
  item: { height: size.action, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.panel, gap: space.gutter },
  divider: { position: 'absolute', top: 0, left: space.panel, right: space.panel, height: StyleSheet.hairlineWidth },
  label: { flex: 1 },
  bold: { fontWeight: font.bold },
  disabled: { opacity: 0.4 },
})
