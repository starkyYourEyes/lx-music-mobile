import { LIST_IDS } from '@/config/constant'
import { setTempList } from '@/core/list'
import { playList } from '@/core/player/player'
import listState from '@/store/list/state'
import { recordPlaylistPlay } from '@/store/recommend/recentLists'
import type { RecentPlaylist } from '@/store/recommend/recentPlaylists'

export async function playPagedPlaylist(queueId: string, firstPage: LX.Music.MusicInfoOnline[], index: number,
  loadFullList: () => Promise<LX.Music.MusicInfoOnline[]>, playlist: RecentPlaylist | null) {
  const start = async(tracks: LX.Music.MusicInfoOnline[]) => {
    await setTempList(queueId, [...tracks])
    await playList(LIST_IDS.TEMP, Math.min(index, tracks.length - 1))
    if (playlist) await recordPlaylistPlay(playlist)
  }
  if (firstPage[index]) {
    await start(firstPage)
    const full = await loadFullList()
    if (full.length && listState.tempListMeta.id == queueId) await setTempList(queueId, [...full])
  } else {
    const full = await loadFullList()
    if (!full.length) return false
    await start(full)
  }
  return true
}
