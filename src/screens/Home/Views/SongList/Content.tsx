import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { FlatList, StyleSheet, TouchableOpacity, View } from 'react-native'
import DrawerLayoutFixed, { type DrawerLayoutFixedType } from '@/components/common/DrawerLayoutFixed'
import { ActionSheet, ChipBar, IconButton, font, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { COMPONENT_IDS } from '@/config/constant'
import { getTags } from '@/core/songlist'
import { useI18n } from '@/lang'
import { navigations } from '@/navigation'
import { useSettingValue } from '@/store/setting/hook'
import songlistState, { type TagInfo } from '@/store/songlist/state'
import { useTheme } from '@/store/theme/hook'
import { getSongListSetting, saveSongListSetting } from '@/utils/data'
import { scaleSizeW } from '@/utils/pixelRatio'
import PlatformBar from './components/PlatformBar'
import OpenList, { type ModalType } from './HeaderBar/OpenList/Modal'
import List from './List'

type Filters = Awaited<ReturnType<typeof getSongListSetting>>
interface Props {
  componentId: string
  initialSource?: LX.OnlineSource
  initialTag?: string
}
export interface SongListType { showMenu: () => void }

export default forwardRef<SongListType, Props>(({ componentId, initialSource, initialTag }, ref) => {
  const t = useI18n()
  const theme = useTheme()
  const drawerSide = useSettingValue('common.drawerLayoutPosition')
  const drawer = useRef<DrawerLayoutFixedType>(null)
  const input = useRef<ModalType>(null)
  const [filters, setFilters] = useState<Filters>()
  const [tags, setTags] = useState<TagInfo>()
  const [tagError, setTagError] = useState(false)
  const [retry, setRetry] = useState(0)
  const source = filters?.source

  useEffect(() => {
    let active = true
    void getSongListSetting().then(saved => {
      if (!active) return
      const source = initialSource ?? saved.source
      const sameSource = saved.source == source
      const sorts = songlistState.sortList[source] ?? []
      const tagId = String(initialTag ?? (sameSource ? saved.tagId : ''))
      const info = {
        source,
        sortId: String((sameSource ? sorts.find(sort => String(sort.id) == String(saved.sortId))?.id : undefined) ?? sorts[0]?.id ?? ''),
        tagId,
        tagName: sameSource && tagId == saved.tagId ? saved.tagName : '',
      }
      setFilters(info)
      if (initialSource != null || initialTag != null) void saveSongListSetting(info)
    })
    return () => { active = false }
  }, [initialSource, initialTag])

  useEffect(() => {
    if (!source) return
    let active = true
    setTagError(false)
    setTags(songlistState.tags[source])
    void getTags(source).then(data => {
      if (active) setTags(data)
    }).catch(() => { if (active) setTagError(true) })
    return () => { active = false }
  }, [source, retry])

  useImperativeHandle(ref, () => ({
    showMenu() {
      if (!source) return
      void ActionSheet.show({
        items: [{ id: 'open', label: t('ui_open_playlist_id'), icon: 'album' }],
        onSelect: () => { input.current?.show(source) },
      })
    },
  }), [source, t])

  const categories = useMemo(() => {
    const all = new Map<string, { id: string, label: string, group: string }>()
    all.set('', { id: '', label: t('songlist_tag_default'), group: '' })
    if (tags && tags.source == source) {
      for (const group of tags.tags) {
        for (const tag of group.list) all.set(String(tag.id), { id: String(tag.id), label: tag.name, group: group.name })
      }
      for (const tag of tags.hotTag) {
        if (!all.has(String(tag.id))) all.set(String(tag.id), { id: String(tag.id), label: tag.name, group: t('songlist_tag_hot') })
      }
    }
    return all
  }, [tags, source, t])

  if (!filters || !source) return null
  const change = (updates: Partial<Filters>) => {
    const next = { ...filters, ...updates }
    setFilters(next)
    void saveSongListSetting(next)
  }
  const chooseTag = (id: string | null) => {
    drawer.current?.closeDrawer()
    if (id == null || id == filters.tagId) return
    const tag = categories.get(id)
    if (tag) change({ tagId: id, tagName: tag.label })
  }
  const shortcuts = new Set(['', filters.tagId])
  if (tags?.source == source) {
    const candidates = tags.hotTag.length ? tags.hotTag : tags.tags.flatMap(group => group.list)
    for (const tag of candidates.slice(0, 12)) shortcuts.add(String(tag.id))
  }

  return <DrawerLayoutFixed ref={drawer} visibleNavNames={[COMPONENT_IDS.home, COMPONENT_IDS.browse]} drawerPosition={drawerSide}
    widthPercentage={0.8} widthPercentageMax={scaleSizeW(560)} drawerBackgroundColor={theme['c-surface-1']}
    renderNavigationView={() => <View style={styles.drawer}>
      <Text accessibilityRole="header" style={styles.heading} size={font.sectionTitle}>{t('ui_all_categories')}</Text>
      <FlatList data={Array.from(categories.values())} keyExtractor={item => item.id} extraData={filters.tagId}
        getItemLayout={(_, index) => ({ length: size.action, offset: size.action * index, index })}
        renderItem={({ item }) => <TouchableOpacity accessibilityRole="button" accessibilityState={{ selected: filters.tagId == item.id }}
          style={[styles.tag, filters.tagId == item.id && { backgroundColor: theme['c-surface-2'] }]} onPress={() => { chooseTag(item.id) }}>
          <Text numberOfLines={1} size={font.title} color={theme['c-text']}>{item.label}</Text>
          {item.group ? <Text numberOfLines={1} size={font.caption} color={theme['c-text-sub']}>{item.group}</Text> : null}
        </TouchableOpacity>}
        ListFooterComponent={tagError ? <TouchableOpacity accessibilityRole="button" style={styles.tag} onPress={() => { setRetry(retry + 1) }}>
          <Text size={font.secondary} color={theme['c-text-sub']}>{t('list_error')}</Text>
        </TouchableOpacity> : tags ? null : <Text size={font.secondary}>{t('list_loading')}</Text>} />
    </View>}>
    <List componentId={componentId} source={source} sortId={filters.sortId} tagId={filters.tagId} header={<View style={styles.filters}>
      <PlatformBar sources={songlistState.sources} value={source} onChange={next => {
        change({ source: next, tagId: '', tagName: '', sortId: String(songlistState.sortList[next]?.[0]?.id ?? '') })
      }} />
      <View style={styles.categories}>
        <View style={styles.grow}><ChipBar value={filters.tagId} onChange={chooseTag}
          items={Array.from(shortcuts, id => ({ id, label: categories.get(id)?.label ?? (filters.tagName || id) }))} /></View>
        <IconButton icon="menu" accessibilityLabel={t('ui_all_categories')} onPress={() => { drawer.current?.openDrawer() }} />
      </View>
      <View style={styles.sorts}>
        <ChipBar value={filters.sortId} items={(songlistState.sortList[source] ?? []).map(sort => ({ id: String(sort.id), label: t(`songlist_${sort.tid}`) }))}
          onChange={id => { if (id != null) change({ sortId: id }) }} />
      </View>
    </View>} />
    <OpenList ref={input} onOpenId={(id, source) => { navigations.pushSonglistDetailScreen(componentId, { id, source, author: '', name: '' }) }} />
  </DrawerLayoutFixed>
})

const styles = StyleSheet.create({
  filters: { paddingVertical: space.small, gap: space.small },
  grow: { flex: 1 },
  drawer: { flex: 1, paddingVertical: space.medium },
  heading: { paddingHorizontal: space.gutter, marginBottom: space.small, fontWeight: font.bold },
  tag: { height: size.action, justifyContent: 'center', paddingHorizontal: space.gutter },
  categories: { flexDirection: 'row', alignItems: 'center', paddingLeft: space.gutter, paddingRight: space.small },
  sorts: { paddingHorizontal: space.gutter },
})
