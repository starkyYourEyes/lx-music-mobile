import { FlatList, Modal, Pressable, StyleSheet, TouchableOpacity, View } from 'react-native'
import { presentDialog, type HostedDialog } from '@/navigation/dialogHost'
import { Icon } from '@/components/common/Icon'
import Text from './Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { Cover } from './Cover'
import type { ActionItem } from './musicActionItems'
import { font, radius, size, space } from './tokens'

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
    <Modal visible transparent hardwareAccelerated statusBarTranslucent animationType="slide" onRequestClose={() => { close() }}>
      <View style={styles.overlay}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: theme['c-bg'], opacity: 0.65 }]}
          accessibilityRole="button" accessibilityLabel={t('close')} onPress={() => { close() }} />
        <View style={[styles.panel, { backgroundColor: theme['c-surface-1'] }]}>
          {header && <View style={[styles.header, { borderBottomColor: theme['c-divider'] }]}>
            {header.cover ? <Cover uri={header.cover} size={size.cover} /> : null}
            <View style={styles.label}>
              <Text numberOfLines={1} size={font.title} color={theme['c-text']} style={styles.bold}>{header.title}</Text>
              {header.subtitle ? <Text numberOfLines={1} size={font.secondary} color={theme['c-text-sub']}>{header.subtitle}</Text> : null}
            </View>
          </View>}
          <FlatList data={items} keyExtractor={item => item.id} keyboardShouldPersistTaps="handled"
            getItemLayout={(_, index) => ({ length: size.action, offset: size.action * index, index })}
            renderItem={({ item }) => {
              const label = item.translateLabel ? t(item.label) : item.label
              const color = theme[item.disabled ? 'c-text-sub' : 'c-text']
              return <TouchableOpacity style={[styles.item, item.disabled && styles.disabled]} accessibilityRole="button" accessibilityLabel={label}
                accessibilityState={{ disabled: item.disabled }} disabled={item.disabled} onPress={() => { close(item.id) }}>
                <Icon name={item.icon} rawSize={size.icon} color={color} />
                <Text numberOfLines={1} ellipsizeMode={item.ellipsizeMode} size={font.title} color={color} style={[styles.label, item.danger && styles.bold]}>{label}</Text>
              </TouchableOpacity>
            }} />
        </View>
      </View>
    </Modal>
  )
}

export const ActionSheet = {
  async show(options: SheetOptions) {
    return presentDialog({ type: 'sheet', options })
  },
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  panel: { maxHeight: '85%', paddingBottom: space.small, borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card, overflow: 'hidden' },
  header: { height: size.row, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.gutter, gap: space.medium, borderBottomWidth: StyleSheet.hairlineWidth },
  item: { height: size.action, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.gutter, gap: space.gutter },
  label: { flex: 1 },
  bold: { fontWeight: font.bold },
  disabled: { opacity: 0.6 },
})
