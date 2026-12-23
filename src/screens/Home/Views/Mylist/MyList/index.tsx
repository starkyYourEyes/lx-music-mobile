import { useCallback, useMemo, useRef, useState } from 'react'
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import { isHorizontalMode } from '@/utils/common'
import { useTheme } from '@/store/theme/hook'
import { LIST_IDS } from '@/config/constant'
import { setActiveList, updateUserListPosition } from '@/core/list'
import { applyListProfiles, setGroupCollapsed, useListProfiles } from '@/core/listProfile'
import { resolveGroup, moveWithinGroup } from '@/core/listProfile/helpers'
import { useI18n } from '@/lang'
import { navigations } from '@/navigation'
import commonState from '@/store/common/state'
import { useMyList } from '@/store/list/hook'
import listState from '@/store/list/state'
import { usePlayInfo } from '@/store/player/hook'
import { useRecentPlayList } from '@/store/recentPlay/hook'
import { useSettingValue } from '@/store/setting/hook'
import settingState from '@/store/setting/state'
import { useBackHandler } from '@/utils/hooks/useBackHandler'
import { errorText } from '@/utils/errorText'
import { toast } from '@/utils/tools'
import { LibraryControls, LibraryHeader, LibrarySectionHeading } from '../LibraryHeader'
import { filterLibraryLists, librarySidebarWidth, sortLibraryLists, type LibraryFilter } from '../librarySort'
import PlatformLists from '../PlatformLists'
import { useListSummaries } from '../useListSummaries'
import { showListMenu } from './ListMenu'
import ListNameEdit, { type ListNameEditType } from './ListNameEdit'
import LibraryList, { type Entry, type Section } from './List'
import ListImportExport, { type ListImportExportType } from './ListImportExport'
import { handleRefreshWebDAV, handleRemove, handleSync } from './listAction'
import ListMusicSort, { type ListMusicSortType } from './ListMusicSort'
import DuplicateMusic, { type DuplicateMusicType } from './DuplicateMusic'
import ListProfileEdit, { type ListProfileEditType } from './ListProfileEdit'

const report = (error: Error) => { toast(errorText(error)) }

