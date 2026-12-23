import { forwardRef, memo, useCallback, useEffect, useImperativeHandle, useState } from 'react'
import { FlatList, StyleSheet, TouchableOpacity, View } from 'react-native'
import { useSourceListI18n } from '@/components/SourceSelector'
import { Badge, ChipBar, Cover, EmptyState, IconButton, PillButton, Sheet, Skeleton, font, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { LIST_IDS } from '@/config/constant'
import { playNext } from '@/core/player/player'
import { addTempPlayList } from '@/core/player/tempPlayList'
import { useI18n } from '@/lang'
import playerState from '@/store/player/state'
import { useTheme } from '@/store/theme/hook'
import { toNewMusicInfo } from '@/utils'
import { searchMusic } from '@/utils/musicSdk'
import { handleShowMusicSourceDetail, handleToggleSource } from './listAction'

type Song = LX.Music.MusicInfoOnline
interface Result {
  status: 'loading' | 'error' | 'ready'
  sources: LX.OnlineSource[]
  songs: Partial<Record<LX.OnlineSource, Song[]>>
}
const loading: Result = { status: 'loading', sources: [], songs: {} }

const SongText = ({ song, badge }: { song: LX.Music.MusicInfo, badge?: boolean }) => {
  const theme = useTheme()
  return <View style={styles.grow}>
    <Text numberOfLines={1} size={font.title} color={theme['c-text']}>{song.name}</Text>
    <View style={styles.line}>
      {badge && <Badge label={song.source.toUpperCase()} />}
      <Text numberOfLines={1} size={font.secondary} color={theme['c-text-sub']} style={styles.grow}>
        {[song.singer, song.meta.albumName].filter(Boolean).join(' · ')}
      </Text>
      <Text size={font.caption} color={theme['c-text-sub']}>{song.interval}</Text>
    </View>
  </View>
}

const Candidate = memo(({ song, selected, onSelect, onPlay }: {
  song: Song
  selected: boolean
  onSelect: (song: Song) => void
  onPlay: (song: Song) => void
}) => {
  const t = useI18n()
  const theme = useTheme()
  return <View style={styles.row}>
    <TouchableOpacity style={styles.song} accessibilityRole="radio" accessibilityState={{ selected }}
      accessibilityLabel={[song.name, song.singer, song.meta.albumName, song.interval].filter(Boolean).join(' · ')} onPress={() => { onSelect(song) }}>
      <View style={[styles.radio, { borderColor: theme[selected ? 'c-accent' : 'c-text-sub'] }]}>
        {selected && <View style={[styles.dot, { backgroundColor: theme['c-accent'] }]} />}
      </View>
      <SongText song={song} />
    </TouchableOpacity>
    <IconButton quiet icon="play-outline" accessibilityLabel={t('play') + ' · ' + song.name} onPress={() => { onPlay(song) }} />
    <IconButton quiet icon="external" accessibilityLabel={t('music_source_detail') + ' · ' + song.name} onPress={() => { void handleShowMusicSourceDetail(song) }} />
  </View>
})

export interface SelectInfo {
  musicInfo: LX.Music.MusicInfo
  listId: string
}

function SourceSheet({ musicInfo, listId, onClose }: SelectInfo & { onClose: () => void }) {
  const t = useI18n()
  const theme = useTheme()
  const [{ status, sources, songs }, setResult] = useState(loading)
  const [attempt, setAttempt] = useState(0)
  const [source, setSource] = useState<LX.OnlineSource>()
  const [choice, setChoice] = useState<Song | null>(null)
  const tabs = useSourceListI18n(sources).map(({ action, label }) => ({ id: action, label }))

  useEffect(() => {
    let active = true
    setResult(loading)
    searchMusic({ name: musicInfo.name, singer: musicInfo.singer, source: '' }).then((found: Array<{ source: LX.OnlineSource, list: Song[] }>) => {
      if (!active) return
      const sources = found.map(item => item.source)
      setResult({
        status: 'ready',
        sources,
        songs: Object.fromEntries(found.map(item => [item.source, item.list.map(song => toNewMusicInfo(song) as Song)])),
      })
      setSource(sources[0])
    }).catch(() => { if (active) setResult({ ...loading, status: 'error' }) })
    return () => { active = false }
  }, [musicInfo, attempt])

  const play = useCallback((song: Song) => {
    setChoice(song)
    const isPlaying = !!playerState.playMusicInfo.musicInfo
    addTempPlayList([{ listId: LIST_IDS.PLAY_LATER, musicInfo: song, isTop: true }])
    if (isPlaying) void playNext()
  }, [])
  const confirm = async() => {
    if (choice && await handleToggleSource(listId, musicInfo, choice)) onClose()
  }

  return <Sheet height={0.85} title={t('toggle_source')} onClose={onClose}
    header={<View style={[styles.current, { borderBottomColor: theme['c-divider'] }]}>
      <Cover uri={musicInfo.meta.picUrl ?? undefined} size={size.cover} />
      <SongText badge song={musicInfo} />
    </View>}>
    {tabs.length > 0 && <View style={styles.tabs}>
      <ChipBar raised items={tabs} value={source ?? null} onChange={id => { if (id) setSource(id as LX.OnlineSource) }} />
    </View>}
    <FlatList data={source ? songs[source] : null} keyExtractor={item => item.id} style={styles.grow} extraData={choice}
      initialNumToRender={10} windowSize={7} getItemLayout={(_, index) => ({ length: size.row, offset: size.row * index, index })}
      ListEmptyComponent={status == 'loading' ? <><Skeleton variant="row" /><Skeleton variant="row" /><Skeleton variant="row" /></>
        : status == 'error' ? <EmptyState icon="warning" title={t('ui_load_failed')} action={{ label: t('ui_retry'), onPress: () => { setAttempt(attempt + 1) } }} />
          : <EmptyState icon="search-2" title={t('search_empty')} />}
      renderItem={({ item }) => <Candidate song={item} selected={choice?.id == item.id} onSelect={setChoice} onPlay={play} />} />
    <View style={styles.footer}>
      <PillButton primary label={t('music_toggle__confirm')} disabled={!choice || choice.id == musicInfo.id} onPress={() => { void confirm() }} />
    </View>
  </Sheet>
}

export interface MusicToggleModalType {
  show: (listInfo: SelectInfo) => void
}

/** Replaces a song in its list with the same song of another platform. */
export default forwardRef<MusicToggleModalType, {}>((props, ref) => {
  const [info, setInfo] = useState<SelectInfo | null>(null)
  useImperativeHandle(ref, () => ({ show: setInfo }), [])
  return info && <SourceSheet musicInfo={info.musicInfo} listId={info.listId} onClose={() => { setInfo(null) }} />
})

const styles = StyleSheet.create({
  grow: { flex: 1 },
  current: { height: size.row, flexDirection: 'row', alignItems: 'center', gap: space.medium, paddingHorizontal: space.gutter, paddingBottom: space.small, borderBottomWidth: StyleSheet.hairlineWidth },
  tabs: { paddingVertical: space.tiny },
  row: { height: size.row, flexDirection: 'row', alignItems: 'center', paddingRight: space.small },
  song: { flex: 1, height: '100%', flexDirection: 'row', alignItems: 'center', gap: space.medium, paddingLeft: space.gutter, paddingRight: space.small },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.tiny, marginTop: 2 },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  footer: { paddingHorizontal: space.gutter, paddingVertical: space.medium },
})
