import { useEffect, useMemo, useState } from 'react'
import { FlatList, StyleSheet, View } from 'react-native'
import { BrowseTile, SectionHeader, size, space } from '@/components/ui'
import { getTags } from '@/core/songlist'
import { useI18n } from '@/lang'
import { navigations } from '@/navigation'
import commonState from '@/store/common/state'
import leaderboardState from '@/store/leaderboard/state'
import type { Source } from '@/store/search/music/state'
import { useSettingValue } from '@/store/setting/hook'
import songlistState, { type TagInfo } from '@/store/songlist/state'
import { getSongListSetting } from '@/utils/data'
import { buildBrowseTiles } from '../browseTiles'
import HistorySearch from './HistorySearch'
import HotSearch from './HotSearch'

export default function BlankView({ source, onSearch }: { source: Source, onSearch: (word: string) => void }) {
  const t = useI18n()
  const showHistory = useSettingValue('search.isShowHistorySearch')
  const showHot = useSettingValue('search.isShowHotSearch')
  const nameType = useSettingValue('common.sourceNameType')
  const [tagSource, setTagSource] = useState(songlistState.sources[0])
  const [categories, setCategories] = useState<TagInfo>()
  const [headerHeight, setHeaderHeight] = useState(0)

  useEffect(() => {
    let active = true
    void (async() => {
      const preferred = source == 'all' ? (await getSongListSetting()).source : source
      const platform = songlistState.sources.includes(preferred) ? preferred : songlistState.sources[0]
      if (!active || !platform) return
      setTagSource(platform)
      const info = await getTags(platform)
      if (active) setCategories(info)
    })().catch(() => {})
    return () => { active = false }
  }, [source])

  const tiles = useMemo(() => {
    const tagInfo = categories?.source == tagSource ? categories : undefined
    const tags = [...(tagInfo?.hotTag ?? []), ...(tagInfo?.tags.flatMap(group => group.list) ?? [])]
    return buildBrowseTiles({
      leaderboardSources: leaderboardState.sources,
      songlistTags: [
        { id: '', name: t('ui_browse_songlists'), source: tagSource },
        ...tags.map(tag => ({ source: tagSource, id: String(tag.id), name: tag.name })),
      ],
    }, source => t('ui_platform_charts', { platform: t(`source_${nameType}_${source}`) }))
  }, [categories, tagSource, nameType, t])

  return <FlatList data={tiles} numColumns={2} keyboardShouldPersistTaps="handled" keyExtractor={item => item.id}
    contentContainerStyle={styles.content} columnWrapperStyle={styles.row}
    getItemLayout={(_, index) => ({ index, length: size.tile + space.small, offset: headerHeight + index * (size.tile + space.small) })}
    ListHeaderComponent={<View onLayout={event => { setHeaderHeight(event.nativeEvent.layout.height) }}>
      {showHistory && <HistorySearch onSearch={onSearch} />}
      {showHot && <HotSearch source={source} onSearch={onSearch} />}
      <SectionHeader title={t('ui_browse_all')} />
    </View>}
    renderItem={({ item }) => <View style={styles.cell}>
      <BrowseTile title={item.title} color={item.color} onPress={() => {
        navigations.pushBrowseScreen(commonState.componentIds.home!, item.params)
      }} />
    </View>} />
}

const styles = StyleSheet.create({
  content: { paddingBottom: space.gutter },
  row: { paddingHorizontal: space.medium },
  cell: { width: '50%', height: size.tile + space.small, paddingHorizontal: space.tiny, paddingBottom: space.small },
})