export default function MyList() {
  const t = useI18n()
  const { width, height } = useWindowDimensions()
  const landscape = isHorizontalMode(width, height)
  const sidebarScale = useSettingValue('list.myListSidebarScale')
  const theme = useTheme()
  const allLists = useMyList()
  const { profiles, collapsed } = useListProfiles()
  const { playerListId } = usePlayInfo()
  const recent = useRecentPlayList()
  const sort = useSettingValue('list.librarySort')
  const grid = useSettingValue('list.libraryView') == 'grid'
  const [filter, setFilter] = useState<LibraryFilter>(null)
  const [query, setQuery] = useState<string | null>(null)
  const [visibleIds, setVisibleIds] = useState<string[]>([])
  const listIds = useMemo(() => allLists.filter(item => item.id != LIST_IDS.DEFAULT).map(item => item.id), [allLists])
  const localIds = useMemo(() => listIds.filter(id => id != LIST_IDS.WEBDAV), [listIds])
  const visibleLists = useMemo(() => visibleIds.filter(id => listIds.includes(id)), [visibleIds, listIds])
  const summaries = useListSummaries(filter == 'local' ? localIds : visibleLists)
  const nameEdit = useRef<ListNameEditType>(null)
  const musicSort = useRef<ListMusicSortType>(null)
  const duplicates = useRef<DuplicateMusicType>(null)
  const files = useRef<ListImportExportType>(null)
  const profile = useRef<ListProfileEditType>(null)
  const search = query?.trim().toLocaleLowerCase() ?? ''
  const matches = (item: Entry) => item.name.toLocaleLowerCase().includes(search)

  useBackHandler(useCallback(() => {
    if (commonState.navActiveId != 'nav_library' || Object.keys(commonState.componentIds).length > 1) return false
    if (query != null) setQuery(null)
    else if (filter != null) setFilter(null)
    else return false
    return true
  }, [query, filter]))

  const move = (id: string, offset: number) => {
    if (settingState.setting['list.librarySort'] != 'custom' || !offset) return
    const lists = listState.userList
    const order = moveWithinGroup(lists, profiles, id, offset)
    if (order.some((next, i) => next != lists[i].id)) void updateUserListPosition(0, order).catch(report)
  }
  const drop = (from: string, to: string) => {
    const lists = listState.userList
    const item = lists.find(item => item.id == from)
    if (!item) return
    const group = resolveGroup(item, profiles[from])
    const siblings = lists.filter(item => resolveGroup(item, profiles[item.id]) == group)
    const target = siblings.findIndex(item => item.id == to)
    if (target >= 0) move(from, target - siblings.findIndex(item => item.id == from))
  }

  const entry = (info: LX.List.MyListInfo): Entry => {
    const { id } = info
    const group = id == LIST_IDS.WEBDAV || id == LIST_IDS.LOVE ? undefined : resolveGroup(info as LX.List.UserListInfo, profiles[id])
    const name = id == LIST_IDS.LOVE ? t('library_liked') : info.name
    const summary = summaries[id]
    const cover = id == LIST_IDS.LOVE ? undefined : profiles[id]?.coverUrl ? profiles[id].coverUrl : summary?.cover
    const count = summary && t('detail_tracks', { count: summary.count })
    const menu = () => {
      const position = Math.max(0, listState.userList.findIndex(item => item.id == id))
      showListMenu(info, { title: name, cover, subtitle: count }, {
        create: () => nameEdit.current?.showCreate(position),
        rename: list => nameEdit.current?.show(list),
        profile: list => profile.current?.show(list),
        moveGroup: list => {
          void applyListProfiles({ [list.id]: { group: group == 'external' ? 'mine' : 'external' } }).catch(report)
        },
        move: offset => { move(id, offset) },
        sort: () => musicSort.current?.show(info),
        duplicate: () => duplicates.current?.show(info),
        importFile: () => files.current?.import(info, position),
        exportFile: () => files.current?.export(info, position),
        local: () => files.current?.selectFile(info, position),
        refresh: handleRefreshWebDAV,
        sync: handleSync,
        remove: handleRemove,
      })
    }
    return {
      id,
      name,
      group,
      art: id == LIST_IDS.LOVE ? 'love' : id == LIST_IDS.WEBDAV ? 'cloud' : undefined,
      current: id == playerListId,
      cover,
      subtitle: profiles[id]?.description ? profiles[id].description : count,
      onPress: () => {
        setActiveList(id)
        navigations.pushListDetailScreen(commonState.componentIds.home!, { kind: 'my', listId: id })
      },
      onMore: menu,
    }
  }
  const personal = allLists.filter(item => item.id != LIST_IDS.DEFAULT && item.id != LIST_IDS.LOVE)
    .map(info => ({ ...entry(info), kind: info.id == LIST_IDS.WEBDAV ? 'cloud' as const : 'playlist' as const }))
  const filtered = filterLibraryLists(personal, filter, { hasLocalSongs: id => !!summaries[id]?.local }).filter(matches)
  const sorted = sortLibraryLists(filtered, sort, profiles)
  const sections: Section[] = []
  const pinned: Entry[] = []
  if (!filter || filter == 'playlist' || (filter == 'local' && summaries[LIST_IDS.LOVE]?.local)) {
    pinned.push(entry(listState.loveList))
    if (filter != 'local') {
      pinned.push({
        id: '__recent_play',
        name: t('recent_play'),
        art: 'recent',
        subtitle: recent.length ? t('detail_tracks', { count: recent.length }) : undefined,
        onPress: () => { navigations.pushRecentPlayScreen(commonState.componentIds.home!) },
      })
    }
  }
  sections.push({ id: 'pinned', entries: pinned.filter(matches) })
  if (filter == 'playlist') {
    for (const group of ['mine', 'external'] as const) {
      const entries = sorted.filter(item => item.group == group)
      sections.push({
        id: group,
        entries: collapsed[group] ? [] : entries,
        heading: <LibrarySectionHeading label={group == 'mine' ? 'phase1_group_mine' : 'phase1_group_external'}
          count={entries.length} expanded={!collapsed[group]} onPress={() => { void setGroupCollapsed(group, !collapsed[group]).catch(report) }} />,
      })
    }
  } else sections.push({ id: 'lists', entries: sorted })

  const header = <LibraryHeader landscape={landscape} query={query} onQuery={setQuery} onCreate={() => nameEdit.current?.showCreate(0)} />
  const controls = <LibraryControls filter={filter} onFilter={setFilter} sort={sort} grid={grid} landscape={landscape} />
  const listHeader = landscape ? <></> : controls
  return <>
    {!landscape && header}
    <View style={styles.content}>
      {landscape && <ScrollView style={[styles.sidebar, {
        width: librarySidebarWidth(width, sidebarScale),
        borderRightColor: theme['c-divider'],
      }]} keyboardShouldPersistTaps="handled">
        {header}
        {controls}
      </ScrollView>}
      <View style={styles.results}>
        {filter == 'platform'
          ? <PlatformLists controls={listHeader} grid={grid} landscape={landscape} sort={sort} query={search} />
          : <LibraryList key={String(filter) + grid} sections={sections} grid={grid} landscape={landscape} header={listHeader} scrollKey={filter ?? 'all'} searching={!!search}
              onVisible={setVisibleIds} onDrop={sort == 'custom' ? drop : undefined} />}
      </View>
    </View>
    <ListNameEdit ref={nameEdit} />
    <ListProfileEdit ref={profile} />
    <ListMusicSort ref={musicSort} />
    <DuplicateMusic ref={duplicates} />
    <ListImportExport ref={files} />
  </>
}

const styles = StyleSheet.create({
  content: { flex: 1, flexDirection: 'row' },
  sidebar: { flexGrow: 0, flexShrink: 0, borderRightWidth: StyleSheet.hairlineWidth },
  results: { flex: 1, minWidth: 0 },
})
