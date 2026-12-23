import { useState } from 'react'
import { FlatList, ScrollView, StyleSheet, View } from 'react-native'
import TrackArtwork from '@/components/TrackArtwork'
import { Icon } from '@/components/common/Icon'
import { ChipBar, EmptyState, IconButton, PillButton, PlayingMark, Sheet, TextField, font, radius, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import {
  appendPartyQueue,
  copyPartyRoomCode,
  createPartyRoom,
  getPartyErrorMessage,
  getPartyQueue,
  getPartySelfMember,
  joinPartyRoom,
  leavePartyRoom,
  removePartyQueueItems,
} from '@/core/party'
import { getTargetMusicInfo } from '@/core/player/queue'
import { useI18n } from '@/lang'
import { navigations } from '@/navigation'
import commonState from '@/store/common/state'
import { usePartyRoom } from '@/store/party/hook'
import playerState from '@/store/player/state'
import { useStatus } from '@/store/sync/hook'
import { useTheme } from '@/store/theme/hook'
import { syncStatusText } from '@/utils/syncText'
import { confirmDialog, toast } from '@/utils/tools'

const formatRoomCode = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12)

/** The queue item that plays: the room tells its place, older servers only the song itself. */
export const currentQueueIndex = ({ currentIndex, currentMusic, queue }: Pick<LX.Party.PlaybackState, 'currentIndex' | 'currentMusic' | 'queue'>) =>
  currentIndex >= 0 ? currentIndex : currentMusic ? queue.findIndex(({ musicInfo }) => musicInfo.id === currentMusic.id && musicInfo.source === currentMusic.source) : -1

/** One request at a time; its result or its error ends up in a toast. */
const useRequest = () => {
  const [busy, setBusy] = useState(false)
  const run = async(request: () => Promise<unknown>, done: string) => {
    if (busy) return false
    setBusy(true)
    try {
      await request()
      toast(done)
      return true
    } catch (error) {
      toast(getPartyErrorMessage(error))
      return false
    } finally { setBusy(false) }
  }
  return { busy, run }
}

function EnterRoom({ onClose }: { onClose: () => void }) {
  const t = useI18n()
  const theme = useTheme()
  const [mode, setMode] = useState<'create' | 'join'>('create')
  const [name, setName] = useState('')
  const [nickname, setNickname] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const { busy, run } = useRequest()
  const creating = mode == 'create'

  const enter = async() => {
    const roomCode = code.trim()
    if (!creating && !roomCode) { toast(t('party_code_required')); return }
    const input = { password: password.trim() || undefined, displayName: nickname.trim() || undefined }
    const entered = creating
      ? await run(async() => createPartyRoom({ ...input, name: name.trim() || undefined, roomCode: roomCode || undefined }), t('party_created'))
      : await run(async() => joinPartyRoom({ ...input, roomCode }), t('party_joined'))
    if (entered) onClose()
  }

  return <>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.form}>
      <Text size={font.secondary} color={theme['c-text-sub']}>{t(creating ? 'party_create_tip' : 'party_join_tip')}</Text>
      <ChipBar wrap raised value={mode} onChange={id => { if (id) setMode(id as typeof mode) }}
        items={[{ id: 'create', label: t('party_create') }, { id: 'join', label: t('party_join') }]} />
      {creating && <TextField label={t('party_name')} placeholder={t('party_name_tip')} value={name} onChangeText={setName} />}
      <TextField label={t('party_code')} placeholder={t(creating ? 'party_name_tip' : 'party_code_tip')} value={code} autoCapitalize="characters" autoCorrect={false}
        onChangeText={value => { setCode(formatRoomCode(value)) }} />
      <TextField label={t('party_password')} placeholder={t(creating ? 'party_password_new_tip' : 'party_password_tip')} value={password} secureTextEntry onChangeText={setPassword} />
      <TextField label={t('party_nickname')} placeholder={t('party_nickname_tip')} value={nickname} onChangeText={setNickname} />
    </ScrollView>
    <View style={styles.footer}>
      <PillButton primary disabled={busy} label={t(creating ? 'party_create' : 'party_join')} onPress={() => { void enter() }} />
    </View>
  </>
}

