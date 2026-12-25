import { memo, useMemo, useState } from 'react'
import { FlatList, StyleSheet, TouchableOpacity, View } from 'react-native'
import { EmptyState, SettingRow, font, radius, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { useListeningOverview } from '@/store/listeningTime/hook'
import { getLocalDateKey } from '@/core/netease/helpers'
import { durationText } from '@/utils/durationText'

interface Day { key: string, seconds: number }
interface Device { name: string, seconds: number }

const plotHeight = 96

/** One bar per day. The chosen day, at first today, is written out above. */
export function WeekChart({ days }: { days: Day[] }) {
  const t = useI18n()
  const theme = useTheme()
  const [chosen, setChosen] = useState<string | null>(null)
  const today = days[days.length - 1]
  const current = days.find(day => day.key == chosen) ?? today
  const highest = Math.max(1, ...days.map(day => day.seconds))
  const label = (day: Day) => day.key == today.key ? t('listening_time_today') : day.key.slice(5).replace('-', '/')
  return <View style={[styles.card, { backgroundColor: theme['c-surface-1'] }]}>
    <View style={styles.chartHeader}>
      <View style={styles.grow}>
        <Text size={font.secondary} color={theme['c-text-sub']}>{t('listening_time_week')}</Text>
        <Text size={font.sectionTitle} style={styles.bold}>{durationText(t, days.reduce((total, day) => total + day.seconds, 0))}</Text>
      </View>
      <Text size={font.secondary} color={theme['c-text-sub']}>{label(current) + ' · ' + durationText(t, current.seconds)}</Text>
    </View>
    <View style={styles.days}>
      {days.map(day => {
        const selected = day.key == current.key
        return <TouchableOpacity key={day.key} style={styles.day} accessibilityRole="button" accessibilityState={{ selected }}
          accessibilityLabel={label(day) + ' · ' + durationText(t, day.seconds)} onPress={() => { setChosen(day.key) }}>
          <View style={[styles.plot, { borderBottomColor: theme['c-divider'] }]}>
            <View style={[styles.bar, { height: Math.round(plotHeight * day.seconds / highest), backgroundColor: theme[selected ? 'c-accent' : 'c-text-sub'] }, !selected && styles.quiet]} />
          </View>
          <Text numberOfLines={1} size={font.caption} color={theme[selected ? 'c-text' : 'c-text-sub']}>{label(day)}</Text>
        </TouchableOpacity>
      })}
    </View>
  </View>
}

/** 每台设备听了多久，长条以听得最久的一台为准 */
function DeviceList({ devices }: { devices: Device[] }) {
  const t = useI18n()
  const theme = useTheme()
  return <View style={[styles.card, { backgroundColor: theme['c-surface-1'] }]}>
    <Text size={font.secondary} color={theme['c-text-sub']}>{t('listening_time_devices')}</Text>
    {devices.map((device, index) => <View key={index} style={styles.device}>
      <View style={styles.deviceText}>
        <Text style={styles.grow} size={font.title} color={theme['c-text']} numberOfLines={1}>{device.name || t('listening_time_unnamed_device')}</Text>
        <Text size={font.secondary} color={theme['c-text-sub']}>{durationText(t, device.seconds)}</Text>
      </View>
      <View style={[styles.track, { backgroundColor: theme['c-divider'] }]}>
        <View style={[styles.track, { width: `${device.seconds / devices[0].seconds * 100}%`, backgroundColor: theme['c-accent'] }]} />
      </View>
    </View>)}
    <Text size={font.caption} color={theme['c-text-sub']}>{t('listening_time_devices_tip')}</Text>
  </View>
}

export default memo(() => {
  const t = useI18n()
  const theme = useTheme()
  const stats = useListeningOverview()
  const [rankByCount, setRankByCount] = useState(true)
  const [headerHeight, setHeaderHeight] = useState(0)
  const topSongs = useMemo(() => Object.values(stats?.songs ?? {})
    .filter(song => !rankByCount || song.playCount > 0)
    .sort((a, b) => rankByCount ? b.playCount - a.playCount || b.seconds - a.seconds : b.seconds - a.seconds)
    .slice(0, 100), [stats, rankByCount])
  if (!stats) return null

  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date()
    date.setDate(date.getDate() + index - 6)
    const key = getLocalDateKey(date)
    return { key, seconds: stats.daily[key] ?? 0 }
  })
  // 只有这一台设备时不用列出来
  const others = stats.devices.filter(device => device.seconds > 0)
  const ownSeconds = others.reduce((rest, device) => rest - device.seconds, stats.totalSeconds)
  const devices = [{ name: t('listening_time_this_device'), seconds: ownSeconds }, ...others].sort((a, b) => b.seconds - a.seconds)
  const count = stats.totalPlayCount
  const metrics = [
    { title: t('listening_time_today'), value: durationText(t, days[6].seconds) },
    { title: t('listening_time_song_count'), value: String(Object.keys(stats.songs).length) },
  ]

  return <FlatList style={styles.list} contentContainerStyle={styles.page} data={topSongs} keyExtractor={song => song.source + ':' + song.id}
    getItemLayout={(_, index) => ({ index, length: size.row, offset: headerHeight + size.row * index })}
    ListHeaderComponent={<View onLayout={({ nativeEvent }) => { setHeaderHeight(nativeEvent.layout.height) }}>
      <View style={[styles.card, { backgroundColor: theme['c-surface-1'] }]}>
        <Text size={font.secondary} color={theme['c-text-sub']}>{t('listening_time_total')}</Text>
        <Text size={font.largeTitle} style={styles.bold}>{durationText(t, stats.totalSeconds)}</Text>
        <View style={styles.metrics}>
          {metrics.map(metric => <View key={metric.title} style={styles.grow}>
            <Text size={font.caption} color={theme['c-text-sub']}>{metric.title}</Text>
            <Text size={font.title} style={styles.medium}>{metric.value}</Text>
          </View>)}
        </View>
      </View>
      <WeekChart days={days} />
      {others.length > 0 && <DeviceList devices={devices} />}
      <SettingRow title={t('listening_time_ranking')}
        description={others.length ? t('listening_time_record_all', { count }) : t('listening_time_record', { count, date: new Date(stats.countStartedAt).toLocaleDateString() })}
        control={{
          type: 'segmented',
          value: rankByCount ? 'count' : 'duration',
          onChange: id => { setRankByCount(id == 'count') },
          options: [{ id: 'count', label: t('listening_time_count') }, { id: 'duration', label: t('list_sort_modal_by_time') }],
        }} />
    </View>}
    ListEmptyComponent={<EmptyState icon="music_time" title={t('listening_time_empty')} />}
    renderItem={({ item, index }) => <View style={styles.song}>
      <Text size={font.title} color={theme[index < 3 ? 'c-accent' : 'c-text-sub']} style={[styles.rank, styles.medium]}>{index + 1}</Text>
      <View style={styles.grow}>
        <Text size={font.title} color={theme['c-text']} numberOfLines={1}>{item.name}</Text>
        {!!item.singer && <Text size={font.secondary} color={theme['c-text-sub']} numberOfLines={1}>{item.singer}</Text>}
      </View>
      <Text size={font.secondary} color={theme['c-text-sub']}>{rankByCount ? t('listening_time_plays', { count: item.playCount }) : durationText(t, item.seconds)}</Text>
    </View>} />
})

const styles = StyleSheet.create({
  list: { flex: 1 },
  page: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingTop: space.small, paddingBottom: space.large },
  card: { marginHorizontal: space.gutter, marginBottom: space.medium, borderRadius: radius.card, padding: space.gutter },
  metrics: { flexDirection: 'row', gap: space.medium, paddingTop: space.medium },
  grow: { flex: 1 },
  bold: { fontWeight: font.bold },
  medium: { fontWeight: font.medium },
  chartHeader: { flexDirection: 'row', alignItems: 'flex-end', gap: space.medium, paddingBottom: space.medium },
  days: { flexDirection: 'row' },
  day: { flex: 1, alignItems: 'center', gap: space.tiny },
  plot: { alignSelf: 'stretch', height: plotHeight, alignItems: 'center', justifyContent: 'flex-end', borderBottomWidth: StyleSheet.hairlineWidth },
  bar: { width: 20, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  quiet: { opacity: 0.6 },
  device: { paddingVertical: space.small, gap: space.small },
  deviceText: { flexDirection: 'row', alignItems: 'center', gap: space.medium },
  track: { height: 4, borderRadius: 2 },
  song: { height: size.row, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.gutter, gap: space.medium },
  rank: { width: 28, textAlign: 'center' },
})
