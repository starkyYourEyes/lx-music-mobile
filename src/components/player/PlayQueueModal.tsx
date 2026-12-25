import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FlatList, StyleSheet, TouchableOpacity, View } from 'react-native'
import { EmptyState, IconButton, PlayingMark, Sheet, font, radius, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { useVisibleRows } from '@/components/ui/useVisibleRows'
import TrackArtwork from '@/components/TrackArtwork'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useParty } from '@/store/party/hook'
import { useIsPlay, usePlayInfo } from '@/store/player/hook'
import { toast } from '@/utils/tools'
import { clearTempPlayeList } from '@/core/player/tempPlayList'
import { partyPlayer } from '@/core/player/party'
import { getPlaybackQueue, playPlaybackQueueItem, removePlaybackQueueItem } from '@/core/player/queueActions'
import { getTargetMusicInfo, type QueueRow } from '@/core/player/queue'
import { event as dislikeEvent } from '@/store/dislikeList/event'
import { errorText } from '@/utils/errorText'
import { getMemberName } from '../party/PartySheet'
import { buildQueueView, queueItemLayout, queueRowHeight, type QueueViewItem } from './queueView'
import { usePlaybackListName } from './usePlaybackListName'

const coverSize = 42

const QueueSong = memo(({ row, showCover, playing, onPlay }: { row: QueueRow, showCover: boolean, playing: boolean, onPlay: (row: QueueRow) => void }) => {
  const theme = useTheme()
  const t = useI18n()
  const music = getTargetMusicInfo(row.entry.musicInfo)
  const current = row.kind == 'current'
  return <View style={styles.row}>
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={[music.name, music.singer].join(' · ')}
      style={styles.song} onPress={() => { onPlay(row) }}>
      <View style={styles.cover}>
        {showCover && <TrackArtwork musicInfo={music} size={coverSize} borderRadius={radius.cover} />}
        {current && <PlayingMark playing={playing} />}
      </View>
      <View style={styles.info}>
        <Text numberOfLines={1} size={15} color={theme[current ? 'c-accent' : 'c-text']} style={current && styles.current}>{music.name}</Text>
        <Text numberOfLines={1} size={font.caption} color={theme['c-text-sub']}>{music.singer}</Text>
      </View>
    </TouchableOpacity>
    {row.kind == 'later' && <IconButton quiet icon="close" accessibilityLabel={t('list_remove') + ' · ' + music.name}
      onPress={() => { removePlaybackQueueItem(row) }} />}
  </View>
})

function Tab({ label, selected, onPress }: { label: string, selected: boolean, onPress: () => void }) {
  const theme = useTheme()
  return <TouchableOpacity accessibilityRole="tab" accessibilityState={{ selected }} style={styles.tab} onPress={onPress}>
    <Text size={font.sectionTitle} color={theme[selected ? 'c-text' : 'c-text-sub']} style={selected ? styles.bold : null}>{label}</Text>
  </TouchableOpacity>
}