function Room({ room, connected, onClose }: { room: LX.Party.RoomSnapshot, connected: boolean, onClose: () => void }) {
  const t = useI18n()
  const theme = useTheme()
  const { busy, run } = useRequest()
  const queue = getPartyQueue(room)
  const current = currentQueueIndex(room.playback)
  const { currentMusic, playing } = room.playback
  const disabled = busy || !connected
  const online = room.members.filter(member => member.isOnline).length
  const facts = [
    t('party_online', { num: online, total: room.members.length }),
    t(room.settings.controlMode === 'all' ? 'party_control_all' : 'party_control_host'),
    getPartySelfMember(room)?.isHost && t('party_is_host'),
  ].filter(Boolean).join(' · ')

  const addCurrent = () => {
    const music = playerState.playMusicInfo.musicInfo
    if (!music) { toast(t('party_no_song')); return }
    void run(async() => appendPartyQueue([{ musicInfo: getTargetMusicInfo(music) }]), t('party_queue_added'))
  }
  const leave = async() => {
    if (!await confirmDialog({ title: t('party_leave'), message: t('party_leave_tip'), confirmButtonText: t('party_leave') })) return
    if (await run(leavePartyRoom, t('party_left'))) onClose()
  }
  const heading = (label: string) => <Text accessibilityRole="header" numberOfLines={1} size={font.secondary} color={theme['c-text-sub']} style={styles.heading}>{label}</Text>

  return <>
    <FlatList data={queue} keyExtractor={item => item.id} style={styles.list} contentContainerStyle={styles.room} windowSize={7}
      ListHeaderComponent={<>
        <View style={[styles.card, { backgroundColor: theme['c-surface-2'] }]}>
          <View style={styles.line}>
            <View style={styles.grow}>
              <Text size={font.caption} color={theme['c-text-sub']}>{t('party_code')}</Text>
              <Text size={font.largeTitle} numberOfLines={1} adjustsFontSizeToFit selectable style={styles.code}>{room.roomCode}</Text>
            </View>
            <PillButton icon="copy" label={t('party_copy')} onPress={copyPartyRoomCode} />
          </View>
          <Text size={font.secondary} color={theme['c-text-sub']}>{facts}</Text>
        </View>
        {!connected && <View style={[styles.line, styles.notice]}>
          <Icon name="warning" rawSize={size.icon} color={theme['c-danger']} />
          <Text size={font.secondary} style={styles.grow}>{t('party_disconnected')}</Text>
        </View>}
        {heading(t('party_playing'))}
        <View style={[styles.line, styles.song]}>
          <View>
            {currentMusic ? <TrackArtwork musicInfo={currentMusic} size={size.cover} borderRadius={radius.cover} />
              : <View style={[styles.blank, { backgroundColor: theme['c-surface-2'] }]}><Icon name="album" rawSize={size.icon} color={theme['c-text-sub']} /></View>}
            {currentMusic && <PlayingMark playing={playing} />}
          </View>
          <View style={styles.grow}>
            <Text numberOfLines={1} size={font.title}>{currentMusic?.name ?? t('party_waiting')}</Text>
            <Text numberOfLines={currentMusic ? 1 : 2} size={font.secondary} color={theme['c-text-sub']}>{currentMusic?.singer ?? t('party_waiting_tip')}</Text>
          </View>
        </View>
        <View style={styles.line}>
          <View style={styles.grow}>{heading(t('queue_shared') + (queue.length ? ` · ${queue.length}` : ''))}</View>
          <PillButton icon="plus" disabled={disabled} label={t('party_queue_add')} onPress={addCurrent} />
        </View>
      </>}
      ListEmptyComponent={<Text size={font.secondary} color={theme['c-text-sub']} style={styles.empty}>{t('party_queue_tip')}</Text>}
      renderItem={({ item, index }) => {
        const { name, singer } = item.musicInfo
        const { displayName, userName, deviceName } = item.requestedBy
        return <View style={[styles.line, styles.song]}>
          <View>
            <TrackArtwork musicInfo={item.musicInfo} size={size.cover} borderRadius={radius.cover} />
            {index == current && <PlayingMark playing={playing} />}
          </View>
          <View style={styles.grow}>
            <Text numberOfLines={1} size={font.title} color={theme[index == current ? 'c-accent' : 'c-text']}>{name}</Text>
            <Text numberOfLines={1} size={font.secondary} color={theme['c-text-sub']}>{[singer, t('party_queue_by', { name: displayName || userName || deviceName })].filter(Boolean).join(' · ')}</Text>
          </View>
          <IconButton quiet icon="close" disabled={disabled} accessibilityLabel={t('list_remove') + ' · ' + name}
            onPress={() => { void run(async() => removePartyQueueItems([item.id]), t('party_queue_removed')) }} />
        </View>
      }}
      ListFooterComponent={<>
        {heading(t('party_members'))}
        <View style={styles.members}>
          {room.members.map(({ clientId, displayName, userName, deviceName, isHost, isOnline }) => <View key={clientId} style={[styles.member, { backgroundColor: theme['c-surface-2'] }]}>
            <View style={[styles.dot, { backgroundColor: theme[isOnline ? 'c-accent' : 'c-text-sub'] }]} />
            <Text numberOfLines={1} size={font.secondary} color={theme[isOnline ? 'c-text' : 'c-text-sub']} style={styles.shrink}>
              {[displayName || userName || deviceName, isHost && t('party_host'), !isOnline && t('party_offline')].filter(Boolean).join(' · ')}
            </Text>
          </View>)}
        </View>
      </>} />
    <View style={styles.footer}>
      <PillButton icon="exit2" disabled={disabled} label={t('party_leave')} onPress={() => { void leave() }} />
    </View>
  </>
}

