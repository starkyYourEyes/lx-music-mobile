import type { PartyPlayer } from '@/shared/party/player'

export function isPlayableRecord(value: unknown): value is LX.Music.MusicInfo
export function findQueueEntry(list: LX.Player.PlayMusicInfo[], entry: LX.Player.PlayMusicInfo): LX.Player.PlayMusicInfo | undefined
export { createPlayerMusicIdentity, getTargetMusicInfo } from './helpers'
export interface QueueRow {
  kind: 'current' | 'later' | 'pending' | 'history' | 'random' | 'party'
  entry: LX.Player.PlayMusicInfo
  key: string
  /** 在共享队列里的位置。别人播放列表里的下一首不在队列里，为 -1 */
  partyIndex?: number
}
export interface QueueSection { kind: 'current' | 'party' | 'later' | 'pending' | 'history', data: QueueRow[] }
export function buildQueueSections(input: {
  current: { musicInfo: LX.Player.PlayMusic | null, listId: string | null, isTempPlay: boolean }
  temp: LX.Player.PlayMusicInfo[]
  history: LX.Player.PlayMusicInfo[]
  playlist: LX.Player.PlayMusic[]
  candidates?: { list: LX.Player.PlayMusic[], index: number }
  listId: string | null
  playerIndex: number
  mode: LX.AppSetting['player.togglePlayMethod']
  randomNext: LX.Player.PlayMusicInfo | null
  privateFm: boolean
  /** 一起听的房间接下来放什么，没有跟着房间放时为 null */
  party: ReturnType<PartyPlayer['getUpcoming']>
}): QueueSection[]