export default memo(({ visible, onClose }: { visible: boolean, onClose: () => void }) => {
  const t = useI18n()
  const theme = useTheme()
  const mode = useSettingValue('player.togglePlayMethod')
  const { playerListId } = usePlayInfo()
  const { room } = useParty()
  const [sections, setSections] = useState(getPlaybackQueue)
  const next = sections.find(section => section.kind == 'pending')?.data[0]
  const listName = usePlaybackListName(next?.entry.listId ?? playerListId)
  const listOwner = next?.kind == 'party' && room?.members.find(({ clientId }) => clientId == room.playback.leaderClientId)
  const origin = listOwner ? getMemberName(listOwner) : listName ?? t('list_name_temp')
  // 下一首是别人列表里的，但是那个人已经离开房间了
  const isOriginUnknown = next?.kind == 'party' && !listOwner
  const { visibleKeys, viewabilityConfig, onViewableItemsChanged } = useVisibleRows()
  const [played, setPlayed] = useState(false)
  const items = useMemo(() => buildQueueView(sections, played), [sections, played])
  const listRef = useRef<FlatList<QueueViewItem>>(null)
  const acting = useRef(false)
  const playing = useIsPlay()
  const headers = useMemo(() => items.flatMap((item, index) => item.kind == 'header' ? [index] : []), [items])

  useEffect(() => {
    if (!visible) return
    const update = () => { setSections(getPlaybackQueue()) }
    update()
    const events = ['playMusicInfoChanged', 'playInfoChanged', 'playPlayedListChanged', 'playTempPlayListChanged', 'playQueueUpdated', 'partyUpdated', 'configUpdated'] as const
    for (const event of events) global.state_event.on(event, update)
    global.app_event.on('myListMusicUpdate', update)
    dislikeEvent.on('dislike_changed', update)
    return () => {
      for (const event of events) global.state_event.off(event, update)
      global.app_event.off('myListMusicUpdate', update)
      dislikeEvent.off('dislike_changed', update)
    }
  }, [visible])

  const select = useCallback(async(item: QueueRow) => {
    if (acting.current) return
    acting.current = true
    try { await playPlaybackQueueItem(item) } catch (err: any) { toast(errorText(err)) } finally { acting.current = false }
  }, [])
  const hasCurrent = sections.some(section => section.kind == 'current' && section.data.length)
  const titles = {
    current: t('queue_now_playing'),
    party: t('queue_shared'),
    later: t('phase1_queue_later'),
    pending: isOriginUnknown ? t('phase1_queue_pending') : t('queue_next_from', { name: origin }),
  }

  // In random mode only the next song is decided, so there is no number to show.
  const random = mode == 'random' && partyPlayer.getUpcoming()?.isListOwner != false && !sections.some(section => section.kind == 'party')
  const remaining = random ? 0 : sections.reduce((count, section) => ['party', 'later', 'pending'].includes(section.kind) ? count + section.data.length : count, 0)
  const note = played ? '' : random ? t('phase1_queue_random') : remaining ? t('queue_remaining', { num: remaining }) : ''

  if (!visible) return null
  return <Sheet height={0.72} onClose={onClose} header={<View style={styles.header}>
    <View accessibilityRole="tablist" style={styles.tabs}>
      <Tab label={t('queue_title')} selected={!played} onPress={() => { setPlayed(false) }} />
      <Tab label={t('queue_played')} selected={played} onPress={() => { setPlayed(true) }} />
    </View>
    <IconButton icon="locate" disabled={!hasCurrent} accessibilityLabel={t('phase1_queue_locate')} onPress={() => {
      if (played) setPlayed(false)
      else listRef.current?.scrollToOffset({ offset: 0, animated: true })
    }} />
  </View>}>
    {note ? <Text size={font.caption} numberOfLines={1} color={theme['c-text-sub']} style={styles.note}>{note}</Text> : null}
    <FlatList key={played ? 'history' : 'queue'} ref={listRef} data={items} keyExtractor={item => item.key} style={styles.list}
      getItemLayout={(_, index) => queueItemLayout(headers, index)}
      extraData={visibleKeys} onViewableItemsChanged={onViewableItemsChanged} viewabilityConfig={viewabilityConfig}
      initialNumToRender={12} maxToRenderPerBatch={12} windowSize={7}
      ListEmptyComponent={<EmptyState icon="queue" title={t(played ? 'queue_history_empty' : 'queue_empty')} />}
      renderItem={({ item }) => item.kind == 'header'
        ? <View style={styles.section}>
            <Text accessibilityRole="header" size={font.secondary} numberOfLines={1} color={theme['c-text-sub']} style={styles.heading}>{titles[item.section]}</Text>
            {item.section == 'later' && item.count > 0 && <TouchableOpacity accessibilityRole="button" style={styles.clear} onPress={clearTempPlayeList}>
              <Text size={font.secondary} color={theme['c-text-sub']}>{t('phase1_queue_clear')}</Text>
            </TouchableOpacity>}
          </View>
        : <QueueSong row={item} showCover={visibleKeys.has(item.key)} playing={item.kind == 'current' && playing} onPlay={select} />}
    />
  </Sheet>
})

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: space.gutter, paddingRight: space.small },
  tabs: { flex: 1, flexDirection: 'row', gap: space.gutter },
  tab: { minHeight: size.touch, justifyContent: 'center' },
  bold: { fontWeight: font.bold },
  note: { paddingHorizontal: space.gutter, paddingBottom: space.tiny },
  list: { flex: 1 },
  section: { height: queueRowHeight.header, flexDirection: 'row', alignItems: 'center', paddingLeft: space.gutter },
  heading: { flex: 1, minWidth: 0, fontWeight: font.medium },
  clear: { height: '100%', justifyContent: 'center', paddingHorizontal: space.gutter },
  row: { height: queueRowHeight.song, flexDirection: 'row', alignItems: 'center', paddingLeft: space.gutter, paddingRight: space.small },
  cover: { width: coverSize, height: coverSize },
  song: { flex: 1, height: '100%', flexDirection: 'row', alignItems: 'center' },
  info: { flex: 1, minWidth: 0, marginHorizontal: space.medium },
  current: { fontWeight: font.medium },
})
