import { LIST_IDS } from '@/config/constant'
import { setTempList } from '@/core/list'
import { playList, playMusicInfo } from '@/core/player/player'
import { isPlayableRecord } from '@/core/player/queue'
import { handlePlay as preview } from '@/components/OnlineList/listAction'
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

export async function playDetailTrack(params: ListDetailParams, songs: LX.Music.MusicInfo[], index: number, from: 'row' | 'menu' | 'all') {
  const song = songs[index]
  if (!song || !availableTrack(params, song)) return false
  const localId = personalListId(params)
  if (localId) {
    await playList(localId, index)
    return true
  }
  const category = params.kind == 'virtual' && !params.provider && params.id != 'recent' && params.id != 'daily'
  if (params.kind == 'online' || params.kind == 'leaderboard' || category) {
    if (song.source == 'local' || song.source == 'webdav') return false
    if (from == 'menu' || (from == 'row' && !settingState.setting['list.isClickPlayList'])) preview(song)
    else {
      const tracks = songs as LX.Music.MusicInfoOnline[]
      if (params.kind == 'leaderboard') await playBoard(params.boardId, tracks, index)
      else await playOnline(params.id, params.source ?? 'wy', tracks, index)
    }
    return true
  }
  if (params.kind == 'virtual' && params.id == 'recent' && from != 'all') {
    const record = recentState.recentPlayList.find(item => isActiveRow(item, song))
    if (!record || !isPlayableRecord(record)) return false
    await playMusicInfo(record, { listId: null, isTempPlay: true, clearTempList: false })
    return true
  }
  let queueId: string
  if (params.kind == 'platform') queueId = 'platform_' + params.provider + '_' + params.playlist.id
  else if (params.kind == 'virtual' && params.provider && params.provider != 'netease') queueId = 'platform_' + params.provider + '_' + params.id
  else queueId = params.kind == 'virtual' && params.id == 'daily' ? DAILY_RECOMMEND_TEMP_LIST_ID : 'recommend_recent_play'
  const queue = songs.filter(item => availableTrack(params, item))
  await setTempList(queueId, queue)
  await playList(LIST_IDS.TEMP, queue.findIndex(item => isActiveRow(item, song)))
  return true
}
