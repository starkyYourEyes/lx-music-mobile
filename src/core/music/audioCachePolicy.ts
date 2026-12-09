import { LIST_IDS } from '@/config/constant'
import settingState from '@/store/setting/state'
import { allMusicList, getListMusics, userLists } from '@/utils/listManage'

export const NON_PERSONAL_LIST_IDS: ReadonlySet<string> = new Set([LIST_IDS.DEFAULT, LIST_IDS.TEMP, LIST_IDS.DOWNLOAD, LIST_IDS.WEBDAV])

export const isInMyLists = (listIds: readonly string[]): boolean => listIds.some(id => !NON_PERSONAL_LIST_IDS.has(id))

export const getMusicExistListIds = async(id: string): Promise<string[]> => {
  const listIds = new Set([...allMusicList.keys(), LIST_IDS.LOVE, ...userLists.map(list => list.id)])
  const matches: string[] = []
  for (const listId of listIds) {
    const songs = allMusicList.get(listId) ?? await getListMusics(listId)
    if (songs.some(song => song.id == id)) matches.push(listId)
  }
  return matches
}

export const audioCachePolicy = {
  getAudioCacheEnabled: () => settingState.setting['player.audioCache.enable'],
  get onlyMyLists() { return settingState.setting['player.audioCache.onlyMyLists'] },
  getMusicExistListIds,
}

export const shouldWriteAudioCache = async(musicInfo: LX.Music.MusicInfoOnline, deps: {
  onlyMyLists: boolean
  getMusicExistListIds: (id: string) => Promise<string[]>
}): Promise<boolean> => {
  if (!deps.onlyMyLists) return true
  try {
    return isInMyLists(await deps.getMusicExistListIds(musicInfo.id))
  } catch {
    return false
  }
}
