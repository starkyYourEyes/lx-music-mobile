import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { IconButton } from './IconButton'
import { PillButton } from './PillButton'
import Text from './Text'
import { font, radius, size, space } from './tokens'

interface Props {
  /** Height of the status bar when the bar takes the place of the page bar; without it the bar is a plain row above the list. */
  inset?: number
  count: number
  range: boolean
  allSelected: boolean
  onRange: (range: boolean) => void
  onAll: () => void
  onClose: () => void
  onMore: () => void
}

/** Shown while songs are being selected: how many, how to select more, and what to do with them. */
export function SelectionBar({ inset, count, range, allSelected, onRange, onAll, onClose, onMore }: Props) {
  const theme = useTheme()
  const t = useI18n()
  const pageBar = inset != null
  const action = (label: string, selected: boolean, onPress: () => void) => <TouchableOpacity style={styles.touch} accessibilityRole="button"
    accessibilityState={{ selected }} onPress={onPress}>
    <View style={[styles.chip, { backgroundColor: theme[selected ? 'c-text' : 'c-surface-2'] }]}>
      <Text size={font.secondary} color={theme[selected ? 'c-bg' : 'c-text']}>{label}</Text>
    </View>
  </TouchableOpacity>
  return <>
    <View style={[styles.bar, pageBar && styles.pageBar, pageBar && { height: size.header + inset, paddingTop: inset, backgroundColor: theme['c-surface-1'] }]}>
      <IconButton icon="close" accessibilityLabel={t('list_select_cancel')} onPress={onClose} />
      <Text numberOfLines={1} size={font.title} style={styles.count}>{t('list_selected', { count })}</Text>
      {action(t('list_select_range'), range, () => { onRange(!range) })}
      {action(t(allSelected ? 'list_select_unall' : 'list_select_all'), false, onAll)}
    </View>
    {count > 0 && <View style={styles.more} pointerEvents="box-none">
      <PillButton primary icon="dots-vertical" label={t('list_selected_actions', { count })} onPress={onMore} />
    </View>}
  </>
}

const styles = StyleSheet.create({
  bar: { minHeight: size.touch, flexDirection: 'row', alignItems: 'center', paddingLeft: space.small, paddingRight: space.gutter, gap: space.small },
  pageBar: { position: 'absolute', zIndex: 2, left: 0, right: 0, top: 0 },
  count: { flex: 1, fontWeight: font.bold },
  touch: { minHeight: size.touch, justifyContent: 'center' },
  chip: { minHeight: size.chip, paddingHorizontal: 14, borderRadius: radius.pill, justifyContent: 'center' },
  more: { position: 'absolute', zIndex: 2, left: 0, right: 0, bottom: space.gutter, alignItems: 'center' },
})
