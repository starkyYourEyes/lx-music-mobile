import { memo, useEffect, useState } from 'react'
import { FlatList, StyleSheet, View } from 'react-native'
import Text from '@/components/ui/Text'
import { ChipBar, EmptyState, PillButton, Sheet, Skeleton, font, size, space } from '@/components/ui'
import { OrderRow } from './SectionOrder'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { getDailySongCategories } from '@/core/netease'
import { resolveDailySongCategoryTagKeys } from '@/core/netease/helpers'
import { getDailySongCategoryTagKey } from '@/shared/platform-api/netease/dailyCategory'

const save = (keys: string[] | null) => { updateSetting({ 'recommend.dailySongCategoryTagKeys': keys }) }

/** Two views of one choice: which styles to show, and in which order. */
export default memo(({ onClose }: { onClose: () => void }) => {
  const t = useI18n()
  const theme = useTheme()
  const selectedKeys = useSettingValue('recommend.dailySongCategoryTagKeys')
  const [categories, setCategories] = useState<LX.Netease.DailySongCategory[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [view, setView] = useState<'choose' | 'order'>('choose')
  const groups = categories.map(category => ({
    id: String(category.categoryId),
    name: category.categoryName,
    tags: category.tags.map(tag => ({ id: getDailySongCategoryTagKey(tag.categoryId, tag.tagId), label: tag.tagName })),
  }))
  const names = new Map(groups.flatMap(group => group.tags.map(tag => [tag.id, tag.label] as const)))
  const selected = (resolveDailySongCategoryTagKeys(categories, selectedKeys) as string[]).filter(key => names.has(key))

  useEffect(() => {
    let mounted = true
    setIsLoading(true)
    setLoadFailed(false)
    void getDailySongCategories()
      .then((list) => {
        if (mounted) setCategories(list)
      })
      .catch((err) => {
        console.log(err)
        if (mounted) setLoadFailed(true)
      })
      .finally(() => {
        if (mounted) setIsLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [attempt])

  const toggle = (key: string) => {
    save(selected.includes(key) ? selected.filter(item => item != key) : [...selected, key])
  }
  const move = (index: number, direction: number) => {
    const target = index + direction
    if (target < 0 || target >= selected.length) return
    const next = [...selected]
    next[target] = selected[index]
    next[index] = selected[target]
    save(next)
  }

  return <Sheet height={0.85} onClose={onClose} title={t('setting_recommend_styles')}>
    {isLoading
      ? <Skeleton variant="row" />
      : !groups.length
          ? <EmptyState icon={loadFailed ? 'warning' : 'compass'} title={t(loadFailed ? 'recommend_daily_tag_failed' : 'recommend_daily_tag_empty')}
              action={loadFailed ? { label: t('ui_retry'), onPress: () => { setAttempt(attempt + 1) } } : undefined} />
          : <>
              <ChipBar raised value={view} onChange={id => { setView(id == 'order' || id == 'choose' ? id : view) }}
                items={[{ id: 'choose', label: t('recommend_tags_choose') }, { id: 'order', label: t('recommend_tags_order', { count: selected.length }) }]} />
              {view == 'choose'
                ? <FlatList key="choose" data={groups} keyExtractor={group => group.id} initialNumToRender={4} windowSize={5} style={styles.list} contentContainerStyle={styles.content}
                    renderItem={({ item }) => <View style={styles.group}>
                      <Text size={font.secondary} color={theme['c-text-sub']} style={styles.heading}>{item.name}</Text>
                      <ChipBar wrap raised items={item.tags} value={selected} onChange={key => { if (key) toggle(key) }} />
                    </View>} />
                : <FlatList key="order" data={selected} keyExtractor={key => key} style={styles.list} contentContainerStyle={styles.content}
                    getItemLayout={(_, index) => ({ index, length: size.action, offset: size.action * index })}
                    ListEmptyComponent={<EmptyState icon="compass" title={t('recommend_tags_none')} />}
                    renderItem={({ item, index }) => <OrderRow title={names.get(item) ?? item} index={index} count={selected.length}
                      onMove={direction => { move(index, direction) }} onRemove={() => { toggle(item) }} />} />}
              <View style={styles.footer}>
                <PillButton label={t('recommend_reset')} onPress={() => { save(null) }} />
                <PillButton label={t('recommend_clear')} disabled={!selected.length} onPress={() => { save([]) }} />
              </View>
            </>}
  </Sheet>
})

const styles = StyleSheet.create({
  list: { flex: 1 },
  content: { paddingBottom: space.medium },
  group: { paddingHorizontal: space.gutter, paddingTop: space.small },
  heading: { paddingVertical: space.tiny, fontWeight: font.medium },
  footer: { flexDirection: 'row', gap: space.small, paddingHorizontal: space.gutter, paddingVertical: space.medium },
})
