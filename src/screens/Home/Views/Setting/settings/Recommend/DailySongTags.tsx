import { memo, useEffect, useState } from 'react'
import { FlatList, StyleSheet, View } from 'react-native'
import Text from '@/components/ui/Text'
import { SectionHeader, SettingRow, font, size, space } from '@/components/ui'
import { OrderRow } from './SectionOrder'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { getDailySongCategories } from '@/core/netease'
import { resolveDailySongCategoryTagKeys } from '@/core/netease/helpers'
import { getDailySongCategoryTagKey } from '@/shared/platform-api/netease/dailyCategory'

type TagRow =
  | { kind: 'reset' | 'clear' | 'heading', id: string, title: string }
  | { kind: 'order', id: string, title: string, index: number }
  | { kind: 'tag', id: string, title: string, tagKey: string }

export default memo(() => {
  const t = useI18n()
  const theme = useTheme()
  const selectedKeys = useSettingValue('recommend.dailySongCategoryTagKeys')
  const [categories, setCategories] = useState<LX.Netease.DailySongCategory[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const selected = resolveDailySongCategoryTagKeys(categories, selectedKeys) as string[]
  const defaultSelected = resolveDailySongCategoryTagKeys(categories, null) as string[]
  const tagMap = new Map<string, LX.Netease.DailySongTag>()

  for (const category of categories) {
    for (const tag of category.tags) {
      tagMap.set(getDailySongCategoryTagKey(tag.categoryId, tag.tagId), tag)
    }
  }

  useEffect(() => {
    let mounted = true
    setIsLoading(true)
    setLoadFailed(false)
    void getDailySongCategories()
      .then((list) => {
        if (!mounted) return
        setCategories(list)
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
  }, [])

  const toggle = (key: string) => {
    const base = selectedKeys == null ? defaultSelected : selected
    const next = base.includes(key)
      ? base.filter(item => item != key)
      : [...base, key]
    updateSetting({ 'recommend.dailySongCategoryTagKeys': next })
  }
  const move = (index: number, direction: number) => {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= selected.length) return
    const next = [...selected]
    const target = next[targetIndex]
    next[targetIndex] = next[index]
    next[index] = target
    updateSetting({ 'recommend.dailySongCategoryTagKeys': next })
  }

  if (isLoading || loadFailed || !categories.length) {
    const message = isLoading ? 'recommend_daily_tag_loading' : loadFailed ? 'recommend_daily_tag_failed' : 'recommend_daily_tag_empty'
    return <Text size={font.secondary} color={theme['c-text-sub']} style={styles.message}>{t(message)}</Text>
  }
  const rows: TagRow[] = [
    { kind: 'reset', id: 'reset', title: t('recommend_reset') },
    { kind: 'clear', id: 'clear', title: t('recommend_clear') },
  ]
  if (selected.length) rows.push({ kind: 'heading', id: 'selected', title: t('recommend_selected_tags') })
  selected.forEach((key, index) => {
    const tag = tagMap.get(key)
    if (tag) rows.push({ kind: 'order', id: 'order:' + key, title: tag.tagName, index })
  })
  for (const category of categories) {
    rows.push({ kind: 'heading', id: 'category:' + category.categoryId, title: category.categoryName })
    for (const tag of category.tags) {
      const key = getDailySongCategoryTagKey(tag.categoryId, tag.tagId)
      rows.push({ kind: 'tag', id: 'tag:' + key, title: tag.tagName, tagKey: key })
    }
  }

  const renderRow = (item: TagRow) => {
    switch (item.kind) {
      case 'heading':
        return <SectionHeader title={item.title} />
      case 'order':
        return <OrderRow title={item.title} index={item.index} count={selected.length} onMove={direction => { move(item.index, direction) }} />
      case 'tag':
        return <SettingRow title={item.title} control={{ type: 'switch', value: selected.includes(item.tagKey), onChange: () => { toggle(item.tagKey) } }} />
      case 'clear':
      case 'reset':
        return <SettingRow title={item.title} disabled={item.kind == 'clear' && !selected.length} control={{
          type: 'link',
          onPress() {
            updateSetting({ 'recommend.dailySongCategoryTagKeys': item.kind == 'reset' ? null : [] })
          },
        }} />
    }
  }
  return <FlatList data={rows} keyExtractor={item => item.id}
    getItemLayout={(_, index) => ({ index, length: size.row, offset: index * size.row })}
    renderItem={({ item }) => <View style={styles.row}>{renderRow(item)}</View>} />
})

const styles = StyleSheet.create({
  row: { height: size.row, justifyContent: 'center' },
  message: { padding: space.gutter },
})
