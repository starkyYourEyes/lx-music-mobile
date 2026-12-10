import { Pressable, StyleSheet, TextInput, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { ActionSheet, ChipBar, IconButton, font, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { useI18n, type Message } from '@/lang'
import { AccountAvatar } from '../../Vertical/DrawerAccount'
import { updateSetting } from '@/core/common'
import { useTheme } from '@/store/theme/hook'
import { useFontSize } from '@/store/common/hook'
import type { LibraryFilter } from './librarySort'

export function LibraryHeader({ landscape, query, onQuery, onCreate }: {
  landscape: boolean
  query: string | null
  onQuery: (query: string | null) => void
  onCreate: () => void
}) {
  const t = useI18n()
  const theme = useTheme()
  const fontScale = useFontSize()
  return <View style={[styles.header, landscape && styles.sidebarActions]}>
    {!landscape && <Pressable style={styles.avatar} accessibilityRole="button" accessibilityLabel={t('ui_open_menu')}
      onPress={() => { global.app_event.changeMenuVisible(true) }}><AccountAvatar /></Pressable>}
    {!landscape && query == null && <Text numberOfLines={1} size={font.pageTitle} color={theme['c-text']} style={styles.title}>{t('nav_library')}</Text>}
    {query != null && <TextInput autoFocus value={query} onChangeText={onQuery} returnKeyType="search"
      placeholder={t('library_search')} accessibilityLabel={t('library_search')} placeholderTextColor={theme['c-text-sub']}
      style={[styles.input, { color: theme['c-text'], fontSize: font.title * fontScale }]} />}
    <IconButton accessibilityLabel={t(query == null ? 'library_search' : 'close')} icon={query == null ? 'search-2' : 'close'}
      onPress={() => { onQuery(query == null ? '' : null) }} />
    <Pressable accessibilityRole="button" accessibilityLabel={t('list_create')} style={styles.avatar} onPress={onCreate}>
      <Text size={font.largeTitle} color={theme['c-text']}>+</Text>
    </Pressable>
  </View>
}

const filterLabels = { playlist: 'nav_songlist', platform: 'library_platform', local: 'library_local', cloud: 'library_cloud' } as const
const sortLabels = { custom: 'library_sort_custom', name: 'library_sort_name', created: 'library_sort_created' } as const
const sortModes = Object.keys(sortLabels) as Array<keyof typeof sortLabels>

export function LibraryControls({ filter, onFilter, sort, grid, landscape }: {
  filter: LibraryFilter
  onFilter: (filter: LibraryFilter) => void
  sort: LX.AppSetting['list.librarySort']
  grid: boolean
  landscape: boolean
}) {
  const t = useI18n()
  const theme = useTheme()
  const showSort = () => {
    void ActionSheet.show({
      header: { title: t('library_sort') },
      items: sortModes.map(id => ({ id, icon: id == sort ? 'checkbox-marked' : 'checkbox-blank-outline', label: t(sortLabels[id]) })),
      onSelect: id => { updateSetting({ 'list.librarySort': id as keyof typeof sortLabels }) },
    })
  }
  return <View style={[styles.controls, landscape && styles.inset]}>
    <ChipBar wrap={landscape} items={Object.entries(filterLabels).map(([id, label]) => ({ id, label: t(label) }))} value={filter}
      onChange={id => { onFilter(id as LibraryFilter) }} />
    <View style={[styles.toolbar, !landscape && styles.inset]}>
      <Pressable style={styles.sort} accessibilityRole="button" accessibilityLabel={t('library_sort') + ' · ' + t(sortLabels[sort])} onPress={showSort}>
        <Icon name="list-order" rawSize={size.iconSmall} color={theme['c-text-sub']} />
        <Text numberOfLines={1} size={font.secondary} color={theme['c-text-sub']}>{t(sortLabels[sort])}</Text>
      </Pressable>
      <Pressable style={styles.view} accessibilityRole="button" accessibilityLabel={t(grid ? 'library_list' : 'library_grid')}
        onPress={() => { updateSetting({ 'list.libraryView': grid ? 'list' : 'grid' }) }}>
        <Text numberOfLines={1} size={font.secondary} color={theme['c-text']}>{t(grid ? 'library_list' : 'library_grid')}</Text>
      </Pressable>
    </View>
  </View>
}

export function LibrarySectionHeading({ label, count, expanded, onPress, refresh, busy }: {
  label: keyof Message
  count: number
  expanded?: boolean
  onPress?: () => void
  refresh?: () => void
  busy?: boolean
}) {
  const t = useI18n()
  const theme = useTheme()
  const title = t(label)
  const text = <Text numberOfLines={1} size={font.sectionTitle} color={theme['c-text']} style={styles.title}>
    {title} · {count}{expanded != null ? expanded ? ' ▾' : ' ▸' : ''}
  </Text>
  return <View style={styles.heading}>
    {onPress ? <Pressable style={styles.expand} accessibilityRole="button" accessibilityState={{ expanded }} onPress={onPress}>{text}</Pressable> : text}
    {refresh && <IconButton icon="available_updates" accessibilityLabel={t('ui_refresh_section', { title })} disabled={busy} onPress={refresh} />}
  </View>
}

const styles = StyleSheet.create({
  header: { minHeight: size.header, paddingHorizontal: space.small, flexDirection: 'row', alignItems: 'center', gap: space.tiny },
  sidebarActions: { minHeight: size.touch, justifyContent: 'flex-end' },
  title: { flex: 1, fontWeight: font.bold },
  input: { flex: 1, minHeight: size.touch },
  avatar: { minWidth: size.touch, minHeight: size.touch, alignItems: 'center', justifyContent: 'center' },
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  controls: { paddingTop: space.tiny },
  inset: { paddingHorizontal: space.gutter },
  sort: { flexShrink: 1, minHeight: size.touch, flexDirection: 'row', gap: space.small, alignItems: 'center' },
  view: { minWidth: size.touch, minHeight: size.touch, justifyContent: 'center', alignItems: 'center' },
  heading: { height: size.touch, paddingHorizontal: space.gutter, flexDirection: 'row', alignItems: 'center' },
  expand: { flex: 1, height: size.touch, flexDirection: 'row', alignItems: 'center' },
})
