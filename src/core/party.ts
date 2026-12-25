import BackgroundTimer from 'react-native-background-timer'
import { partyPlayer } from '@/core/player/party'
import { getTargetMusicInfo } from '@/core/player/helpers'
import type { Message } from '@/lang'
import log from '@/plugins/sync/log'
import { createPartyConnection } from '@/shared/party/connection'
import { canControlRoom } from '@/shared/party/room'
import partyActions from '@/store/party/action'
import partyState from '@/store/party/state'
import { clipboardWriteText, toast } from '@/utils/tools'

/** 退出应用时最多等这么久，让服务端知道已经离开，毫秒 */
const EXIT_TIMEOUT = 1_500

const errorMessages: Record<string, keyof Message> = {
  'room not found': 'party_error_room_not_found',
  'invalid room password': 'party_error_password',
  'room is full': 'party_error_room_full',
  'member is not in any room': 'party_error_not_in_room',
  'only host can do this operation': 'party_error_host_only',
  'target member not found': 'party_error_member_not_found',
  'target member is offline': 'party_error_member_offline',
  'queue item not found': 'party_error_queue_item',
  'queue is full': 'party_error_queue_full',
  'invalid music info': 'party_error_music',
  'maxMembers can not be smaller than current member count': 'party_error_max_members',
  'roomCode must be 4-12 chars of A-Z or 0-9': 'party_error_code',
  'roomCode already exists': 'party_error_code_used',
  'sync server is outdated': 'party_error_outdated',
  'Sync service is not connected': 'party_error_disconnected',
  disconnected: 'party_error_disconnected',
  destroy: 'party_error_disconnected',
  timeout: 'party_error_timeout',
}

export const getPartyErrorMessage = (error: unknown) => {
  const message = error instanceof Error ? error.message : String(error)
  return errorMessages[message] ? global.i18n.t(errorMessages[message]) : message
}

export const partyConnection = createPartyConnection({
  onState(state) {
    partyActions.setParty(state)
    partyPlayer.update(state)
  },
  onError(message, error) { log.r_error(message, error) },
  repeat(callback, ms) {
    const timer = BackgroundTimer.setInterval(callback, ms)
    return () => { BackgroundTimer.clearInterval(timer) }
  },
})

export const canControlParty = () => {
  const { room, selfClientId } = partyState
  return !!room && canControlRoom(room, selfClientId)
}

export const createPartyRoom = async(input: LX.Party.RoomCreateInput) => {
  await partyPlayer.enter(async() => partyConnection.create(input))
}

export const joinPartyRoom = async(input: LX.Party.RoomJoinInput) => {
  await partyPlayer.enter(async() => partyConnection.join(input))
}

/** 歌曲菜单里能不能选“加入一起听队列”，不在房间里时为 undefined，不显示这一项 */
export const canAddToPartyQueue = () => partyState.room ? partyState.isConnected && canControlParty() : undefined

/** 从歌曲菜单加入共享队列 */
export const addToPartyQueue = async(musicInfos: LX.Player.PlayMusic[]) => {
  try {
    await partyConnection.appendQueue(musicInfos.map(musicInfo => ({ musicInfo: getTargetMusicInfo(musicInfo) })))
    toast(global.i18n.t('party_queue_added'))
  } catch (error) {
    toast(getPartyErrorMessage(error))
  }
}

/** 退出应用前离开房间，网络不通时不会一直等 */
export const exitPartyRoom = async() => {
  if (!partyState.room) return
  await Promise.race([
    partyConnection.leave().catch(error => { log.r_error('party exit failed:', error) }),
    new Promise<void>(resolve => { BackgroundTimer.setTimeout(resolve, EXIT_TIMEOUT) }),
  ])
}

export const copyPartyRoomCode = () => {
  if (!partyState.room) return
  clipboardWriteText(partyState.room.roomCode)
  toast(global.i18n.t('party_code_copied'))
}
