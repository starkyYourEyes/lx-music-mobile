import { memo, useMemo, useState } from 'react'
import { FlatList, StyleSheet, View } from 'react-native'
import { EmptyState, SettingRow, font, radius, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { useListeningTimeStats } from '@/store/listeningTime/hook'
import { getLocalDateKey } from '@/core/netease/helpers'

const formatDuration = (seconds: number) => {
  const minutes = Math.floor(seconds / 60)
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}

export default memo(() => {
  const t = useI18n()
  const theme = useTheme()
  const stats = useListeningTimeStats()
  const [rankByCount, setRankByCount] = useState(true)
  const [headerHeight, setHeaderHeight] = useState(0)
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date()
    date.setDate(date.getDate() + index - 6)
    const key = getLocalDateKey(date)
    return { key, seconds: stats.daily[key] ?? 0 }
  })
  const week = days.reduce((total, day) => total + day.seconds, 0)
  const maxDay = Math.max(1, ...days.map(day => day.seconds))
  const topSongs = useMemo(() => Object.values(stats.songs)
    .filter(song => !rankByCount || song.playCount > 0)
    .sort((a, b) => rankByCount ? b.playCount - a.playCount || b.seconds - a.seconds : b.seconds - a.seconds)
    .slice(0, 100), [stats, rankByCount])
  const metrics = [
    { title: t('listening_time_total'), value: formatDuration(stats.totalSeconds) },
    { title: t('listening_time_today'), value: formatDuration(days[6].seconds) },
    { title: t('listening_time_week'), value: formatDuration(week) },
    { title: t('listening_time_song_count'), value: String(Object.keys(stats.songs).length) },
  ]

  return <FlatList style={styles.list} data={topSongs} keyExtractor={song => song.source + ':' + song.id}
    getItemLayout={(_, index) => ({ index, length: size.row, offset: headerHeight + size.row * index })}
    ListHeaderComponent={<View onLayout={({ nativeEvent }) => { setHeaderHeight(nativeEvent.layout.height) }}>
      <View style={styles.metrics}>
        {metrics.map(metric => <View key={metric.title} style={[styles.metric, { backgroundColor: theme['c-surface-1'] }]}>
          <Text size={font.secondary} color={theme['c-text-sub']}>{metric.title}</Text>
          <Text size={font.sectionTitle} style={styles.bold} color={theme['c-text']}>{metric.value}</Text>
        </View>)}
      </View>
      <View style={styles.chart}>
        {days.map(day => <View key={day.key} style={styles.day}>
          <Text size={font.caption} color={theme['c-text-sub']} style={styles.dayLabel}>{day.key.slice(5)}</Text>
          <View style={[styles.track, { backgroundColor: theme['c-surface-2'] }]}>
            <View style={[styles.fill, { width: `${day.seconds / maxDay * 100}%`, backgroundColor: theme['c-accent'] }]} />
          </View>
          <Text size={font.caption} color={theme['c-text-sub']} style={styles.dayValue}>{formatDuration(day.seconds)}</Text>
        </View>)}
      </View>
      <SettingRow title={t('listening_time_ranking')} description={t('listening_time_record', { count: stats.totalPlayCount, date: new Date(stats.countStartedAt).toLocaleDateString() })}
        control={{
          type: 'segmented',
          value: rankByCount ? 'count' : 'duration',
          onChange: id => { setRankByCount(id == 'count') },
          options: [{ id: 'count', label: t('listening_time_count') }, { id: 'duration', label: t('list_sort_modal_by_time') }],
        }} />
    </View>}
    ListEmptyComponent={<EmptyState icon="music_time" title={t('listening_time_empty')} />}
    renderItem={({ item, index }) => <View style={[styles.song, { borderBottomColor: theme['c-divider'] }]}>
      <Text size={font.secondary} color={theme['c-text-sub']} style={styles.rank}>{index + 1}</Text>
      <View style={styles.songTitle}>
        <Text size={font.title} color={theme['c-text']} numberOfLines={1}>{item.name}</Text>
        {!!item.singer && <Text size={font.secondary} color={theme['c-text-sub']} numberOfLines={1}>{item.singer}</Text>}
      </View>
      <Text size={font.secondary} color={theme['c-text-sub']}>{rankByCount ? item.playCount : formatDuration(item.seconds)}</Text>
    </View>} />
})

const styles = StyleSheet.create({
  list: { flex: 1 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: space.small, padding: space.gutter },
  metric: { flexBasis: '46%', flexGrow: 1, borderRadius: radius.card, padding: space.medium, gap: space.tiny },
  bold: { fontWeight: font.bold },
  chart: { paddingHorizontal: space.gutter, paddingBottom: space.medium },
  day: { minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: space.small },
  dayLabel: { minWidth: size.touch },
  track: { flex: 1, height: space.small, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%' },
  dayValue: { minWidth: size.play, textAlign: 'right' },
  song: { height: size.row, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.gutter, gap: space.medium, borderBottomWidth: StyleSheet.hairlineWidth },
  rank: { width: 28 },
  songTitle: { flex: 1 },
})
