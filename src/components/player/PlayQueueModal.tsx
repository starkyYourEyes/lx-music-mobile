import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FlatList, Modal, PanResponder, StyleSheet, TouchableOpacity, View } from 'react-native'
import { IconButton, font, radius, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { useVisibleRows } from '@/components/ui/useVisibleRows'
import TrackArtwork from '@/components/TrackArtwork'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import { usePartyRoom } from '@/store/party/hook'
import { usePlayInfo } from '@/store/player/hook'
import { toast } from '@/utils/tools'
import { clearTempPlayeList } from '@/core/player/tempPlayList'
import { getPlaybackQueue, playPlaybackQueueItem, removePlaybackQueueItem } from '@/core/player/queueActions'
import { getTargetMusicInfo, type QueueRow } from '@/core/player/queue'
import { event as dislikeEvent } from '@/store/dislikeList/event'
import { buildQueueView, type QueueViewItem } from './queueView'
import { usePlaybackListName } from './usePlaybackListName'

const QueueSong = memo(({ row, showCover, onPlay }: { row: QueueRow, showCover: boolean, onPlay: (row: QueueRow) => void }) => {
  const theme = useTheme()
  const t = useI18n()
  const music = getTargetMusicInfo(row.entry.musicInfo)
  return <View style={styles.row}>
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={[music.name, music.singer].join(' · ')}
      style={styles.song} onPress={() => { onPlay(row) }}>
      {showCover ? <TrackArtwork musicInfo={music} size={size.cover} borderRadius={radius.cover} /> : <View style={styles.cover} />}
      <View style={styles.info}>
        <Text numberOfLines={1} size={font.title} color={theme[row.kind == 'current' ? 'c-accent' : 'c-text']}>{music.name}</Text>
        <Text numberOfLines={1} size={font.secondary} color={theme['c-text-sub']}>{music.singer}</Text>
      </View>
    </TouchableOpacity>
    {row.kind == 'later' && <IconButton icon="close" accessibilityLabel={t('list_remove') + ' · ' + music.name}
      onPress={() => { removePlaybackQueueItem(row) }} />}
  </View>
})

export default memo(({ visible, onClose }: { visible: boolean, onClose: () => void }) => {
  const t = useI18n()
  const theme = useTheme()
  const mode = useSettingValue('player.togglePlayMethod')
  const { playerListId } = usePlayInfo()
  const room = usePartyRoom()
  const [sections, setSections] = useState(getPlaybackQueue)
  const next = sections.find(section => section.kind == 'pending')?.data[0]
  const listName = usePlaybackListName(next?.entry.listId ?? playerListId)
  const origin = room?.playback.queue.length ? room.name || t('queue_shared') : listName ?? t('list_name_temp')
  const { visibleKeys, viewabilityConfig, onViewableItemsChanged } = useVisibleRows()
  const [played, setPlayed] = useState(false)
  const items = useMemo(() => buildQueueView(sections, played), [sections, played])
  const listRef = useRef<FlatList<QueueViewItem>>(null)
  const acting = useRef(false)
  const handle = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, { dx, dy }) => dy > space.small && dy > Math.abs(dx),
    onPanResponderRelease: (_, { dy }) => { if (dy > size.touch) onClose() },
  }), [onClose])

  useEffect(() => {
    if (!visible) return
    const update = () => { setSections(getPlaybackQueue()) }
    update()
    const events = ['playMusicInfoChanged', 'playInfoChanged', 'playPlayedListChanged', 'playTempPlayListChanged', 'playQueueUpdated', 'partyRoomUpdated', 'configUpdated'] as const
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
    try { await playPlaybackQueueItem(item) } catch (err: any) { toast(String(err.message ?? err)) } finally { acting.current = false }
  }, [])
  const hasCurrent = sections.some(section => section.kind == 'current' && section.data.length)
  const titles = { current: t('queue_now_playing'), later: t('phase1_queue_later'), pending: t('queue_next_from', { name: origin }) }

  return <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
    <View style={[styles.page, { backgroundColor: theme['c-bg'] }]}>
      <View style={styles.handleArea} {...handle.panHandlers}>
        <View style={[styles.handle, { backgroundColor: theme['c-text-sub'] }]} />
      </View>
      <View style={styles.header}>
        <IconButton icon="close" accessibilityLabel={t('close')} onPress={onClose} />
        <Text accessibilityRole="header" size={font.pageTitle} numberOfLines={1} style={styles.heading}>{t(played ? 'queue_played' : 'queue_title')}</Text>
        <TouchableOpacity accessibilityRole="button" style={[styles.button, { backgroundColor: theme['c-surface-2'] }]}
          onPress={() => { setPlayed(!played) }}>
          <Text size={font.secondary}>{t(played ? 'queue_title' : 'queue_played')}</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.tools}>
        <Text size={font.caption} numberOfLines={2} style={styles.info} color={theme['c-text-sub']}>
          {!played && mode == 'random' && !room?.playback.queue.length ? t('phase1_queue_random') : ''}
        </Text>
        <TouchableOpacity accessibilityRole="button" disabled={!hasCurrent} accessibilityState={{ disabled: !hasCurrent }} style={styles.button}
          onPress={() => {
            if (played) setPlayed(false)
            else listRef.current?.scrollToOffset({ offset: 0, animated: true })
          }}>
          <Text size={font.secondary} color={theme[hasCurrent ? 'c-accent' : 'c-text-sub']}>{t('phase1_queue_locate')}</Text>
        </TouchableOpacity>
      </View>
      <FlatList key={played ? 'history' : 'queue'} ref={listRef} data={items} keyExtractor={item => item.key}
        getItemLayout={(_, index) => ({ length: size.row, offset: size.row * index, index })}
        extraData={visibleKeys} onViewableItemsChanged={onViewableItemsChanged} viewabilityConfig={viewabilityConfig}
        initialNumToRender={12} maxToRenderPerBatch={12} windowSize={7}
        ListEmptyComponent={<Text size={font.secondary} color={theme['c-text-sub']} style={styles.empty}>{t(played ? 'queue_history_empty' : 'queue_empty')}</Text>}
        renderItem={({ item }) => item.kind == 'header'
          ? <View style={[styles.row, { backgroundColor: theme['c-surface-1'] }]}>
              <Text accessibilityRole="header" size={font.sectionTitle} numberOfLines={1} style={styles.heading}>{titles[item.section]}</Text>
              {item.section == 'later' && item.count > 0 && <TouchableOpacity accessibilityRole="button" style={styles.button} onPress={clearTempPlayeList}>
                <Text size={font.secondary}>{t('phase1_queue_clear')}</Text>
              </TouchableOpacity>}
            </View>
          : <QueueSong row={item} showCover={visibleKeys.has(item.key)} onPlay={select} />}
      />
    </View>
  </Modal>
})

const styles = StyleSheet.create({
  page: { flex: 1 },
  handleArea: { height: space.large, justifyContent: 'center', alignItems: 'center' },
  handle: { height: space.tiny, width: size.touch, borderRadius: radius.pill },
  header: { minHeight: size.header, flexDirection: 'row', alignItems: 'center', gap: space.small, paddingHorizontal: space.gutter },
  heading: { flex: 1, minWidth: 0, fontWeight: font.bold },
  tools: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.gutter },
  row: { height: size.row, flexDirection: 'row', alignItems: 'center', paddingLeft: space.gutter, paddingRight: space.small },
  cover: { width: size.cover, height: size.cover },
  song: { flex: 1, height: '100%', flexDirection: 'row', alignItems: 'center' },
  info: { flex: 1, minWidth: 0, marginHorizontal: space.medium },
  button: { minWidth: size.touch, minHeight: size.touch, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.medium, borderRadius: radius.pill },
  empty: { padding: space.large, textAlign: 'center' },
})
