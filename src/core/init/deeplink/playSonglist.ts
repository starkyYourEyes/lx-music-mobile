import { playPagedPlaylist } from '@/core/player/playlistPlayback'
import { getListDetail, getListDetailAll } from '@/core/songlist'
import { playlistFromDetail } from '@/store/recommend/recentPlaylists'
import type { ListInfoItem } from '@/store/songlist/state'

export const playSonglist = async(source: LX.OnlineSource, link: string, playIndex = 1, info?: ListInfoItem) => {
  if (link == null) return
  try {
    const id = decodeURIComponent(link)
    const detail = await getListDetail(id, source, 1)
    const playlist = playlistFromDetail({ kind: 'online', source, id, info }, {
      title: info?.name ?? detail.info.name ?? id,
      cover: info?.img ?? detail.info.img,
      byline: info?.author ?? detail.info.author ?? '',
    })
    await playPagedPlaylist(source + '__' + id, detail.list, Math.max(0, playIndex - 1), async() => getListDetailAll(source, id), playlist)
  } catch (err) {
    console.error(err)
    throw new Error('Get play list failed.')
  }
}
