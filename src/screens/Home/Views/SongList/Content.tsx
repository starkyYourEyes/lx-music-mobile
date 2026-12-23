import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import PlatformPicker from '@/components/PlatformPicker'
import { ChipBar, IconButton, size, space } from '@/components/ui'
import { getTags } from '@/core/songlist'
import { useI18n } from '@/lang'
import { navigations } from '@/navigation'
import songlistState, { type TagInfo } from '@/store/songlist/state'
import { getSongListSetting, saveSongListSetting } from '@/utils/data'
import CategorySheet, { type CategoryGroup } from './components/CategorySheet'
import OpenList, { type ModalType } from './HeaderBar/OpenList/Modal'
import List from './List'

type Filters = Awaited<ReturnType<typeof getSongListSetting>>
interface Props {
  componentId: string
  initialSource?: LX.OnlineSource
  initialTag?: string
}
export interface SongListType { openLink: () => void }

export default forwardRef<SongListType, Props>(({ componentId, initialSource, initialTag }, ref) => {
  const t = useI18n()
  const input = useRef<ModalType>(null)
  const [filters, setFilters] = useState<Filters>()
  const [tags, setTags] = useState<TagInfo>()
  const [tagError, setTagError] = useState(false)
  const [choosing, setChoosing] = useState(false)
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
    openLink() { if (source) input.current?.show(source) },
  }), [source])

  const known = tags?.source == source ? tags : undefined
  const groups = useMemo<CategoryGroup[]>(() => {
    const items = (list: TagInfo['hotTag']) => list.map(tag => ({ id: String(tag.id), label: tag.name }))
    return [
      { name: '', tags: [{ id: '', label: t('songlist_tag_default') }, ...items(known?.hotTag ?? [])] },
      ...(known?.tags ?? []).map(group => ({ name: group.name, tags: items(group.list) })),
    ]
  }, [known, t])

  if (!filters || !source) return null
  const change = (updates: Partial<Filters>) => {
    const next = { ...filters, ...updates }
    setFilters(next)
    void saveSongListSetting(next)
  }
  const all = groups.flatMap(group => group.tags)
  const chooseTag = (id: string | null) => {
    setChoosing(false)
    if (id == null || id == filters.tagId) return
    const tag = all.find(tag => tag.id == id)
    if (tag) change({ tagId: id, tagName: tag.label })
  }
  // The default, the one in use and a dozen popular ones; the rest is one tap away.
  const shortcuts = [{ id: '', label: t('songlist_tag_default') }]
  if (filters.tagId) shortcuts.push(all.find(tag => tag.id == filters.tagId) ?? { id: filters.tagId, label: filters.tagName || filters.tagId })
  for (const tag of (known?.hotTag.length ? groups[0].tags : all).slice(1, 13)) {
    if (!shortcuts.some(item => item.id == tag.id)) shortcuts.push(tag)
  }

  return <>
    <List componentId={componentId} source={source} sortId={filters.sortId} tagId={filters.tagId} header={<View style={styles.filters}>
      <View style={styles.row}>
        <View style={styles.grow}><ChipBar endPadding={space.small} value={filters.sortId} onChange={id => { if (id != null) change({ sortId: id }) }}
          items={(songlistState.sortList[source] ?? []).map(sort => ({ id: String(sort.id), label: t(`songlist_${sort.tid}`) }))} /></View>
        <PlatformPicker sources={songlistState.sources} value={source} onChange={next => {
          change({ source: next, tagId: '', tagName: '', sortId: String(songlistState.sortList[next]?.[0]?.id ?? '') })
        }} />
      </View>
      <View style={[styles.row, styles.categories]}>
        <View style={styles.grow}><ChipBar endPadding={space.small} value={filters.tagId} items={shortcuts} onChange={chooseTag} /></View>
        <IconButton icon="grid" accessibilityLabel={t('ui_all_categories')} onPress={() => { setChoosing(true) }} />
      </View>
    </View>} />
    {choosing && <CategorySheet groups={groups} value={filters.tagId} status={tagError ? 'error' : known ? 'ready' : 'loading'}
      onSelect={chooseTag} onRetry={() => { setRetry(retry + 1) }} onClose={() => { setChoosing(false) }} />}
    <OpenList ref={input} onOpenId={(id, source) => { navigations.pushSonglistDetailScreen(componentId, { id, source, author: '', name: '' }) }} />
  </>
})

const styles = StyleSheet.create({
  filters: { paddingBottom: space.small },
  row: { flexDirection: 'row', alignItems: 'center', paddingRight: space.gutter },
  // The icon ends on the page margin although its touch area reaches further.
  categories: { paddingRight: space.gutter - (size.touch - size.icon) / 2 },
  grow: { flex: 1, minWidth: 0 },
})
