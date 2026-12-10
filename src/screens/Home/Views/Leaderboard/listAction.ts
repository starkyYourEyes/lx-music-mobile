import { createList } from '@/core/list'
import { playPagedPlaylist } from '@/core/player/playlistPlayback'
import boardState from '@/store/leaderboard/state'
import type { RecentPlaylist } from '@/store/recommend/recentPlaylists'
import { getListDetail, getListDetailAll } from '@/core/leaderboard'
import listState from '@/store/list/state'
import syncSourceList from '@/core/syncSourceList'
import { confirmDialog, toMD5, toast } from '@/utils/tools'


const getListId = (id: string) => `board__${id}`

export const handlePlay = async(id: string, list?: LX.Music.MusicInfoOnline[], index = 0, playlist?: RecentPlaylist | null) => {
  if (!list?.length) list = (await getListDetail(id, 1)).list
  const [source] = id.split('__') as [LX.OnlineSource, string]
  const name = boardState.boards[source]?.list.find(board => board.id == id)?.name ?? id
  return playPagedPlaylist(getListId(id), list, index, async() => getListDetailAll(id),
    playlist ?? { id, name, source, author: '', kind: 'leaderboard' })
}

export const handleCollect = async(id: string, name: string, source: LX.OnlineSource) => {
  const listId = getListId(id)
  const targetList = listState.userList.find(l => l.sourceListId == listId)
  if (targetList) {
    const confirm = await confirmDialog({
      message: global.i18n.t('duplicate_list_tip', { name: targetList.name }),
      cancelButtonText: global.i18n.t('list_import_part_button_cancel'),
      confirmButtonText: global.i18n.t('confirm_button_text'),
    })
    if (!confirm) return
    await syncSourceList(targetList)
    return
  }

  const list = await getListDetailAll(id)
  await createList({
    name,
    id: `${source}_${toMD5(listId)}`,
    list,
    source,
    sourceListId: listId,
  })
  toast(global.i18n.t('collect_success'))
}
