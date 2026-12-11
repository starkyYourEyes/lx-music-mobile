import { LIST_IDS } from '@/config/constant'
import { setTempList } from '@/core/list'
import { playList, playMusicInfo } from '@/core/player/player'
import { isPlayableRecord } from '@/core/player/queue'
import { getPlatformStatus } from '@/core/platform'
import { recordPlaylistPlay } from '@/store/recommend/recentLists'
import { playlistFromDetail, type PlaylistDisplay } from '@/store/recommend/recentPlaylists'
import { playOnlineTrack } from '@/components/OnlineList/listAction'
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

export async function playDetailTrack(params: ListDetailParams, songs: LX.Music.MusicInfo[], index: number, from: 'row' | 'menu' | 'all', display?: PlaylistDisplay) {
  const song = songs[index]
  if (!song || !availableTrack(params, song)) return false
  const localId = personalListId(params)
  if (localId) {
    await playList(localId, index)
    return true
  }
  const playlist = playlistFromDetail(params, display)
  const category = params.kind == 'virtual' && !params.provider && params.id != 'recent' && params.id != 'daily'
  if (params.kind == 'online' || params.kind == 'leaderboard' || category) {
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
  let queueId: string
  if (params.kind == 'platform') queueId = 'platform_' + params.provider + '_' + params.playlist.id
  else if (params.kind == 'liked') queueId = 'platform_' + params.provider + '_liked'
  else if (params.kind == 'virtual' && params.provider && params.provider != 'netease') queueId = 'platform_' + params.provider + '_' + params.id
  else queueId = params.kind == 'virtual' && params.id == 'daily' ? DAILY_RECOMMEND_TEMP_LIST_ID : 'recommend_recent_play'
  const queue = songs.filter(item => availableTrack(params, item))
  const account = params.kind == 'platform' ? getPlatformStatus(params.provider).profile?.id ?? 'public' : undefined
  await setTempList(queueId, queue)
  await playList(LIST_IDS.TEMP, queue.findIndex(item => isActiveRow(item, song)))
  if (playlist) await recordPlaylistPlay(playlist, account)
  return true
}
