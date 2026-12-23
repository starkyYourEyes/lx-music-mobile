import { LIST_IDS } from '@/config/constant'
import { setTempList } from '@/core/list'
import { playList, playMusicInfo } from '@/core/player/player'
import { isPlayableRecord } from '@/core/player/queue'
import { getPlatformStatus } from '@/core/platform'
import { recordPlaylistPlay } from '@/store/recommend/recentLists'
import { playlistFromDetail, type PlaylistDisplay } from '@/store/recommend/recentPlaylists'
import { playOnlineTrack } from '@/components/OnlineList/listAction'
import listState from '@/store/list/state'
import settingState from '@/store/setting/state'
import recentState from '@/store/recentPlay/state'
import { DAILY_RECOMMEND_TEMP_LIST_ID } from '@/store/dailyRecommend/action'
import { handlePlay as playOnline } from '../SonglistDetail/listAction'
import { handlePlay as playBoard } from '../Home/Views/Leaderboard/listAction'
import { isActiveRow, personalListId, type ListDetailParams } from './model'

export function availableTrack(params: ListDetailParams, song: LX.Music.MusicInfo) {
  if (params.kind == 'platform') return song.source != 'kg' || !!song.meta.hash
  if (params.kind == 'virtual' && params.id == 'recent') return isPlayableRecord(song)
  return true
}

const isCategory = (params: ListDetailParams) => params.kind == 'virtual' && !params.provider && params.id != 'recent' && params.id != 'daily'

/** Name of the temporary queue that this page fills. A personal list is played as itself. */
export function detailQueueId(params: ListDetailParams) {
  switch (params.kind) {
    case 'my': return LIST_IDS.TEMP
    case 'leaderboard': return 'board__' + params.boardId
    case 'online': return params.source + '__' + params.id
    case 'platform': return 'platform_' + params.provider + '_' + params.playlist.id
    case 'liked': return 'platform_' + params.provider + '_liked'
  }
  if (isCategory(params)) return (params.source ?? 'wy') + '__' + params.id
  if (params.provider && params.provider != 'netease') return 'platform_' + params.provider + '_' + params.id
  return params.id == 'daily' ? DAILY_RECOMMEND_TEMP_LIST_ID : 'recommend_recent_play'
}

/** Whether the player goes through this list. */
export function isCurrentList(params: ListDetailParams, playerListId: string | null) {
  const localId = personalListId(params)
  if (localId) return playerListId == localId
  return playerListId == LIST_IDS.TEMP && listState.tempListMeta.id == detailQueueId(params)
}

export async function playDetailTrack(params: ListDetailParams, songs: LX.Music.MusicInfo[], index: number, from: 'row' | 'menu' | 'all', display?: PlaylistDisplay) {
  const song = songs[index]
  if (!song || !availableTrack(params, song)) return false
  const localId = personalListId(params)
  if (localId) {
    await playList(localId, index)
    return true
  }
  const playlist = playlistFromDetail(params, display)
  if (params.kind == 'online' || params.kind == 'leaderboard' || (params.kind == 'virtual' && isCategory(params))) {
    if (song.source == 'local' || song.source == 'webdav') return false
    if (from == 'menu' || (from == 'row' && !settingState.setting['list.isClickPlayList'])) {
      if (!await playOnlineTrack(song)) return false
      if (playlist) await recordPlaylistPlay(playlist)
      return true
    }
    const tracks = songs as LX.Music.MusicInfoOnline[]
    return params.kind == 'leaderboard' ? playBoard(params.boardId, tracks, index, playlist)
      : playOnline(params.id, params.source ?? 'wy', tracks, index, playlist)
  }
  if (params.kind == 'virtual' && params.id == 'recent' && from != 'all') {
    const record = recentState.recentPlayList.find(item => isActiveRow(item, song))
    if (!record || !isPlayableRecord(record)) return false
    await playMusicInfo(record, { listId: null, isTempPlay: true, clearTempList: false })
    return true
  }
  const queue = songs.filter(item => availableTrack(params, item))
  const account = params.kind == 'platform' ? getPlatformStatus(params.provider).profile?.id ?? 'public' : undefined
  await setTempList(detailQueueId(params), queue)
  await playList(LIST_IDS.TEMP, queue.findIndex(item => isActiveRow(item, song)))
  if (playlist) await recordPlaylistPlay(playlist, account)
  return true
}
