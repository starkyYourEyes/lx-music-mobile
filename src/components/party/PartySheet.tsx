import { useState } from 'react'
import { FlatList, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'
import TrackArtwork from '@/components/TrackArtwork'
import { Icon } from '@/components/common/Icon'
import { ActionSheet, ChipBar, EmptyState, IconButton, PillButton, PlayingMark, SettingRow, Sheet, TextField, font, radius, size, space, type ActionItem } from '@/components/ui'
import Text from '@/components/ui/Text'
import { copyPartyRoomCode, createPartyRoom, getPartyErrorMessage, joinPartyRoom, partyConnection } from '@/core/party'
import { partyPlayer } from '@/core/player/party'
import { getTargetMusicInfo } from '@/core/player/queue'
import { useI18n } from '@/lang'
import { navigations } from '@/navigation'
import { canControlRoom, isListening } from '@/shared/party/room'
import commonState from '@/store/common/state'
import { useParty } from '@/store/party/hook'
import partyState from '@/store/party/state'
import playerState from '@/store/player/state'
import { useStatus } from '@/store/sync/hook'
import { useTheme } from '@/store/theme/hook'
import { syncStatusText } from '@/utils/syncText'
import { confirmDialog, toast } from '@/utils/tools'

type Room = LX.Party.RoomSnapshot

const formatRoomCode = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12)
/** Songs in front of this one have been played. */
const getCursor = ({ queue, nextIndex }: LX.Party.PlaybackState) => nextIndex < 0 ? queue.length : nextIndex
export const getMemberName = ({ displayName, userName, deviceName }: LX.Party.OperatorInfo) => displayName || userName || deviceName

/** One request at a time; its result or its error ends up in a toast. */
const useRequest = () => {
  const [busy, setBusy] = useState(false)
  const run = async(request: () => Promise<unknown>, done?: string) => {
    if (busy) return false
    setBusy(true)
    try {
      await request()
      if (done) toast(done)
      return true
    } catch (error) {
      toast(getPartyErrorMessage(error))
      return false
    } finally { setBusy(false) }
  }
  return { busy, run }
}

function ControlMode({ value, onChange }: { value: LX.Party.RoomControlMode, onChange: (value: LX.Party.RoomControlMode) => void }) {
  const t = useI18n()
  return <ChipBar wrap raised value={value} onChange={id => { if (id) onChange(id as typeof value) }}
    items={[{ id: 'all', label: t('party_control_all') }, { id: 'host', label: t('party_control_host') }]} />
}

