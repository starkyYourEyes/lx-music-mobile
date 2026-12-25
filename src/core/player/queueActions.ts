import playerState from '@/store/player/state'
import listState from '@/store/list/state'
import settingState from '@/store/setting/state'
import privateFmState from '@/store/privateFm/state'
import partyState from '@/store/party/state'
import { state as dislikeState } from '@/store/dislikeList'
import { filterMusicList } from './utils'
import { canControlParty } from '@/core/party'
import { getList } from './playInfo'
import { partyPlayer } from './party'
import { buildQueueSections, type QueueRow } from './queue'
import { peekRandomNextMusicInfo, play, playQueuedMusicInfo, resetRandomNextMusicInfo } from './player'
import { removeTempPlayList } from './tempPlayList'
import { PRIVATE_FM_TEMP_LIST_ID } from '@/store/privateFm/action'

export const getPlaybackQueue = () => {
  const listId = playerState.playInfo.playerListId
  const playlist = listId ? getList(listId) : []
  const filtered = filterMusicList({
    listId: listId ?? '',
    list: playlist,
    playedList: playerState.playedList,
    playerMusicInfo: playlist[playerState.playInfo.playerPlayIndex],
    dislikeInfo: dislikeState.dislikeInfo,
    isNext: true,
  })
  return buildQueueSections({
    current: playerState.playMusicInfo,
    temp: playerState.tempPlayList,
    history: playerState.playedList,
    playlist,
    candidates: { list: filtered.filteredList.length ? filtered.filteredList : filtered.canPlayList, index: Math.max(0, filtered.playerIndex) },
    listId,
    playerIndex: playerState.playInfo.playerPlayIndex,
    mode: settingState.setting['player.togglePlayMethod'],
    randomNext: peekRandomNextMusicInfo(),
    privateFm: privateFmState.isPrivateFmActive && listState.tempListMeta.id == PRIVATE_FM_TEMP_LIST_ID,
    party: partyPlayer.getUpcoming(),
  })
}

export const removePlaybackQueueItem = (row: QueueRow) => {
  if (row.kind != 'later') return
  const index = playerState.tempPlayList.indexOf(row.entry)
  if (index >= 0) removeTempPlayList(index)
}

export const playPlaybackQueueItem = async(row: QueueRow) => {
  const fresh = getPlaybackQueue().flatMap(section => section.data).find(item => item.key == row.key)
  if (!fresh) throw new Error(global.i18n.t('phase1_queue_changed'))
  if (fresh.kind == 'current') {
    play()
    return
  }
  // 断线期间各放各的
  const isInRoom = !!partyPlayer.getUpcoming() && partyState.isConnected
  if (isInRoom && !canControlParty()) throw new Error(global.i18n.t('phase1_queue_no_control'))
  if (fresh.partyIndex != null && isInRoom) {
    partyPlayer.playQueueItem(fresh.partyIndex)
    return
  }
  if (fresh.kind == 'later') removePlaybackQueueItem(fresh)
  resetRandomNextMusicInfo()
  await playQueuedMusicInfo(fresh.entry)
}
