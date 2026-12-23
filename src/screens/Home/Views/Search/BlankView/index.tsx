import { useEffect, useMemo, useState } from 'react'
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native'
import { platformIcon } from '@/components/PlatformPicker'
import { BrowseTile, SectionHeader, space } from '@/components/ui'
import { browseTileHeight } from '@/components/ui/cardLayout'
import { getTags } from '@/core/songlist'
import { useI18n } from '@/lang'
import { navigations } from '@/navigation'
import { useFontSize } from '@/store/common/hook'
import commonState from '@/store/common/state'
import leaderboardState from '@/store/leaderboard/state'
import type { Source } from '@/store/search/music/state'
import { useSettingValue } from '@/store/setting/hook'
import songlistState, { type TagInfo } from '@/store/songlist/state'
import { getSongListSetting } from '@/utils/data'
import { buildBrowseTiles } from '../browseTiles'
import HistorySearch from './HistorySearch'
import HotSearch from './HotSearch'

export default function BlankView({ source, landscape, onSearch }: { source: Source, landscape: boolean, onSearch: (word: string) => void }) {
  const t = useI18n()
  const showHistory = useSettingValue('search.isShowHistorySearch')
  const showHot = useSettingValue('search.isShowHotSearch')
  const nameType = useSettingValue('common.sourceNameType')
  const [tagSource, setTagSource] = useState(songlistState.sources[0])
  const [categories, setCategories] = useState<TagInfo>()
  const [headerHeight, setHeaderHeight] = useState(0)
  const rowHeight = browseTileHeight(useFontSize() * useWindowDimensions().fontScale) + space.small
  const columns = landscape ? 4 : 2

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

  return <FlatList key={columns} data={tiles} numColumns={columns} keyboardShouldPersistTaps="handled" keyExtractor={item => item.id}
    contentContainerStyle={styles.content} columnWrapperStyle={styles.row}
    getItemLayout={(_, index) => ({ index, length: rowHeight, offset: headerHeight + index * rowHeight })}
    ListHeaderComponent={<View onLayout={event => { setHeaderHeight(event.nativeEvent.layout.height) }}>
      {showHistory && <HistorySearch onSearch={onSearch} />}
      {showHot && <HotSearch source={source} landscape={landscape} onSearch={onSearch} />}
      <SectionHeader title={t('ui_browse_all')} />
    </View>}
    renderItem={({ item }) => <View style={[styles.cell, { width: `${100 / columns}%`, height: rowHeight }]}>
      <BrowseTile title={item.title} color={item.color} icon={item.params.kind == 'leaderboard' && item.params.source ? platformIcon(item.params.source) : undefined}
        onPress={() => { navigations.pushBrowseScreen(commonState.componentIds.home!, item.params) }} />
    </View>} />
}

const styles = StyleSheet.create({
  content: { paddingTop: space.tiny, paddingBottom: space.gutter },
  row: { paddingHorizontal: space.medium },
  cell: { paddingHorizontal: space.tiny, paddingBottom: space.small },
})