function EnterRoom({ onClose }: { onClose: () => void }) {
  const t = useI18n()
  const theme = useTheme()
  const [mode, setMode] = useState<'create' | 'join'>('create')
  const [name, setName] = useState('')
  const [nickname, setNickname] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [controlMode, setControlMode] = useState<LX.Party.RoomControlMode>('all')
  const { busy, run } = useRequest()
  const creating = mode == 'create'

  const enter = async() => {
    const roomCode = code.trim()
    if (!creating && !roomCode) { toast(t('party_code_required')); return }
    const input = { password: password.trim() || undefined, displayName: nickname.trim() || undefined }
    const entered = creating
      ? await run(async() => createPartyRoom({ ...input, name: name.trim() || undefined, roomCode: roomCode || undefined, controlMode }), t('party_created'))
      : await run(async() => joinPartyRoom({ ...input, roomCode }), t('party_joined'))
    // Stay after creating a room: its number is there to be passed on.
    if (entered && !creating) onClose()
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
      {creating && <ControlMode value={controlMode} onChange={setControlMode} />}
    </ScrollView>
    <View style={styles.footer}>
      <PillButton primary disabled={busy} label={t(creating ? 'party_create' : 'party_join')} onPress={() => { void enter() }} />
    </View>
  </>
}

function RoomSettings({ room, connected, onBack, onClose }: { room: Room, connected: boolean, onBack: () => void, onClose: () => void }) {
  const t = useI18n()
  const { hasPassword } = room.settings
  const [name, setName] = useState(room.name)
  const [maxMembers, setMaxMembers] = useState(String(room.settings.maxMembers))
  const [controlMode, setControlMode] = useState(room.settings.controlMode)
  const [password, setPassword] = useState('')
  const [removePassword, setRemovePassword] = useState(false)
  const { busy, run } = useRequest()
  const disabled = busy || !connected

  const save = async() => {
    const saved = await run(async() => partyConnection.update({
      name: name.trim() || undefined,
      maxMembers: parseInt(maxMembers) || undefined,
      controlMode,
      password: removePassword ? null : password.trim() || undefined,
    }), t('party_saved'))
    if (saved) onBack()
  }
  const dismiss = async() => {
    if (!await confirmDialog({ title: t('party_dismiss'), message: t('party_dismiss_tip'), confirmButtonText: t('party_dismiss'), danger: true })) return
    if (await run(async() => partyConnection.dismiss(), t('party_dismissed'))) onClose()
  }

  return <>
    <ScrollView keyboardShouldPersistTaps="handled" style={styles.list} contentContainerStyle={styles.form}>
      <ControlMode value={controlMode} onChange={setControlMode} />
      <TextField label={t('party_name')} value={name} onChangeText={setName} />
      <TextField label={t('party_max_members')} value={maxMembers} keyboardType="number-pad" onChangeText={setMaxMembers} />
      {!removePassword && <TextField label={t(hasPassword ? 'party_password_change' : 'party_password')} placeholder={t(hasPassword ? 'party_password_keep_tip' : 'party_password_new_tip')}
        value={password} secureTextEntry onChangeText={setPassword} />}
      {hasPassword && <View style={styles.bleed}>
        <SettingRow title={t('party_password_remove')} control={{ type: 'switch', value: removePassword, onChange: setRemovePassword }} />
      </View>}
      <PillButton danger disabled={disabled} label={t('party_dismiss')} onPress={() => { void dismiss() }} />
    </ScrollView>
    <View style={[styles.footer, styles.line]}>
      <View style={styles.grow}><PillButton label={t('back')} onPress={onBack} /></View>
      <View style={styles.grow}><PillButton primary disabled={disabled} label={t('party_save')} onPress={() => { void save() }} /></View>
    </View>
  </>
}

function RoomView({ room, selfClientId, connected, onClose }: { room: Room, selfClientId: string | null, connected: boolean, onClose: () => void }) {
  const t = useI18n()
  const theme = useTheme()
  const { busy, run } = useRequest()
  const { queue, currentMusic, currentIndex, nextIndex, playing, waiting } = room.playback
  const disabled = busy || !connected
  const isHost = room.ownerClientId == selfClientId
  const canControl = canControlRoom(room, selfClientId)
  const isAway = room.members.find(({ clientId }) => clientId == selfClientId)?.isAway
  const online = room.members.filter(member => member.isOnline).length
  const cursor = getCursor(room.playback)
  const facts = [
    t('party_online', { num: online, total: room.members.length }),
    t(room.settings.controlMode === 'all' ? 'party_control_all' : 'party_control_host'),
    isHost && t('party_is_host'),
  ].filter(Boolean).join(' · ')
  const playState = t(!currentMusic || (playing && !waiting) ? 'party_playing' : playing ? 'party_loading' : 'party_paused')

  const addCurrent = () => {
    const music = playerState.playMusicInfo.musicInfo
    if (!music) { toast(t('party_no_song')); return }
    void run(async() => partyConnection.appendQueue([{ musicInfo: getTargetMusicInfo(music) }]), t('party_queue_added'))
  }
  const showItemActions = ({ id, musicInfo }: LX.Party.QueueItem, index: number) => {
    void ActionSheet.show({
      header: { title: musicInfo.name, subtitle: musicInfo.singer },
      items: [
        { id: 'play', icon: 'play', label: t('play') },
        { id: 'next', icon: 'play-next', label: t('party_queue_play_next'), disabled: index == currentIndex || index == nextIndex },
        { id: 'remove', icon: 'remove', label: t('list_remove'), danger: true },
      ],
      onSelect: action => {
        // The queue may have changed while the menu was open.
        const playback = partyState.room?.playback
        const position = playback?.queue.findIndex(item => item.id == id) ?? -1
        if (!playback || position < 0) { toast(t('party_error_queue_item')); return }
        const end = getCursor(playback)
        if (action == 'play') partyPlayer.playQueueItem(position)
        else if (action == 'remove') void run(async() => partyConnection.removeQueueItems([id]), t('party_queue_removed'))
        // Taking out a song that has been played moves the others up by one.
        else void run(async() => partyConnection.moveQueueItem({ id, position: position < end ? end - 1 : end }))
      },
    })
  }
  const showMemberActions = (member: LX.Party.Member) => {
    const name = getMemberName(member)
    const items: ActionItem[] = [
      { id: 'host', icon: 'user', label: t('party_make_host'), disabled: !member.isOnline },
      { id: 'remove', icon: 'remove', label: t('party_remove_member'), danger: true },
    ]
    void ActionSheet.show({
      header: { title: name },
      items,
      onSelect: action => {
        if (action == 'host') {
          void run(async() => partyConnection.transferOwner(member.clientId), t('party_made_host', { name }))
          return
        }
        void confirmDialog({ message: t('party_remove_member_tip', { name }), confirmButtonText: t('party_remove_member'), danger: true }).then(confirmed => {
          if (confirmed) void run(async() => partyConnection.removeMember(member.clientId), t('party_member_removed'))
        })
      },
    })
  }
  const leave = async() => {
    const message = t(isHost && room.members.length > 1 ? 'party_leave_host_tip' : 'party_leave_tip')
    if (!await confirmDialog({ title: t('party_leave'), message, confirmButtonText: t('party_leave') })) return
    if (await run(partyConnection.leave, t('party_left'))) onClose()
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
        {!connected
          ? <View style={[styles.line, styles.notice]}>
              <Icon name="warning" rawSize={size.icon} color={theme['c-danger']} />
              <Text size={font.secondary} style={styles.grow}>{t('party_disconnected')}</Text>
            </View>
          : isAway && <View style={[styles.line, styles.notice]}>
            <Text size={font.secondary} style={styles.grow}>{t('party_away')}</Text>
            <PillButton primary label={t('party_resume')} onPress={partyPlayer.resume} />
          </View>}
        {heading(playState)}
        <View style={[styles.line, styles.song]}>
          <View>
            {currentMusic ? <TrackArtwork musicInfo={currentMusic} size={size.cover} borderRadius={radius.cover} />
              : <View style={[styles.blank, { backgroundColor: theme['c-surface-2'] }]}><Icon name="album" rawSize={size.icon} color={theme['c-text-sub']} /></View>}
            {currentMusic && <PlayingMark playing={playing && !waiting} />}
          </View>
          <View style={styles.grow}>
            <Text numberOfLines={1} size={font.title}>{currentMusic?.name ?? t('party_waiting')}</Text>
            <Text numberOfLines={currentMusic ? 1 : 2} size={font.secondary} color={theme['c-text-sub']}>{currentMusic?.singer ?? t('party_waiting_tip')}</Text>
          </View>
        </View>
        <View style={styles.line}>
          <View style={styles.grow}>{heading(t('queue_shared') + (queue.length ? ` · ${queue.length}` : ''))}</View>
          {canControl && <>
            {queue.length > 0 && <IconButton quiet icon="eraser" disabled={disabled} accessibilityLabel={t('party_queue_clear')}
              onPress={() => { void run(async() => partyConnection.removeQueueItems(queue.map(({ id }) => id)), t('party_queue_cleared')) }} />}
            <PillButton icon="plus" disabled={disabled} label={t('party_queue_add')} onPress={addCurrent} />
          </>}
        </View>
        {(!queue.length || nextIndex < 0) && <Text size={font.secondary} color={theme['c-text-sub']} style={styles.tip}>
          {t(queue.length ? 'party_queue_done' : canControl ? 'party_queue_tip' : 'party_queue_tip_host')}
        </Text>}
      </>}
      renderItem={({ item, index }) => {
        const { name, singer } = item.musicInfo
        const isCurrent = index == currentIndex
        return <View style={[styles.line, styles.song, !isCurrent && index < cursor && styles.past]}>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={[name, singer].filter(Boolean).join(' · ')} disabled={disabled || !canControl}
            style={[styles.line, styles.grow]} onPress={() => { partyPlayer.playQueueItem(index) }}>
            <View>
              <TrackArtwork musicInfo={item.musicInfo} size={size.cover} borderRadius={radius.cover} />
              {isCurrent && <PlayingMark playing={playing && !waiting} />}
            </View>
            <View style={styles.grow}>
              <Text numberOfLines={1} size={font.title} color={theme[isCurrent ? 'c-accent' : 'c-text']}>{name}</Text>
              <Text numberOfLines={1} size={font.secondary} color={theme['c-text-sub']}>{[singer, t('party_queue_by', { name: getMemberName(item.requestedBy) })].filter(Boolean).join(' · ')}</Text>
            </View>
          </TouchableOpacity>
          {canControl && <IconButton quiet icon="dots-vertical" disabled={disabled} accessibilityLabel={t('ui_song_more') + ' · ' + name} onPress={() => { showItemActions(item, index) }} />}
        </View>
      }}
      ListFooterComponent={<>
        {heading(t('party_members'))}
        <View style={styles.members}>
          {room.members.map(member => {
            const { clientId, isOnline } = member
            const listening = isListening(room, member)
            const status = !isOnline ? t('party_offline') : member.isAway ? t('party_state_away') : !listening && t('party_state_failed')
            const label = [getMemberName(member), clientId == selfClientId && t('party_me'), member.isHost && t('party_host'), status].filter(Boolean).join(' · ')
            const fixed = !isHost || member.isHost
            return <TouchableOpacity key={clientId} accessibilityRole={fixed ? 'text' : 'button'} accessibilityLabel={label} disabled={fixed || disabled}
              style={[styles.member, { backgroundColor: theme['c-surface-2'] }]} onPress={() => { showMemberActions(member) }}>
              <View style={[styles.dot, { backgroundColor: theme[listening ? 'c-accent' : 'c-text-sub'] }]} />
              <Text numberOfLines={1} size={font.secondary} color={theme[isOnline ? 'c-text' : 'c-text-sub']} style={styles.shrink}>{label}</Text>
              {!fixed && <Icon name="chevron-down" rawSize={size.iconSmall} color={theme['c-text-sub']} />}
            </TouchableOpacity>
          })}
        </View>
      </>} />
    <View style={styles.footer}>
      <PillButton icon="exit2" disabled={busy} label={t('party_leave')} onPress={() => { void leave() }} />
    </View>
  </>
}

export default function PartySheet({ onClose }: { onClose: () => void }) {
  const t = useI18n()
  const { room, selfClientId, isConnected } = useParty()
  const sync = useStatus()
  const [editing, setEditing] = useState(false)
  const isHost = !!room && room.ownerClientId == selfClientId
  // The host can change while the settings are open.
  const settings = editing && isHost
  const openSync = () => {
    onClose()
    const { playDetail, home } = commonState.componentIds
    navigations.pushSettingScreen((playDetail ?? home)!, 'sync')
  }
  const title = settings ? t('party_settings') : room ? room.name || t('party_room') : t('player_listen_together')
  const content = room
    ? settings
      ? <RoomSettings room={room} connected={isConnected} onBack={() => { setEditing(false) }} onClose={onClose} />
      : <RoomView room={room} selfClientId={selfClientId} connected={isConnected} onClose={onClose} />
    : isConnected
      ? <EnterRoom onClose={onClose} />
      : <EmptyState icon="headphones" action={{ label: t('party_open_sync'), onPress: openSync }}
          title={sync.status ? t('party_sync_unsupported') : [t('party_sync_needed'), sync.message && syncStatusText(sync, t)].filter(Boolean).join('\n')} />
  return <Sheet title={title} height={room ? 0.85 : undefined} form={!room || settings} onClose={onClose}
    actions={isHost && !settings && <IconButton icon="setting" accessibilityLabel={t('party_settings')} onPress={() => { setEditing(true) }} />}>
    {content}
  </Sheet>
}

const styles = StyleSheet.create({
  form: { paddingHorizontal: space.gutter, paddingBottom: space.small, gap: space.medium },
  footer: { paddingHorizontal: space.gutter, paddingVertical: space.medium },
  bleed: { marginHorizontal: -space.gutter },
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
  past: { opacity: 0.5 },
  blank: { width: size.cover, height: size.cover, borderRadius: radius.cover, alignItems: 'center', justifyContent: 'center' },
  tip: { paddingVertical: space.small },
  members: { flexDirection: 'row', flexWrap: 'wrap', gap: space.small },
  member: { maxWidth: '100%', minHeight: size.touch, flexDirection: 'row', alignItems: 'center', gap: space.small, borderRadius: radius.pill, paddingHorizontal: space.medium },
  dot: { width: 7, height: 7, borderRadius: radius.pill },
})