export default function PartySheet({ onClose }: { onClose: () => void }) {
  const t = useI18n()
  const room = usePartyRoom()
  const sync = useStatus()
  const connected = sync.status
  const openSync = () => {
    onClose()
    const { playDetail, home } = commonState.componentIds
    navigations.pushSettingScreen((playDetail ?? home)!, 'sync')
  }
  return <Sheet title={room ? room.name || t('party_room') : t('player_listen_together')} height={room ? 0.85 : undefined} onClose={onClose}>
    {room
      ? <Room room={room} connected={connected} onClose={onClose} />
      : connected
        ? <EnterRoom onClose={onClose} />
        : <EmptyState icon="headphones" title={[t('party_sync_needed'), sync.message && syncStatusText(sync, t)].filter(Boolean).join('\n')} action={{ label: t('party_open_sync'), onPress: openSync }} />}
  </Sheet>
}

const styles = StyleSheet.create({
  form: { paddingHorizontal: space.gutter, paddingBottom: space.small, gap: space.medium },
  footer: { paddingHorizontal: space.gutter, paddingVertical: space.medium },
  list: { flex: 1 },
  room: { paddingHorizontal: space.gutter, paddingBottom: space.small },
  card: { borderRadius: radius.card, padding: space.gutter, gap: space.small },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.medium },
  grow: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  code: { fontWeight: font.bold, letterSpacing: 3 },
  notice: { marginTop: space.medium },
  heading: { fontWeight: font.medium, marginTop: space.gutter, marginBottom: space.small },
  song: { height: size.row },
  blank: { width: size.cover, height: size.cover, borderRadius: radius.cover, alignItems: 'center', justifyContent: 'center' },
  empty: { paddingVertical: space.small },
  members: { flexDirection: 'row', flexWrap: 'wrap', gap: space.small },
  member: { maxWidth: '100%', minHeight: size.chip, flexDirection: 'row', alignItems: 'center', gap: space.small, borderRadius: radius.pill, paddingHorizontal: space.medium },
  dot: { width: 7, height: 7, borderRadius: radius.pill },
})
