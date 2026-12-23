import { Pressable, StyleSheet, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { ActionSheet, ChipBar, IconButton, SearchField, font, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { useI18n, type Message } from '@/lang'
import { AccountButton } from '../../Vertical/DrawerAccount'
import { updateSetting } from '@/core/common'
import { useTheme } from '@/store/theme/hook'
import type { LibraryFilter } from './librarySort'

export function LibraryHeader({ landscape, query, onQuery, onCreate }: {
  landscape: boolean
  query: string | null
  onQuery: (query: string | null) => void
  onCreate: () => void
}) {
  const t = useI18n()
  const theme = useTheme()
  return <View style={[styles.header, landscape && styles.sidebarActions]}>
    {!landscape && <AccountButton />}
    {!landscape && query == null && <Text numberOfLines={1} size={font.pageTitle} color={theme['c-text']} style={styles.title}>{t('nav_library')}</Text>}
    {query != null && <SearchField autoFocus value={query} onChangeText={onQuery} placeholder={t('library_search')} accessibilityLabel={t('library_search')} />}
    <IconButton accessibilityLabel={t(query == null ? 'library_search' : 'close')} icon={query == null ? 'search-2' : 'close'}
      onPress={() => { onQuery(query == null ? '' : null) }} />
    {query == null && <IconButton icon="plus" accessibilityLabel={t('list_create')} onPress={onCreate} />}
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
      items: sortModes.map(id => ({ id, selected: id == sort, label: t(sortLabels[id]) })),
      onSelect: id => { updateSetting({ 'list.librarySort': id as keyof typeof sortLabels }) },
    })
  }
  return <View style={[styles.controls, landscape && styles.inset]}>
    <ChipBar wrap={landscape} items={Object.entries(filterLabels).map(([id, label]) => ({ id, label: t(label) }))} value={filter}
      onChange={id => { onFilter(id as LibraryFilter) }} />
    <View style={[styles.toolbar, !landscape && styles.inset]}>
      <Pressable style={styles.sort} accessibilityRole="button" accessibilityLabel={t('library_sort') + ' · ' + t(sortLabels[sort])} onPress={showSort}>
        <Icon name="sort" rawSize={18} color={theme['c-text-sub']} />
        <Text numberOfLines={1} size={font.secondary} color={theme['c-text-sub']}>{t(sortLabels[sort])}</Text>
      </Pressable>
      <IconButton quiet icon={grid ? 'list' : 'grid'} accessibilityLabel={t(grid ? 'library_list' : 'library_grid')}
        onPress={() => { updateSetting({ 'list.libraryView': grid ? 'list' : 'grid' }) }} />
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
  const text = <>
    <Text numberOfLines={1} size={font.title} color={theme['c-text']} style={styles.headingText}>{title}</Text>
    <Text size={font.secondary} color={theme['c-text-sub']}>{count}</Text>
    {expanded != null && <Icon name={expanded ? 'chevron-down' : 'chevron-right'} rawSize={18} color={theme['c-text-sub']} />}
  </>
  return <View style={styles.heading}>
    {onPress ? <Pressable style={styles.expand} accessibilityRole="button" accessibilityState={{ expanded }} onPress={onPress}>{text}</Pressable> : <View style={styles.expand}>{text}</View>}
    {refresh && <IconButton quiet icon="available_updates" accessibilityLabel={t('ui_refresh_section', { title })} disabled={busy} onPress={refresh} />}
  </View>
}

const styles = StyleSheet.create({
  header: { minHeight: size.header, paddingLeft: space.medium, paddingRight: space.gutter - (size.touch - size.icon) / 2, flexDirection: 'row', alignItems: 'center', gap: space.tiny },
  sidebarActions: { minHeight: size.touch, justifyContent: 'flex-end' },
  title: { flex: 1, marginLeft: space.tiny, fontWeight: font.bold },
  // The icon ends on the page margin although its touch area reaches further.
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginRight: -(size.touch - size.icon) / 2 },
  controls: { paddingTop: space.tiny },
  inset: { paddingHorizontal: space.gutter },
  sort: { flexShrink: 1, minHeight: size.touch, flexDirection: 'row', gap: space.small, alignItems: 'center' },
  heading: { height: size.touch, paddingLeft: space.gutter, paddingRight: space.gutter - (size.touch - size.icon) / 2, flexDirection: 'row', alignItems: 'center' },
  headingText: { flexShrink: 1, fontWeight: font.bold },
  expand: { flex: 1, height: size.touch, flexDirection: 'row', alignItems: 'center', gap: space.small },
})
